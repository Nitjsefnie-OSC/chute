// The removals from the viewer's own lists. The server's answer still holds a title until its
// removal is through, so a title is left out of every answer that was asked for before that,
// whatever had the list read. What was read stays as it came: a refused removal is only forgotten.
import { useSyncExternalStore } from 'react';
import {
  partialMatchKey,
  useQueryClient,
  type Query,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import type { PersonalList } from './lists';

/**
 * Every read of one list, whatever its sort and type. Under `library`, so what drops or renews the
 * library's reads (another profile, a change to a title) does the same to these.
 */
export const listKey = (list: PersonalList, baseUrl: string, profileId: string) => [
  'library',
  'list',
  list,
  baseUrl,
  profileId,
];

interface Removal {
  /** The key of the list (`listKey`). */
  key: QueryKey;
  id: string;
  /** When the server had removed it, by `performance.now()`; undefined while that is under way. */
  through?: number;
}

function createStore() {
  let removals: readonly Removal[] = [];
  const listeners = new Set<() => void>();
  return {
    get: () => removals,
    set: (next: readonly Removal[]) => {
      removals = next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

/** The removals next to the query cache whose answers they are left out of. */
const stores = new WeakMap<QueryClient, ReturnType<typeof createStore>>();

function storeOf(queryClient: QueryClient) {
  const store = stores.get(queryClient) ?? createStore();
  stores.set(queryClient, store);
  return store;
}

/** A title that has been taken off a list; one of the two is called when the server answers. */
export interface TakenOff {
  /** The server has removed it; the caller renews the cards, the list among them. */
  confirm: () => void;
  /** Shows it again where it stood, and has the list read again unless it is losing other titles. */
  putBack: () => void;
}

/** Takes a title off a list and its count before the server has answered. */
export function takeOffList(queryClient: QueryClient, key: QueryKey, id: string): TakenOff {
  const store = storeOf(queryClient);
  const removal: Removal = { key, id };
  const others = () => store.get().filter((other) => other !== removal);
  store.set([...store.get(), removal]);
  return {
    confirm: () => store.set([...others(), { ...removal, through: performance.now() }]),
    putBack: () => {
      store.set(others());
      void queryClient.invalidateQueries({
        queryKey: key,
        predicate: notLosingTitles(queryClient),
      });
    },
  };
}

/** The removals from all lists; a new one, or one that ends, renders the caller again. */
export function useRemovals(): readonly Removal[] {
  const { subscribe, get } = storeOf(useQueryClient());
  return useSyncExternalStore(subscribe, get);
}

/** Whether an answer of the list `key`, asked for at `askedAt`, can still hold a title that is gone. */
export const isTakenOff = (
  removals: readonly Removal[],
  key: QueryKey,
  id: string,
  askedAt: number,
) =>
  removals.some(
    (removal) =>
      removal.id === id &&
      askedAt < (removal.through ?? Infinity) &&
      partialMatchKey(key, removal.key),
  );

/**
 * For what renews reads: false for the reads of a list that a title is being removed from. The last
 * removal that ends has it read once, instead of each of them.
 */
export function notLosingTitles(queryClient: QueryClient): (query: Query) => boolean {
  const running = storeOf(queryClient)
    .get()
    .filter(({ through }) => through === undefined);
  return ({ queryKey }) => !running.some(({ key }) => partialMatchKey(queryKey, key));
}
