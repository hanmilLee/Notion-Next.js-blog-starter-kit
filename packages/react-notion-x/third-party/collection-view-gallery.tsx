import * as React from 'react';
import { PageBlock } from 'notion-types';
import { getBlockTitle, getPageProperty, parsePageId } from 'notion-utils';

import { CollectionViewProps } from '../types';
import { cs } from '../utils';
import { getCollectionGroups } from './collection-utils';
import { useNotionContext } from '../context';
import { CollectionCard } from './collection-card';
import { CollectionGroup } from './collection-group';

const vehicleDayArticleId = '16850ee8-54fc-80d7-8448-c3363c7c581c';

const defaultBlockIds = [];

export const CollectionViewGallery: React.FC<CollectionViewProps> = ({
  collection,
  collectionView,
  collectionData,
}) => {
  const isGroupedCollection = collectionView?.format?.collection_group_by;

  if (isGroupedCollection) {
    const collectionGroups = getCollectionGroups(collection, collectionView, collectionData);

    return collectionGroups.map((group, index) => (
      <CollectionGroup key={index} {...group} collectionViewComponent={Gallery} />
    ));
  }

  const blockIds =
    (collectionData['collection_group_results']?.blockIds ?? collectionData.blockIds) ||
    defaultBlockIds;

  return <Gallery collectionView={collectionView} collection={collection} blockIds={blockIds} />;
};

function Gallery({ blockIds, collectionView, collection }) {
  const { recordMap, rootPageId } = useNotionContext();
  const root = recordMap.block[parsePageId(rootPageId, { uuid: true })]?.value;
  const isRootGallery = root?.content?.some(id =>
    (recordMap.block[id]?.value as { view_ids?: string[] })?.view_ids?.includes(collectionView.id),
  );
  const {
    gallery_cover = { type: 'none' },
    gallery_cover_size = 'medium',
    gallery_cover_aspect = 'cover',
  } = collectionView.format || {};

  if (isRootGallery) return <JournalArchive blockIds={blockIds} />;

  return (
    <div className="">
      <div className="postListWrap">
        <div className={'postList'}>
          {blockIds?.map(blockId => {
            const block = recordMap.block[blockId]?.value as PageBlock;
            if (!block) return null;

            return (
              <CollectionCard
                collection={collection}
                block={block}
                cover={gallery_cover}
                coverSize={gallery_cover_size}
                coverAspect={gallery_cover_aspect}
                properties={collectionView.format?.gallery_properties}
                key={blockId}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

function JournalArchive({ blockIds }: { blockIds: string[] }) {
  const { recordMap, components, mapPageUrl, mapImageUrl } = useNotionContext();
  const [query, setQuery] = React.useState('');
  const [topic, setTopic] = React.useState('');
  const searchId = React.useId();
  const topicId = React.useId();
  const posts = React.useMemo(
    () =>
      blockIds.flatMap(id => {
        const block = recordMap.block[id]?.value;
        if (
          block?.type !== 'page' ||
          getPageProperty<boolean>('Public', block, recordMap) === false
        ) {
          return [];
        }

        return [
          {
            id,
            title: getBlockTitle(block, recordMap),
            description: getPageProperty<string>('설명', block, recordMap),
            topics: (getPageProperty<string[]>('태그', block, recordMap) ?? [])
              .map(tag => tag.trim())
              .filter(Boolean),
            date: block.created_time
              ? new Date(block.created_time).toISOString().slice(0, 10)
              : null,
          },
        ];
      }),
    [blockIds, recordMap],
  );
  const topics = Array.from(new Set(posts.flatMap(post => post.topics))).sort((a, b) =>
    a.localeCompare(b, 'ko'),
  );
  const terms = query.toLocaleLowerCase('ko').trim().split(/\s+/).filter(Boolean);
  const isFiltered = Boolean(topic || terms.length);
  const matching = posts.filter(post => {
    const text = [post.title, post.description, ...post.topics].join(' ').toLocaleLowerCase('ko');
    return (!topic || post.topics.includes(topic)) && terms.every(term => text.includes(term));
  });

  const [featured, ...archive] = posts;
  const archivePosts = isFiltered ? matching : archive;

  function renderPost(post: typeof posts[number], showPreview = false, isFeatured = false) {
    const block = recordMap.block[post.id]?.value;
    const cover = block?.type === 'page' ? block.format?.page_cover : undefined;
    const coverPosition =
      block?.type === 'page' ? (1 - (block.format?.page_cover_position || 0.5)) * 100 : 50;
    const preview = showPreview && cover ? mapImageUrl(cover, block) : undefined;
    const description =
      isFeatured && post.id === vehicleDayArticleId
        ? '날짜와 번호판 끝자리를 비교해 운행 제한일을 알려 주는 아이폰 단축어.'
        : post.description?.trim();

    return (
      <components.PageLink
        href={mapPageUrl(post.id)}
        prefetch={false}
        className={cs('journal-post-link', Boolean(preview) && 'journal-post-link-with-preview')}
      >
        <div className="journal-post-copy">
          <h3>{post.title}</h3>
          {description && description !== post.title.trim() && <p>{description}</p>}
          <div className="journal-post-meta">
            {post.date && <time dateTime={post.date}>{post.date.replace(/-/g, '.')}</time>}
            {post.topics.length > 0 && <span>{post.topics.join(' · ')}</span>}
          </div>
        </div>
        {preview && (
          <div className="journal-post-preview">
            {components.Image ? (
              <components.Image
                src={preview}
                alt=""
                width={480}
                height={270}
                sizes={
                  isFeatured
                    ? '(min-width: 768px) 480px, (min-width: 480px) 450px, 350px'
                    : '(min-width: 768px) 272px, (min-width: 480px) 450px, 350px'
                }
                priority={isFeatured}
                style={{ objectPosition: `center ${coverPosition}%` }}
              />
            ) : (
              <img
                src={preview}
                alt=""
                loading={isFeatured ? 'eager' : 'lazy'}
                decoding="async"
                style={{ objectPosition: `center ${coverPosition}%` }}
              />
            )}
          </div>
        )}
      </components.PageLink>
    );
  }

  return (
    <section className="journal-archive" aria-label="글 목록">
      {featured && !isFiltered && (
        <div className="journal-featured">{renderPost(featured, true, true)}</div>
      )}
      <div className="journal-filters" role="search" aria-label="글 목록 검색">
        <div>
          <label htmlFor={searchId}>글 검색</label>
          <input
            id={searchId}
            type="search"
            value={query}
            placeholder="제목, 설명, 태그"
            onChange={event => setQuery(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor={topicId}>태그</label>
          <select id={topicId} value={topic} onChange={event => setTopic(event.target.value)}>
            <option value="">전체 태그</option>
            {topics.map(tag => (
              <option key={tag}>{tag}</option>
            ))}
          </select>
        </div>
      </div>
      <p className="journal-results" role="status">
        {isFiltered ? `${matching.length}개 글` : ''}
      </p>
      {archivePosts.length > 0 && (
        <ul className="journal-posts">
          {archivePosts.map((post, index) => (
            <li key={post.id}>{renderPost(post, !isFiltered && index < 3)}</li>
          ))}
        </ul>
      )}
      {!matching.length && <p>검색 조건에 맞는 글이 없습니다.</p>}
    </section>
  );
}
