import { STORAGE_KEYS } from '../config/constants';
import type { SyncEntity, SyncQueueItem } from '../types/database';
import { generateId } from '../utils/formatters';
import { readJson, writeJson, type StorageAdapter } from './storage';

export type SyncPushHandler = (item: SyncQueueItem) => Promise<{ ok: boolean; error?: string }>;

export async function getSyncQueue(
  userId: string,
  adapter?: StorageAdapter
): Promise<SyncQueueItem[]> {
  return readJson<SyncQueueItem[]>(STORAGE_KEYS.SYNC_QUEUE(userId), [], adapter);
}

/**
 * Enqueues an offline-safe mutation. Consecutive upserts for the same entity + clientId
 * are deduplicated so the queue stays compact even during long offline sessions.
 */
export async function enqueueSyncItem(
  userId: string,
  entity: SyncEntity,
  operation: 'upsert' | 'delete',
  payload: Record<string, unknown>,
  adapter?: StorageAdapter
): Promise<SyncQueueItem[]> {
  const queue = await getSyncQueue(userId, adapter);
  const dedupeKey = String(payload.client_id ?? payload.id ?? payload.activity_date ?? '');

  const filtered = dedupeKey
    ? queue.filter((item) => {
        const existingKey = String(
          item.payload.client_id ?? item.payload.id ?? item.payload.activity_date ?? ''
        );
        return !(item.entity === entity && existingKey === dedupeKey);
      })
    : queue;

  const newItem: SyncQueueItem = {
    id: generateId('sync'),
    entity,
    operation,
    payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
  };

  const next = [...filtered, newItem];
  await writeJson(STORAGE_KEYS.SYNC_QUEUE(userId), next, adapter);
  return next;
}

/**
 * Processes pending offline mutations sequentially in FIFO order.
 * Failed items remain in the queue with incremented attempt count for later retry.
 */
export async function processSyncQueue(
  userId: string,
  handler: SyncPushHandler,
  adapter?: StorageAdapter
): Promise<{ synced: number; failed: number; remaining: SyncQueueItem[] }> {
  const queue = await getSyncQueue(userId, adapter);
  if (queue.length === 0) {
    return { synced: 0, failed: 0, remaining: [] };
  }

  let synced = 0;
  let failed = 0;
  const remaining: SyncQueueItem[] = [];

  for (const item of queue) {
    try {
      const result = await handler(item);
      if (result.ok) {
        synced += 1;
      } else {
        failed += 1;
        remaining.push({
          ...item,
          attempts: item.attempts + 1,
          lastError: result.error ?? 'Sync failed',
        });
      }
    } catch (err) {
      failed += 1;
      remaining.push({
        ...item,
        attempts: item.attempts + 1,
        lastError: err instanceof Error ? err.message : 'Network error',
      });
    }
  }

  await writeJson(STORAGE_KEYS.SYNC_QUEUE(userId), remaining, adapter);
  if (synced > 0) {
    await writeJson(STORAGE_KEYS.LAST_SYNCED(userId), new Date().toISOString(), adapter);
  }

  return { synced, failed, remaining };
}
