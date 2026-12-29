import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import type { components } from '../api/generated/schema';
import { notLosingTitles } from '../features/lists/removals';

type Card = Pick<components['schemas']['CatalogItem'], 'content_id' | 'series_id'>;
type Row = { items: Card[]; library_id?: string };
export type CatalogChanges = Map<string, Set<string | undefined>>;

/** Only inspect the card slots a query declares, never the rest of a detail or unrelated reads. */
export function catalogRead(
  catalog: 'item' | 'items' | 'row' | 'rows' | 'pages',
  baseUrl: string,
  profileId: string,
  libraryId?: string,
) {
  return { catalog, baseUrl, profileId, libraryId };
}

/** A gap has no replay: renew the catalog reads together. Inactive reads wait until Back. */
export function refreshCatalog(
  client: QueryClient,
  baseUrl: string,
  profileId: string,
  changes?: CatalogChanges,
) {
  const canRefresh = notLosingTitles(client);
  void client.invalidateQueries({
    predicate(query) {
      const meta = query.meta as ReturnType<typeof catalogRead> | undefined;
      const { data } = query.state;
      if (!meta?.catalog || meta.baseUrl !== baseUrl || meta.profileId !== profileId) {
        return false;
      }
      if (!data || !canRefresh(query)) return false;
      if (!changes) return true;
      const changed = (id: string, library?: string) => {
        const libraries = changes.get(id);
        return !!libraries && (!library || libraries.has(undefined) || libraries.has(library));
      };
      const card = (item: Card, library = meta.libraryId) =>
        changed(item.content_id, library) || (!!item.series_id && changed(item.series_id, library));
      const row = ({ items, library_id }: Row) => items.some((item) => card(item, library_id));
      switch (meta.catalog) {
        case 'item':
          return card(data as Card);
        case 'items':
          return (data as Card[]).some((item) => card(item));
        case 'row':
          return row(data as Row);
        case 'rows':
          return (data as Row[]).some(row);
        case 'pages':
          return (data as InfiniteData<Row>).pages.some(row);
      }
    },
  });
}
