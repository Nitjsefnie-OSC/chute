import { afterEach, describe, expect, it, vi } from 'vitest';
import { fake, installFakeBridge } from '../test/fakeBridge';
import { openLocalSecretStore } from './shared/secretStore';
import { getPlatform, setPlatformForTests } from '.';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  setPlatformForTests(null);
});

describe('getPlatform', () => {
  it('picks the browser without a Luna bridge', () => {
    expect(getPlatform().id).toBe('browser');
  });

  it.each(['WebOSServiceBridge', 'PalmServiceBridge'] as const)('picks webOS with %s', (name) => {
    installFakeBridge(name);
    expect(getPlatform().id).toBe('webos');
    expect(getPlatform().proxyFetch).toBeTypeOf('function');
  });

  it('both platforms open the sign-in store through openLocalSecretStore', () => {
    expect(getPlatform().openSecretStore).toBe(openLocalSecretStore);
    installFakeBridge();
    setPlatformForTests(null);
    expect(getPlatform().id).toBe('webos');
    expect(getPlatform().openSecretStore).toBe(openLocalSecretStore);
  });

  it.each([
    ['Chrome/119.0.0.0', false],
    ['Firefox/132.0', false],
    ['Chrome/120.0.0.0', true],
    ['Chrome/132.0.0.0', true],
  ])('both platforms answer for %s whether glass is drawn: %s', (agent, glass) => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(agent);
    expect(getPlatform().drawsGlass()).toBe(glass);
    installFakeBridge();
    setPlatformForTests(null);
    expect(getPlatform().id).toBe('webos');
    expect(getPlatform().drawsGlass()).toBe(glass);
  });

  it('is memoised: a bridge that appears later does not switch the platform', () => {
    const first = getPlatform();
    installFakeBridge();
    expect(getPlatform()).toBe(first);
    expect(first.id).toBe('browser');
    expect(fake.instances).toHaveLength(0);
  });

  it('setPlatformForTests pins a platform and null detects again', () => {
    const pinned = { ...getPlatform(), id: 'webos' as const };
    setPlatformForTests(pinned);
    expect(getPlatform()).toBe(pinned);
    setPlatformForTests(null);
    expect(getPlatform().id).toBe('browser');
  });
});
