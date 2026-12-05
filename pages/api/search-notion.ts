import { NextApiRequest, NextApiResponse } from 'next';
import { getBlockTitle, getPageContentBlockIds, getPageProperty, getTextContent } from 'notion-utils';
import { SearchResults } from 'notion-types';

import { getSiteMap } from 'lib/get-site-map';

export default async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method not allowed' });
  }

  const query = req.body?.query;
  if (typeof query !== 'string' || query.length > 200) {
    return res.status(400).json({ error: 'invalid search query' });
  }

  const terms = query.trim().toLocaleLowerCase('ko').split(/\s+/).filter(Boolean);
  const response: SearchResults = { results: [], total: 0, recordMap: { block: {} } };
  if (!terms.length) return res.json(response);

  // Search only pages already selected by the site's publishing rules.
  const { canonicalPageMap, pageMap } = await getSiteMap();
  for (const id of new Set(Object.values(canonicalPageMap))) {
    const recordMap = pageMap[id];
    const entry = recordMap.block[id];
    const title = getBlockTitle(entry.value, recordMap);
    if (!title) continue;

    const text = [
      title,
      getPageProperty<string>('설명', entry.value, recordMap),
      ...(getPageProperty<string[]>('태그', entry.value, recordMap) ?? []),
      ...getPageContentBlockIds(recordMap, id)
        .map(blockId => recordMap.block[blockId]?.value)
        .filter(block => block && block.type !== 'page' && block.type !== 'collection_view_page')
        .map(block => getTextContent(block.properties?.title)),
    ].join(' ').toLocaleLowerCase('ko');
    if (!terms.every(term => text.includes(term))) continue;

    response.total++;
    if (response.results.length < 20) {
      response.recordMap.block[id] = {
        ...entry,
        value: { ...entry.value, content: [] },
      };
      response.results.push({ id, isNavigable: true, score: 1, highlight: { pathText: '', text: '' } });
    }
  }

  return res.json(response);
};
