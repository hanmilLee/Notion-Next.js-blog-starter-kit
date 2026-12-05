import * as React from 'react';
import * as Select from '@radix-ui/react-select';
import { PageBlock } from 'notion-types';
import { getBlockTitle, getPageProperty, parsePageId } from 'notion-utils';

import { CollectionViewProps } from '../types';
import { getCollectionGroups } from './collection-utils';
import { useNotionContext } from '../context';
import { CollectionCard } from './collection-card';
import { CollectionGroup } from './collection-group';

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
        if (block?.type !== 'page') {
          return [];
        }

        return [
          {
            id,
            cover: block.format?.page_cover,
            coverPosition: (1 - (block.format?.page_cover_position ?? 0.5)) * 100,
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

  function renderPost(post: typeof posts[number], isFeatured = false) {
    const block = recordMap.block[post.id].value;
    const preview = post.cover ? mapImageUrl(post.cover, block) : undefined;
    const description = post.description?.trim();

    return (
      <components.PageLink
        href={mapPageUrl(post.id)}
        prefetch={false}
        className="journal-post-link"
      >
        <div className="journal-post-copy">
          <h3>{post.title}</h3>
          {description && description !== post.title.trim() && <p>{description}</p>}
          <div className="journal-post-meta">
            {post.date && <time dateTime={post.date}>{post.date.replace(/-/g, '.')}</time>}
            {post.topics.length > 0 && <span>{post.topics.join(' · ')}</span>}
          </div>
        </div>
        <JournalCover
          key={preview}
          src={preview}
          position={post.coverPosition}
          featured={isFeatured}
          Image={components.Image}
        />
      </components.PageLink>
    );
  }

  return (
    <section className="journal-archive" aria-label="글 목록">
      {featured && !isFiltered && (
        <div className="journal-featured">{renderPost(featured, true)}</div>
      )}
      <div className="journal-filters" role="search" aria-label="글 목록 검색">
        <div>
          <label htmlFor={searchId}>글 검색</label>
          <input
            id={searchId}
            className="journal-control"
            type="search"
            value={query}
            placeholder="제목, 설명, 태그"
            onChange={event => setQuery(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor={topicId}>태그</label>
          <Select.Root
            value={topic ? `tag:${topic}` : 'all'}
            onValueChange={value => setTopic(value === 'all' ? '' : value.slice(4))}
          >
            <Select.Trigger id={topicId} className="journal-tag-trigger journal-control">
              <Select.Value>{topic || '전체 태그'}</Select.Value>
              <Select.Icon>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </Select.Icon>
            </Select.Trigger>
            <Select.Portal>
              <Select.Content className="journal-tag-menu" position="popper" sideOffset={5}>
                <Select.Viewport className="journal-tag-options">
                  <JournalTag value="all">전체 태그</JournalTag>
                  {topics.map(tag => (
                    <JournalTag key={tag} value={`tag:${tag}`}>
                      {tag}
                    </JournalTag>
                  ))}
                </Select.Viewport>
              </Select.Content>
            </Select.Portal>
          </Select.Root>
        </div>
      </div>
      <p className="journal-results" role="status">
        {isFiltered ? `${matching.length}개 글` : ''}
      </p>
      {archivePosts.length > 0 && (
        <ul className="journal-posts">
          {archivePosts.map(post => (
            <li key={post.id}>{renderPost(post)}</li>
          ))}
        </ul>
      )}
      {!matching.length && (
        <div className="journal-empty">
          <p>{isFiltered ? '검색 조건에 맞는 글이 없습니다.' : '아직 공개된 글이 없습니다.'}</p>
          {isFiltered && (
            <button
              type="button"
              className="journal-control journal-reset"
              onClick={() => {
                setQuery('');
                setTopic('');
                document.getElementById(searchId)?.focus();
              }}
            >
              검색 조건 지우기
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function JournalTag({ value, children }: { value: string; children: React.ReactNode }) {
  return (
    <Select.Item className="journal-tag-option" value={value}>
      <Select.ItemText>{children}</Select.ItemText>
      <Select.ItemIndicator>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="m3 8 3 3 7-7" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </Select.ItemIndicator>
    </Select.Item>
  );
}

function JournalCover({
  src,
  position,
  featured,
  Image,
}: {
  src?: string;
  position: number;
  featured: boolean;
  Image?: React.ComponentType<any>;
}) {
  const [failed, setFailed] = React.useState(false);
  const style = { objectPosition: `center ${position}%` };
  const onError = () => setFailed(true);

  return (
    <div className="journal-post-preview" aria-hidden="true">
      {src && !failed ? (
        Image ? (
          <Image
            src={src}
            alt=""
            width={480}
            height={270}
            sizes={
              featured
                ? '(min-width: 1280px) 500px, (min-width: 768px) 40vw, 82vw'
                : '(min-width: 37.5rem) clamp(7.5rem,20vw,15rem), clamp(5.25rem,20vw + 1.375rem,7.5rem)'
            }
            priority={featured}
            onError={onError}
            style={style}
          />
        ) : (
          <img
            src={src}
            alt=""
            width={480}
            height={270}
            loading={featured ? 'eager' : 'lazy'}
            decoding="async"
            onError={onError}
            style={style}
          />
        )
      ) : (
        <svg
          className="journal-cover-placeholder"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
        >
          <path
            d="M6 3.75h8l4 4v12.5H6z M14 3.75v4h4 M9 12h6m-6 4h6"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      )}
    </div>
  );
}
