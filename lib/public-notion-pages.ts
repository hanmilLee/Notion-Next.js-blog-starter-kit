import type { ExtendedRecordMap } from 'notion-types';
import { getPageProperty } from 'notion-utils';

const excludedPageIds = [
  '7d5900d2-b90f-4225-ad56-6a9208ac6cf9',
  '1cd50ee8-54fc-8046-a564-e1af533d875b',
];

const excludedReference = new RegExp(
  [
    ...excludedPageIds,
    ...excludedPageIds.map(id => id.replace(/-/g, '')),
    'CV[_ -]Hanmil[- ]Lee',
  ].join('|'),
  'i',
);

export function isExcludedPage(reference: string): boolean {
  if (!reference) return false;
  try {
    return excludedReference.test(decodeURIComponent(reference));
  } catch {
    return excludedReference.test(reference);
  }
}

// Notion can return child pages and their content in the record map of a public
// page. Strip the records before they reach route discovery or page props.
export function filterPublicRecordMap(recordMap: ExtendedRecordMap): ExtendedRecordMap {
  const blocks = Object.entries(recordMap.block);
  const excluded = new Set(excludedPageIds);

  for (const [id, entry] of blocks) {
    const { value: block, role } = entry;
    if (!block) continue;
    const { content, ...value } = block;
    const isUnpublishedCollectionPage =
      block.type === 'page' &&
      block.parent_table === 'collection' &&
      (block.alive === false ||
        getPageProperty<boolean>('Public', block, recordMap) === false ||
        getPageProperty<boolean>('Private', block, recordMap) === true ||
        getPageProperty<boolean>('Draft', block, recordMap) === true);
    if (
      role === 'none' ||
      isUnpublishedCollectionPage ||
      isExcludedPage(id) ||
      isExcludedPage(JSON.stringify(value))
    ) {
      excluded.add(id);
    }
  }

  const children = new Map<string, string[]>();
  for (const [id, { value }] of blocks) {
    if (!value?.parent_id) continue;
    const siblings = children.get(value.parent_id) ?? [];
    siblings.push(id);
    children.set(value.parent_id, siblings);
  }
  for (const id of excluded) {
    for (const child of children.get(id) ?? []) excluded.add(child);
  }

  const canPublish = (id: string) => !excluded.has(id) && !isExcludedPage(id);
  const block = Object.fromEntries(
    blocks
      .filter(([id]) => canPublish(id))
      .map(([id, entry]) => {
        const value = entry.value;
        if (!value?.content) return [id, entry];
        return [id, { ...entry, value: { ...value, content: value.content.filter(canPublish) } }];
      }),
  );

  const collection_query = Object.fromEntries(
    Object.entries(recordMap.collection_query ?? {}).map(([collectionId, views]) => [
      collectionId,
      Object.fromEntries(
        Object.entries(views).map(([viewId, query]) => [
          viewId,
          {
            ...query,
            ...(query.blockIds && { blockIds: query.blockIds.filter(canPublish) }),
            ...(query.groupResults && {
              groupResults: query.groupResults.map(group => ({
                ...group,
                blockIds: group.blockIds.filter(canPublish),
              })),
            }),
            ...(query.collection_group_results && {
              collection_group_results: {
                ...query.collection_group_results,
                blockIds: query.collection_group_results.blockIds.filter(canPublish),
              },
            }),
          },
        ]),
      ),
    ]),
  );

  return {
    ...recordMap,
    block,
    collection_query,
    signed_urls: Object.fromEntries(
      Object.entries(recordMap.signed_urls ?? {}).filter(
        ([id, url]) => canPublish(id) && !isExcludedPage(url),
      ),
    ),
  };
}
