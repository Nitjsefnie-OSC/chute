import type { QueryClient } from '@tanstack/react-query';
import { toApiError } from '../api/client';
import { SiloApiError } from '../api/problem';
import { notLosingTitles } from '../features/lists/removals';
import type { SiloContextValue } from './SiloContext';
import { refreshCatalog, type CatalogChanges } from './catalogReads';

const PROTOCOL = 'silo.events.v2';
const offersCatalog = (channels: unknown) =>
  Array.isArray(channels) && channels.includes('catalog');

function parseFrame(text: unknown) {
  if (typeof text !== 'string') return null;
  try {
    return JSON.parse(text) as {
      type?: unknown;
      channels?: unknown;
      channel?: unknown;
      event?: unknown;
      data?: { change?: unknown; content_id?: unknown; library_id?: unknown };
    } | null;
  } catch {
    return null;
  }
}

/** The ticket belongs to one profile proof. A token refresh alone keeps the subscription. */
export function watchCatalog(silo: SiloContextValue, queryClient: QueryClient) {
  const { session } = silo;
  let profileId: string | undefined;
  let proof: string | undefined;
  let stop: (() => void) | undefined;
  const sync = () => {
    const current = session.get();
    if (profileId === current?.profileId && proof === current?.profileToken) return;
    stop?.();
    profileId = current?.profileId;
    proof = current?.profileToken;
    stop = profileId ? subscribe(silo, queryClient, profileId) : undefined;
  };
  const off = session.on('changed', sync);
  sync();
  return () => {
    off();
    stop?.();
  };
}

function subscribe(
  { baseUrl, client, session }: SiloContextValue,
  queryClient: QueryClient,
  profileId: string,
) {
  const origin = new URL(baseUrl);
  const scheme = origin.protocol === 'https:' ? 'wss:' : 'ws:';
  const url = `${scheme}//${origin.host}/api/v2/events/ws?channels=catalog`;
  const changes: CatalogChanges = new Map();
  let batch: ReturnType<typeof setTimeout> | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let retryAfter = 0;
  let pending: AbortController | undefined;
  let socket: WebSocket | undefined;
  let delay = 1000;
  let supported = false;
  let catchUp = document.hidden;

  function disconnect() {
    pending?.abort();
    clearTimeout(retry);
    retry = undefined;
    clearTimeout(batch);
    batch = undefined;
    changes.clear();
    const previous = socket;
    socket = undefined;
    previous?.close();
  }

  function reconnect(wait = 0) {
    catchUp = true;
    retryAfter = Date.now() + wait;
    retry = setTimeout(connect, Math.max(wait, delay * (1 - Math.random() / 2)));
    delay = Math.min(30_000, delay * 2);
  }

  function accessChanged() {
    // The frame and its 4001 close are one change. Retire the socket before either can repeat it.
    disconnect();
    catchUp = false;
    const canRefresh = notLosingTitles(queryClient);
    void queryClient.invalidateQueries({
      predicate(query) {
        // Viewer reads key the profile immediately after the server, except the account's picker.
        const key = query.queryKey;
        const server = key.indexOf(baseUrl);
        return (
          server !== -1 &&
          (key[server + 1] === profileId || key[0] === 'profiles') &&
          canRefresh(query)
        );
      },
    });
    void connect();
  }

  async function connect() {
    pending = new AbortController();
    const { signal } = pending;
    try {
      if (!supported) {
        const { data, error, response } = await client.GET('/api/v2/events/capabilities', {
          signal,
        });
        if (signal.aborted) return;
        if (!data) throw toApiError(error, response);
        if (
          data.state !== 'available' ||
          data.schema_version !== 1 ||
          data.allowed !== true ||
          data.declared_channels !== true ||
          !(data.max_requested_channels >= 1) ||
          !offersCatalog(data.channels)
        )
          return;
        supported = true;
      }
      const { data, error, response } = await client.POST('/api/v2/events/ws-ticket', { signal });
      if (signal.aborted) return;
      if (!data) throw toApiError(error, response);
      if (
        data.protocol !== PROTOCOL ||
        typeof data.ticket !== 'string' ||
        !/^[A-Za-z0-9_-]+$/.test(data.ticket) ||
        !(data.expires_in > 0) ||
        !(data.max_connection_seconds > 0)
      )
        return;

      const token = session.get()?.accessToken;
      const connection = new WebSocket(url, [PROTOCOL, `silo.ticket.${data.ticket}`]);
      socket = connection;
      let subscribed = false;
      connection.onopen = () => {
        if (socket === connection && connection.protocol !== PROTOCOL) disconnect();
      };
      connection.onmessage = (message) => {
        if (socket !== connection) return;
        const frame = parseFrame(message.data);
        if (!frame) return;
        if (frame.type === 'access_changed') return accessChanged();
        if (!subscribed && frame.type === 'subscribed') {
          if (!offersCatalog(frame.channels)) return disconnect();
          subscribed = true;
          delay = 1000;
          if (catchUp) refreshCatalog(queryClient, baseUrl, profileId);
          catchUp = false;
          return;
        }
        if (
          !subscribed ||
          frame.type !== 'event' ||
          frame.channel !== 'catalog' ||
          frame.event !== 'catalog.item.changed' ||
          frame.data?.change !== 'metadata_updated'
        )
          return;
        const { content_id: id, library_id: library } = frame.data;
        if (typeof id !== 'string' || !id.trim()) return;
        if (library !== undefined && (typeof library !== 'string' || !library.trim())) return;
        const libraries = changes.get(id) ?? new Set<string | undefined>();
        changes.set(id, libraries.add(library));
        batch ??= setTimeout(() => {
          batch = undefined;
          refreshCatalog(queryClient, baseUrl, profileId, changes);
          changes.clear();
        }, 250);
      };
      connection.onclose = ({ code }) => {
        if (socket !== connection) return;
        socket = undefined;
        if (code === 4001) return accessChanged();
        catchUp = true;
        // Let the shared client refresh a revoked credential, unless it already did.
        if (code === 4002 && session.get()?.accessToken === token) {
          session.update({ accessToken: '', expiresAt: 0 });
        }
        if (subscribed && code === 4003) void connect();
        else reconnect(code === 4002 ? 30_000 : code === 4004 ? 5000 : 0);
      };
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof SiloApiError) {
        if (error.status < 500 && error.status !== 429) return;
        return reconnect(Math.min(error.retryAfter ?? 0, 60) * 1000);
      }
      reconnect();
    }
  }

  function visibility() {
    if (document.hidden) {
      disconnect();
      pending = undefined;
      catchUp = true;
    } else if (!pending && retry === undefined) {
      // Backgrounding cancels the timer, not the server's deadline.
      const remaining = retryAfter - Date.now();
      if (remaining > 0) retry = setTimeout(connect, remaining);
      else void connect();
    }
  }
  document.addEventListener('visibilitychange', visibility);
  visibility();
  return () => {
    document.removeEventListener('visibilitychange', visibility);
    disconnect();
  };
}
