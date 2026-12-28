import { describe, expect, it } from 'vitest';
import type { StorageAdapter } from '../src/services/storage';
import {
  enqueueSyncItem,
  getSyncQueue,
  processSyncQueue,
} from '../src/services/syncQueue';

function createMemoryStorage(): StorageAdapter {
  const map = new Map<string, string>();
  return {
    async getItem(k) {
      return map.get(k) ?? null;
    },
    async setItem(k, v) {
      map.set(k, v);
    },
    async removeItem(k) {
      map.delete(k);
    },
  };
}

describe('Offline sync queue', () => {
  it('enqueues and deduplicates consecutive upserts for the same entity/client_id', async () => {
    const storage = createMemoryStorage();
    await enqueueSyncItem('u1', 'workout_session', 'upsert', { client_id: 'ws_1', name: 'Old' }, storage);
    await enqueueSyncItem('u1', 'workout_session', 'upsert', { client_id: 'ws_1', name: 'Updated' }, storage);
    await enqueueSyncItem('u1', 'gps_activity', 'upsert', { client_id: 'gps_1' }, storage);

    const queue = await getSyncQueue('u1', storage);
    expect(queue).toHaveLength(2);
    expect(queue[0].payload.name).toBe('Updated');
  });

  it('retains failed items for retry and clears synced items', async () => {
    const storage = createMemoryStorage();
    await enqueueSyncItem('u1', 'workout_session', 'upsert', { client_id: 'ws_ok' }, storage);
    await enqueueSyncItem('u1', 'gps_activity', 'upsert', { client_id: 'gps_fail' }, storage);

    const firstPass = await processSyncQueue(
      'u1',
      async (item) =>
        item.payload.client_id === 'ws_ok'
          ? { ok: true }
          : { ok: false, error: 'Offline timeout' },
      storage
    );

    expect(firstPass.synced).toBe(1);
    expect(firstPass.failed).toBe(1);
    expect(firstPass.remaining).toHaveLength(1);
    expect(firstPass.remaining[0].attempts).toBe(1);

    const secondPass = await processSyncQueue('u1', async () => ({ ok: true }), storage);
    expect(secondPass.synced).toBe(1);
    expect(secondPass.remaining).toHaveLength(0);
  });
});
