// Typed fixtures for notifications: what a server that keeps them says, and one of them.
import type { components } from '../api/generated/schema';
import { BASE_URL } from './apiFixtures';

type S = components['schemas'];

export const NOTIFICATIONS = `${BASE_URL}/api/v2/notifications`;

export const notificationCapabilities = (
  overrides: Partial<S['NotificationCapabilities']> = {},
): S['NotificationCapabilities'] => ({
  state: 'available',
  allowed: true,
  revision: 'r1',
  in_app: { enabled: true },
  apple_push: { available: false, provider: 'apns', supported_modes: [] },
  android_push: { available: false, provider: 'fcm', supported_modes: [] },
  web_push: { available: false },
  webhooks: { available: false, max_per_profile: 0, supported_types: [] },
  email: { available: false, digest_hour: 8, modes: [] },
  discord: { available: false, digest_hour: 8, modes: [] },
  series: { available: false, bulk_mute: false, mute: false },
  plugin_destinations: { available: false, max_per_profile: 0 },
  ...overrides,
});

/** An unread one. */
export const notification = (
  overrides: Partial<S['NotificationItem']> = {},
): S['NotificationItem'] => ({
  id: 'n1',
  type: 'episode.available',
  profile_id: 'p1',
  reason_flags: {},
  created_at: '2026-12-29T10:00:00.000Z',
  read_at: null,
  ...overrides,
});
