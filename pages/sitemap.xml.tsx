import type { GetServerSideProps } from 'next';
import type { SiteMap } from 'lib/types';
import { domain } from 'lib/config';
import { canonicalPath } from 'lib/map-page-url';
import { uuidToId } from 'notion-utils';
import { getSiteMap } from 'lib/get-site-map';

export const getServerSideProps: GetServerSideProps = async ({ req, res }) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.write(JSON.stringify({ error: 'method not allowed' }));
    res.end();
    return {
      props: {},
    };
  }

  const siteMap = await getSiteMap();

  // cache for up to 8 hours
  res.setHeader('Cache-Control', 'public, max-age=28800, stale-while-revalidate=28800');
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.write(createSitemap(siteMap));
  res.end();

  return {
    props: {},
  };
};

const createSitemap = ({ site, canonicalPageMap }: SiteMap) => {
  const paths = new Set([canonicalPath()]);

  for (const [slug, pageId] of Object.entries(canonicalPageMap)) {
    if (slug && uuidToId(pageId) !== site.rootNotionPageId) paths.add(canonicalPath(slug));
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Array.from(paths, path => `  <url><loc>https://${domain}${path}</loc></url>`).join('\n')}
</urlset>
`;
};

export default () => null;
