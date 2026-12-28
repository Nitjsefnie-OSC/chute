import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSiloClient } from '../api/client';
import type { components } from '../api/generated/schema';
import { currentTransport } from '../api/transport';
import { CANDIDATES, getPlatform, setPlatformForTests, type ProbeRow } from '../platform';
import { BASE_URL, problemResponse } from '../test/apiFixtures';
import { FakeEngine } from '../test/fakeEngine';
import { fakeVideo, installFakeMedia } from '../test/fakeVideo';
import { KEY, pressKey } from '../test/keys';
import {
  ACCESS_TOKEN,
  allStopped,
  playableDecision,
  playbackCapabilities,
  playbackPlan,
  servePlayback,
  sessionAbandoned,
  watchDetail,
  watchUserData,
  watchVersion,
} from '../test/playbackFixtures';
import { hdrFlags, tvRows } from '../test/profileFixtures';
import { renderWithSilo, testDevice } from '../test/renderFlow';
import { serveSettings } from '../test/settingsFixtures';
import { signedInSession } from '../test/spoilerFixtures';
import * as videoEngine from './engine/HtmlVideoEngine';
import { PlayerScreen } from './PlayerScreen';
import type { StartIntent } from './resume';
import { PlaybackController } from './session/PlaybackController';
import { clearInstallationCache } from './session/startSession';
import type { SessionState } from './session/types';

const loadSource = vi.hoisted(() => vi.fn());
vi.mock('hls.js', () => ({
  default: class {
    static isSupported = () => true;
    static Events = { ERROR: 'error', FRAG_LOADED: 'loaded' };
    on = vi.fn();
    attachMedia = vi.fn();
    loadSource = loadSource;
    detachMedia = vi.fn();
    destroy = vi.fn();
  },
}));

const server = setupServer(
  http.get(`${BASE_URL}/api/v2/subtitles/providers/status`, () =>
    problemResponse('not_found', 404),
  ),
);
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterAll(() => server.close());

let restoreMedia: () => void;
beforeEach(() => {
  window.localStorage.clear();
  clearInstallationCache();
  restoreMedia = installFakeMedia();
  loadSource.mockClear();
});
afterEach(async () => {
  cleanup();
  restoreMedia();
  setPlatformForTests(null);
  await allStopped();
  server.resetHandlers();
});

type S = components['schemas'];
const dv: S['WatchVideoTrack'] = {
  codec: 'hevc',
  interlaced: false,
  dv_config_present: true,
  dv_profile: 8,
  dv_level: 6,
  dv_bl_compat_id_present: true,
  dv_bl_compat_id: 1,
  dv_bl_present: true,
  dv_rpu_present: true,
  dv_enhancement_layer: 'none',
};
const mkv: Partial<S['WatchFileVersion']> = {
  container: 'mkv',
  codec_video: 'hevc',
  hdr: true,
  video_tracks: [dv],
  codec_audio: 'ac3',
  audio_tracks: [
    { codec: 'ac3', default: true },
    { codec: 'aac', default: false },
  ],
  effective_audio_track_index: 1,
};

type Runtime =
  | 'webOS'
  | 'browser'
  | 'no DV flag'
  | 'MSE-only HLS'
  | 'MSE-only HEVC'
  | 'native-only HEVC'
  | 'MSE-only DV'
  | 'native DV through level 9'
  | 'dvhe.08 but no dvh1.08'
  | 'no compatibility ID feature'
  | 'no remux delivery'
  | 'a legacy server';

function device(runtime: Runtime, model: string | null = 'OLED65C1PUB', chrome = 79) {
  const tv = runtime !== 'browser';
  setPlatformForTests({
    ...getPlatform(),
    id: tv ? 'webos' : 'browser',
    siloPlatformId: tv ? 'webos' : 'web',
    isTv: tv,
    manufacturer: tv ? 'LG' : null,
    readModelName: () => model,
    readChromeMajor: () => chrome,
    readHdrConfig: async () => ({ ...hdrFlags, dolbyVision: runtime !== 'no DV flag' }),
    probeMedia: () => [
      ...tvRows.map((row): ProbeRow => {
        const { id } = row;
        if (id === 'mkv' && !tv) return { ...row, canPlayType: 'maybe' };
        if (id === 'ac3') return { ...row, mse: false };
        if (id === 'eac3' || id.startsWith('h264-')) return { ...row, canPlayType: '' };
        if (id.startsWith('hevc-') && runtime === 'MSE-only HEVC') {
          return { ...row, canPlayType: '', mse: true };
        }
        if (id.startsWith('hevc-') && runtime === 'native-only HEVC') {
          return { ...row, mse: false };
        }
        if (id.startsWith('hls-') && runtime === 'MSE-only HLS') {
          return { ...row, canPlayType: '', mse: true };
        }
        if (id.startsWith('dv-')) {
          if (runtime === 'MSE-only DV') return { ...row, canPlayType: 'maybe', mse: true };
          if (row.mime.includes('dvh1.05.06')) return row;
          const tag = runtime === 'dvhe.08 but no dvh1.08' ? 'dvhe' : 'dvh1';
          return {
            ...row,
            canPlayType: row.mime.includes(`${tag}.08.06`) ? 'probably' : '',
            mse: false,
          };
        }
        return row;
      }),
      // The higher MSE level must not leak into the native player's profile.
      {
        ...CANDIDATES.find((row) => row.mime.includes('dvh1.08.09'))!,
        canPlayType: runtime === 'native DV through level 9' ? 'probably' : '',
        mse: true,
      },
    ],
  });
}

const firstUrl = '/api/v2/stream/main.m3u8?st=signed-1&silo_transport=one';
const nextUrl = '/api/v2/stream/main.m3u8?st=signed-2&silo_transport=two';

function playlist(
  n: number,
  file: S['WatchFileVersion'],
  url: string,
  delivery = 'server_remux_hls',
) {
  const base = playbackPlan();
  const video = file.video_tracks?.[0];
  return playableDecision(
    playbackPlan({
      plan_id: `plan:${n}`,
      plan_attempt_key: `v3:key-${n}`,
      delivery,
      effective_recipe: { video_codec: file.codec_video, audio_codec: 'aac' },
      claims: {
        ...base.claims,
        video: { ...base.claims.video, dolby_vision: Boolean(video?.dv_profile) },
      },
      source: {
        ...base.source,
        container: file.container,
        video_codec: file.codec_video,
        audio_codec: file.codec_audio,
        dolby_vision_profile: video?.dv_profile,
        dolby_vision_level: video?.dv_level,
        dv_bl_compat_id: video?.dv_bl_compat_id,
        dv_enhancement_layer: video?.dv_enhancement_layer ?? '',
      },
      stream: { ...base.stream, protocol: 'hls', container: 'hls', url },
      timeline: { ...base.timeline, can_seek_anywhere: false },
    }),
  );
}

function capabilitiesFor(runtime: Runtime) {
  const capabilities = playbackCapabilities();
  capabilities.deliveries.push('server_transcode_hls');
  // Only a server that negotiates substitutions can promise literal URLs to the native player.
  if (runtime !== 'a legacy server') capabilities.features.push('hls_variable_substitution_v1');
  if (runtime !== 'no compatibility ID feature' && runtime !== 'a legacy server') {
    capabilities.features.push('dv8_base_layer_compatibility_ids_v1');
  }
  if (runtime === 'no remux delivery') {
    capabilities.deliveries = ['original_http', 'server_transcode_hls'];
  }
  return capabilities;
}

async function play({
  overrides,
  runtime = 'webOS',
  model,
  chrome,
  intent,
  alternate,
  url = firstUrl,
}: {
  overrides?: Partial<S['WatchFileVersion']>;
  runtime?: Runtime;
  model?: string | null;
  chrome?: number;
  intent?: StartIntent;
  alternate?: Partial<S['WatchFileVersion']>;
  url?: string;
} = {}) {
  device(runtime, model, chrome);
  const file = watchVersion({ ...mkv, ...overrides });
  const other = watchVersion({ ...alternate, file_id: 'other' });
  const resume = intent?.kind === 'resume';
  const calls = servePlayback(server, {
    capabilities: capabilitiesFor(runtime),
    watch: watchDetail({
      versions: intent?.fileId || resume ? [other, file] : [file],
      user_data: resume
        ? watchUserData({ last_file_id: 'file-1', position_seconds: 307 })
        : undefined,
    }),
    start: [
      playlist(1, file, url, runtime === 'no remux delivery' ? 'server_transcode_hls' : undefined),
    ],
    replan: [playlist(2, file, nextUrl)],
  });
  serveSettings(server);
  const session = signedInSession();
  session.update({ accessToken: ACCESS_TOKEN });
  const view = renderWithSilo(
    <PlayerScreen
      contentId="m1"
      title="First Title"
      intent={intent}
      onExit={vi.fn()}
      onEpisode={vi.fn()}
    />,
    { session },
  );
  await screen.findByTestId('player');
  const video = () => view.container.querySelector('video')!;
  return { start: calls.start[0]!.body, calls, video, session };
}

function expectMkv(body: Record<string, unknown>) {
  const caps = body.client_capabilities as S['ClientCodecCapabilitiesV3'];
  const { deliveries, output } = body.client_playback_context as S['ClientPlaybackContextV3'];
  const direct = deliveries.original_http!;
  expect(caps.containers).toContain('mkv');
  expect(direct.enabled).toBe(true);
  expect(direct.containers).toContain('mkv');
  return { caps, output, direct, hls: deliveries.hls! };
}

function expectWithoutDv8(delivery: S['DeliveryCapabilityV3']) {
  expect(delivery.hdr_details).toMatchObject({
    hdr10: true,
    dolby_vision_profiles: [5],
    dolby_vision_profile_levels: [{ profile: 5, max_level: 6 }],
  });
}

function expectNative(body: Record<string, unknown>, maxLevel = 6) {
  const { caps, output, direct, hls } = expectMkv(body);
  expectWithoutDv8(direct);
  expect(direct.validated_claims).not.toContain('client_dv8_base_layer_fallback_v1');
  expect(direct.dv8_base_layer_compatibility_ids).toBeUndefined();
  for (const hdr of [
    caps.hdr_details,
    output.hdr_details,
    output.display?.hdr_types,
    hls.hdr_details,
  ]) {
    expect(hdr?.dolby_vision_profiles).toContain(8);
    expect(hdr?.dolby_vision_profile_levels).toContainEqual({ profile: 8, max_level: maxLevel });
  }
  expect(hls.enabled).toBe(true);
  expect(hls.video_codecs).toContain('hevc');
  expect(hls.video_codecs).not.toContain('h264');
  expect(hls.audio_decode_codecs).toContain('ac3');
  expect(hls.audio_decode_codecs).not.toContain('eac3');
  expect(hls.features).toContain('native_hls_playback_v1');
  expect(hls.features).toContain('hls_transport_marker_v1');
  expect(hls.features).not.toContain('hls_variable_substitution_v1');
}

function expectHlsJs(body: Record<string, unknown>) {
  const { caps, direct, hls } = expectMkv(body);
  expect(hls.enabled).toBe(true);
  expect(hls.video_codecs).toContain('h264');
  expect(hls.video_codecs).toContain('hevc');
  expect(hls.audio_decode_codecs).toContain('eac3');
  expect(hls.audio_decode_codecs).not.toContain('ac3');
  expect(hls.features).not.toContain('native_hls_playback_v1');
  expect(hls.features).toContain('hls_transport_marker_v1');
  expect(hls.features).toContain('hls_variable_substitution_v1');
  return { caps, direct, hls };
}

function expectOrdinary(body: Record<string, unknown>) {
  const { caps, direct } = expectHlsJs(body);
  expect(direct.validated_claims).not.toContain('client_dv8_base_layer_fallback_v1');
  expect(direct.dv8_base_layer_compatibility_ids).toBeUndefined();
  return direct.hdr_details ?? caps.hdr_details;
}

function expectRecovery(body: Record<string, unknown>, claim: boolean, ids?: number[]) {
  const { caps, direct, hls } = expectHlsJs(body);
  expectWithoutDv8(direct);
  expectWithoutDv8(hls);
  expect(direct.validated_claims.includes('client_dv8_base_layer_fallback_v1')).toBe(claim);
  expect(direct.dv8_base_layer_compatibility_ids).toEqual(ids);
  expect(caps.hdr_details?.dolby_vision_profile_levels).toContainEqual({
    profile: 8,
    max_level: 9,
  });
}

async function startController(replan?: S['PlaybackDecision'][], runtime: Runtime = 'webOS') {
  device(runtime);
  const file = watchVersion(mkv);
  const decision = playlist(1, file, firstUrl);
  const calls = servePlayback(server, {
    capabilities: capabilitiesFor(runtime),
    watch: watchDetail({ versions: [file] }),
    start: [decision],
    replan: replan ?? [decision],
  });
  const session = signedInSession();
  const loads: Extract<SessionState, { kind: 'ready' }>[] = [];
  const controller = new PlaybackController({
    client: createSiloClient({
      baseUrl: BASE_URL,
      transport: currentTransport,
      device: testDevice,
      session,
    }),
    baseUrl: BASE_URL,
    contentId: 'm1',
    session,
    onState(state) {
      if (state.kind === 'ready') loads.push(state);
    },
    onMediaError: vi.fn(),
    onEnded: vi.fn(),
  });
  await controller.begin();
  return { controller, calls, loads };
}

describe('native Dolby Vision HLS on webOS', () => {
  it('offers native HLS for single-layer DV8 even with sparse metadata and leaves audio to Silo', async () => {
    const { start, video } = await play({
      overrides: {
        codec_video: 'av1',
        video_tracks: [
          {
            interlaced: false,
            dv_profile: 8,
            dv_enhancement_layer: 'none',
            dv_config_present: false,
            dv_bl_compat_id_present: false,
          },
        ],
      },
    });
    expect(start).not.toHaveProperty('audio_track_index');
    expect(start).not.toHaveProperty('audio_track_id');
    expect(loadSource).not.toHaveBeenCalled();
    expect(video().src).toBe(`${BASE_URL}${firstUrl}&token=${ACCESS_TOKEN}`);
    expectNative(start);
  });

  it('resumes the last watched level 6 MKV on Auto with the native level 9 the TV measured', async () => {
    const { start, video } = await play({
      intent: { kind: 'resume' },
      runtime: 'native DV through level 9',
      model: 'OLED55C1AUB',
    });
    expect(start).toMatchObject({
      file_id: 'file-1',
      start_position: 300,
      quality_preference: 'auto',
    });
    expect(start).not.toHaveProperty('allow_alternate_versions');
    expect(start).not.toHaveProperty('audio_track_index');
    expect(start).not.toHaveProperty('audio_track_id');
    expect(start).not.toHaveProperty('subtitle_track_index');
    expect(start).not.toHaveProperty('subtitle_track_id');
    expect(video().src).toBe(`${BASE_URL}${firstUrl}&token=${ACCESS_TOKEN}`);
    expect(loadSource).not.toHaveBeenCalled();
    expectNative(start, 9);
  });

  it('keeps explicit choices and loads the signed playlist on the video even with hls.js available', async () => {
    const { start, video } = await play({
      intent: {
        kind: 'beginning',
        fileId: 'file-1',
        audio: { index: 0 },
        subtitle: { id: 'sub-2' },
        quality: '1080p',
      },
    });
    expect(start).toMatchObject({
      file_id: 'file-1',
      allow_alternate_versions: false,
      audio_track_index: 0,
      subtitle_track_id: 'sub-2',
      quality_preference: '1080p',
    });
    expect(video().src).toBe(`${BASE_URL}${firstUrl}&token=${ACCESS_TOKEN}`);
    expect(loadSource).not.toHaveBeenCalled();
    expectNative(start);
  });

  it('passes a signed playlist on another origin to the native player without account credentials', async () => {
    const url = `https://node.example.org${firstUrl}`;
    const { video } = await play({ url });
    expect(video().src).toBe(url);
    expect(loadSource).not.toHaveBeenCalled();
  });

  it('keeps the native profile and uses the current token on a seek to a new playlist', async () => {
    const { calls, video, session } = await play();
    const first = video();
    fakeVideo(first).duration = 5400;
    fireEvent.loadedMetadata(first);
    fireEvent.playing(first);
    session.update({ accessToken: 'refreshed-fake' });
    await pressKey(KEY.up);
    await pressKey(KEY.right);
    await waitFor(() => expect(video()).not.toBe(first));
    expect(calls.replan[0]!.body).toMatchObject({
      operation: 'seek_reanchor',
      position_seconds: 30,
    });
    expectNative(calls.replan[0]!.body);
    expect(video().src).toBe(`${BASE_URL}${nextUrl}&token=refreshed-fake`);
    expect(loadSource).not.toHaveBeenCalled();
  });

  it('switches the same playlist to hls.js when the output loses native DV support', async () => {
    const { controller, calls, loads } = await startController();
    try {
      const first = loads.at(-1)!;
      device('MSE-only DV');
      await controller.replan('output_change');
      expectOrdinary(calls.replan[0]!.body);
      expect(loads.at(-1)).toMatchObject({ loadId: first.loadId + 1, nativeHls: false });
      expect(first).toMatchObject({ nativeHls: true });
      expectNative(calls.start[0]!.body);
    } finally {
      controller.dispose();
    }
  });

  it.each(['start', 'output'])('ignores a replaced session’s late %s probe', async (probe) => {
    const { controller, loads } = await startController();
    try {
      let finish!: (flags: typeof hdrFlags) => void;
      const pending = new Promise<typeof hdrFlags>((resolve) => (finish = resolve));
      setPlatformForTests({ ...getPlatform(), readHdrConfig: () => pending });
      const stale = probe === 'start' ? controller.start(100) : controller.replan('output_change');

      device('native DV through level 9');
      const plan = playlist(2, watchVersion(mkv), nextUrl).playback_plan!;
      const replacement = playableDecision({ ...plan, session_id: 'session-2' }, 'session-2');
      const calls = servePlayback(server, { start: [replacement], replan: [replacement] });
      sessionAbandoned();
      await controller.start(300);
      finish({ ...hdrFlags, dolbyVision: false });
      const result = await stale;
      if (probe === 'output') expect(result).toEqual({ kind: 'busy' });
      expect(calls.start).toMatchObject([{ body: { start_position: 300 } }]);

      await controller.replan('track_change');
      expect(calls.replan).toMatchObject([
        { sessionId: 'session-2', body: { operation: 'track_change' } },
      ]);
      expectNative(calls.replan[0]!.body, 9);
      expect(loads.at(-1)).toMatchObject({ sessionId: 'session-2', nativeHls: true });
    } finally {
      controller.dispose();
    }
  });

  it.each([
    ['aac', 'webOS', 'server_transcode_hls', false, false],
    ['ac3', 'webOS', 'server_transcode_hls', false, true],
    ['aac', 'native-only HEVC', 'server_transcode_hls', false, true],
    ['aac', 'webOS', 'server_transcode_hls', true, true],
    ['aac', 'webOS', 'server_remux_hls', false, true],
  ] as const)(
    'routes 1080p HEVC/%s on %s: %s with DV=%s',
    async (audio, runtime, delivery, dolbyVision, nativeHls) => {
      const decision = playlist(2, watchVersion(mkv), nextUrl, delivery);
      const plan = decision.playback_plan!;
      plan.claims.video.dolby_vision = dolbyVision;
      plan.effective_recipe = { video_codec: 'hevc', audio_codec: audio };
      plan.timeline.player_start_seconds = 81;
      const { controller, loads } = await startController([decision], runtime);
      try {
        expect(loads.at(-1)!.nativeHls).toBe(true);
        await controller.qualityChange('1080p');
        expect(loads.at(-1)).toMatchObject({ quality: '1080p', nativeHls });
      } finally {
        controller.dispose();
      }
    },
  );

  it('returns to Auto on hls.js after a native quality pick fails and stays there on refresh', async () => {
    const file = watchVersion(mkv);
    const { controller, calls, loads } = await startController([
      playlist(2, file, nextUrl),
      playlist(1, file, firstUrl),
    ]);
    try {
      await controller.qualityChange('1080p');
      expect(loads.at(-1)).toMatchObject({ quality: '1080p', nativeHls: true });
      controller.attachEngine(new FakeEngine());
      await controller.onMediaError({ code: 3, message: 'decode' });
      expect(calls.replan[1]!.body).toMatchObject({
        operation: 'quality_change',
        quality_preference: 'auto',
      });
      expectRecovery(calls.replan[1]!.body, true, [1]);
      expect(loads.at(-1)).toMatchObject({ quality: 'auto', nativeHls: false });

      await controller.replan('output_change');
      expectRecovery(calls.replan[2]!.body, true, [1]);
      expect(loads.at(-1)!.nativeHls).toBe(false);
    } finally {
      controller.dispose();
    }
  });

  it('keeps HDR10 fallback when a direct audio mismatch withdraws native selection', async () => {
    const direct = playableDecision(
      playbackPlan({
        plan_id: 'plan:2',
        plan_attempt_key: 'v3:key-2',
        selected_tracks: { audio: { id: 'file:file-1:audio:1', index: 1 } },
      }),
    );
    const file = watchVersion(mkv);
    const fallback = playlist(3, file, nextUrl);
    const audio = vi.spyOn(videoEngine, 'supportsAudioSelection').mockReturnValue(true);
    const { controller, calls, loads } = await startController([
      playlist(1, file, firstUrl),
      direct,
      fallback,
    ]);
    const audioClaim = 'client_selected_audio_track_v1';
    const hdrClaim = 'client_dv8_base_layer_fallback_v1';
    async function refuseAudio(attempt: typeof calls) {
      controller.attachEngine(Object.assign(new FakeEngine(), { selectAudioTrack: () => false }));
      controller.onLoadedMetadata();
      await vi.waitFor(() => expect(loads.at(-1)!.plan.plan_id).toBe('plan:3'));
      expect(attempt.replan.at(-1)!.body.failure).toMatchObject({
        classification: 'audio_track_mismatch',
      });
    }
    try {
      await controller.replan('output_change');
      expectNative(calls.replan[0]!.body);
      expect(expectMkv(calls.replan[0]!.body).direct.validated_claims).toContain(audioClaim);

      controller.attachEngine(new FakeEngine());
      await controller.onMediaError({ code: 3, message: 'decode' });
      expect(expectMkv(calls.replan[1]!.body).direct.validated_claims).toEqual(
        expect.arrayContaining([hdrClaim, audioClaim]),
      );

      await refuseAudio(calls);
      await controller.replan('output_change');
      await controller.replan('output_change');
      for (const { body } of [calls.replan[2]!, calls.replan[3]!, calls.replan[4]!]) {
        const { direct } = expectMkv(body);
        expect(direct.validated_claims).toContain(hdrClaim);
        expect(direct.validated_claims).not.toContain(audioClaim);
        expect(direct.dv8_base_layer_compatibility_ids).toEqual([1]);
      }

      const fresh = servePlayback(server, { start: [direct], replan: [fallback] });
      sessionAbandoned();
      await controller.start(0);
      await refuseAudio(fresh);
    } finally {
      audio.mockRestore();
      controller.dispose();
    }
  });

  it('sends no native failure recovery after the viewer stops during the profile refresh', async () => {
    const { controller, calls } = await startController();
    try {
      const pending = controller.replan('failure_recovery');
      await controller.stop();
      expect(await pending).toEqual({ kind: 'busy' });
      expect(calls.stop).toHaveLength(1);
      expect(calls.replan).toHaveLength(0);
    } finally {
      controller.dispose();
    }
  });

  it.each<[string, S['WatchVideoTrack'], StartIntent | undefined, boolean, number[]?]>([
    ['unconfirmed ID 1', { ...dv, dv_bl_compat_id_present: false }, undefined, false],
    ['HLG base', { ...dv, dv_bl_compat_id: 4 }, undefined, false],
    ['Auto with alternates', dv, { kind: 'resume' }, false],
    ['Auto with alternates and ID negotiation', dv, { kind: 'resume' }, true, [1]],
    ['pinned HDR10 file', dv, { kind: 'beginning', fileId: 'file-1' }, true],
  ])('limits base-layer recovery: %s', async (_, track, intent, claim, ids) => {
    const { start, calls, video } = await play({
      runtime: ids ? 'webOS' : 'no compatibility ID feature',
      overrides: { video_tracks: [track] },
      alternate: { ...mkv, video_tracks: [{ ...dv, dv_bl_compat_id: 4 }] },
      intent,
    });
    expectNative(start);
    const first = video();
    fakeVideo(first).error = { code: 3, message: 'decode' };
    fireEvent.error(first);
    await waitFor(() => expect(video()).not.toBe(first));
    expectRecovery(calls.replan[0]!.body, claim, ids);
  });

  it('offers the sole HDR10 base without unnegotiated IDs and stops on a repeated hls.js plan', async () => {
    const { start, calls, video } = await play({ runtime: 'no compatibility ID feature' });
    expectNative(start);
    const first = video();
    fakeVideo(first).error = { code: 3, message: 'decode' };
    fireEvent.error(first);
    await waitFor(() => expect(video()).not.toBe(first));
    expect(calls.replan[0]!.body).toMatchObject({
      operation: 'failure_recovery',
      attempted_plan_keys: ['v3:key-1'],
      attempt_count: 1,
    });
    expectRecovery(calls.replan[0]!.body, true);
    expect(loadSource).toHaveBeenCalledWith(`${BASE_URL}${nextUrl}`);
    fakeVideo(video()).error = { code: 3, message: 'decode' };
    fireEvent.error(video());
    await screen.findByTestId('player-error');
    expect(calls.replan).toHaveLength(2);
    expect(calls.replan[1]!.body).toMatchObject({
      attempted_plan_keys: ['v3:key-1', 'v3:key-2'],
      attempt_count: 2,
    });
    expectRecovery(calls.replan[1]!.body, true);
    expect(loadSource).toHaveBeenCalledTimes(1);
  });

  it('leaves source level and base-layer compatibility to Silo, reporting the measured limit', async () => {
    const { start, video } = await play({
      overrides: { video_tracks: [{ ...dv, dv_level: 7, dv_bl_compat_id: 4 }] },
    });
    expect(loadSource).not.toHaveBeenCalled();
    expect(video().src).toBe(`${BASE_URL}${firstUrl}&token=${ACCESS_TOKEN}`);
    expectNative(start);
  });

  it.each<[string, Partial<S['WatchFileVersion']>]>([
    ['HDR without DV', { video_tracks: [] }],
    ['profile 8 only on a secondary track', { video_tracks: [{ ...dv, dv_profile: 5 }, dv] }],
    ['MP4', { container: 'mp4' }],
    ['an EL presence flag', { video_tracks: [{ ...dv, dv_el_present: true }] }],
    ['a full enhancement layer', { video_tracks: [{ ...dv, dv_enhancement_layer: 'fel' }] }],
    ['a minimal enhancement layer', { video_tracks: [{ ...dv, dv_enhancement_layer: 'mel' }] }],
  ])('keeps normal playback for the selected file with %s', async (_, file) => {
    const { start } = await play({
      overrides: file,
      alternate: mkv,
      intent: { kind: 'beginning', fileId: 'file-1' },
    });
    expect(expectOrdinary(start)?.dolby_vision_profiles).toContain(8);
    expect(loadSource).toHaveBeenCalledWith(`${BASE_URL}${firstUrl}`);
  });

  it.each([
    ['OLED65C2PUB', 79],
    [null, 79],
    ['OLED65C1PUB', 87],
    ['OLED65C1PUB', 132],
  ] as const)('keeps direct DV8 and hls.js on %s with Chrome %i', async (model, chrome) => {
    const { start } = await play({ model, chrome });
    const { caps, direct, hls } = expectHlsJs(start);
    for (const delivery of [direct, hls]) {
      expect((delivery.hdr_details ?? caps.hdr_details)?.dolby_vision_profiles).toContain(8);
    }
    expect(loadSource).toHaveBeenCalledWith(`${BASE_URL}${firstUrl}`);
  });

  it.each<Runtime>([
    'browser',
    'no DV flag',
    'MSE-only HLS',
    'MSE-only HEVC',
    'MSE-only DV',
    'dvhe.08 but no dvh1.08',
    'no remux delivery',
    'a legacy server',
  ])('keeps normal playback with %s', async (runtime) => {
    const { start } = await play({ runtime });
    expectOrdinary(start);
    expect(loadSource).toHaveBeenCalledWith(`${BASE_URL}${firstUrl}`);
  });
});
