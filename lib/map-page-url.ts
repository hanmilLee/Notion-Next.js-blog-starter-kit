import { ExtendedRecordMap } from 'notion-types';
import { uuidToId, parsePageId } from 'notion-utils';

import { Site } from './types';
import { includeNotionIdInUrls } from './config';
import { getCanonicalPageId } from './get-canonical-page-id';

// include UUIDs in page URLs during local development but not in production
// (they're nice for debugging and speed up local dev)
const uuid = !!includeNotionIdInUrls;

export const mapPageUrl =
  (site: Site, recordMap: ExtendedRecordMap, searchParams: URLSearchParams, draftView: boolean) =>
  (pageId = '') => {
    const pageUuid = parsePageId(pageId, { uuid: true });

    if (uuidToId(pageUuid) === site.rootNotionPageId) {
      return createUrl('/', searchParams);
    } else {
      return createUrl(
        `/${getCanonicalPageId(pageUuid, recordMap, { uuid: draftView ? true : uuid })}`,
        searchParams,
      );
    }
  };

export const canonicalPath = (pageSlug = '') => `/${encodeURIComponent(pageSlug)}`;

export const getCanonicalPageUrl =
  (site: Site, recordMap: ExtendedRecordMap) =>
  (pageId = '') => {
    const id = parsePageId(pageId, { uuid: true });
    if (!id) return undefined;

    const slug =
      uuidToId(id) === site.rootNotionPageId ? '' : getCanonicalPageId(id, recordMap, { uuid: false });

    return slug === null ? undefined : `https://${site.domain}${canonicalPath(slug)}`;
  };

function createUrl(path: string, searchParams: URLSearchParams) {
  return [path, searchParams.toString()].filter(Boolean).join('?');
}
