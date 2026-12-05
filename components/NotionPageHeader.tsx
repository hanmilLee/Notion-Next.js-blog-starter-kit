import * as React from 'react';
import { IoMoonSharp } from '@react-icons/all-files/io5/IoMoonSharp';
import { IoSunnyOutline } from '@react-icons/all-files/io5/IoSunnyOutline';
import { Header, Search, useNotionContext } from 'react-notion-x';
import * as types from 'notion-types';

import { isSearchEnabled, navigationLinks, navigationStyle, rootNotionPageId } from 'lib/config';
import { useDarkMode } from 'lib/use-dark-mode';

export const ToggleThemeButton = () => {
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  const [hasMounted, setHasMounted] = React.useState(false);

  React.useEffect(() => setHasMounted(true), []);

  return (
    <button
      type="button"
      className="journal-theme"
      onClick={toggleDarkMode}
      aria-label="다크 모드"
      aria-pressed={hasMounted && Boolean(isDarkMode)}
    >
      {hasMounted && (isDarkMode ? <IoMoonSharp aria-hidden /> : <IoSunnyOutline aria-hidden />)}
    </button>
  );
};

export const NotionPageHeader: React.FC<{
  block: types.CollectionViewPageBlock | types.PageBlock;
}> = ({ block }) => {
  const { components, mapPageUrl } = useNotionContext();

  if (navigationStyle === 'default') {
    return <Header block={block} />;
  }

  return (
    <header className="notion-header journal-header">
      <div className="notion-nav-header">
        <components.PageLink className="journal-brand" href={mapPageUrl(rootNotionPageId)}>
          HM_dev
        </components.PageLink>

        <nav className="journal-nav" aria-label="주 메뉴">
          {navigationLinks?.map(({ pageId, url, title }) => {
            if (pageId) {
              return (
                <components.PageLink key={pageId} href={mapPageUrl(pageId)}>
                  {title}
                </components.PageLink>
              );
            }

            return url ? (
              <components.Link key={url} href={url}>
                {title}
              </components.Link>
            ) : null;
          })}
          <ToggleThemeButton />
          {isSearchEnabled && <Search block={block} title="검색" />}
        </nav>
      </div>
    </header>
  );
};
