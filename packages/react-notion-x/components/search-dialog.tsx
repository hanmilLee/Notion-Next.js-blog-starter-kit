import * as React from 'react';
import * as types from 'notion-types';
import throttle from 'lodash.throttle';
import { getBlockTitle, getBlockParentPage } from 'notion-utils';

import { SearchIcon } from '../icons/search-icon';
import { ClearIcon } from '../icons/clear-icon';
import { LoadingIcon } from '../icons/loading-icon';
import { PageTitle } from './page-title';
import { cs } from '../utils';
import { NotionContextConsumer, NotionContextProvider } from '../context';

// TODO: modal.default.setAppElement('.notion-viewport')

export class SearchDialog extends React.Component<{
  isOpen: boolean;
  rootBlockId: string;
  onClose: () => void;
  searchNotion: (params: types.SearchParams) => Promise<types.SearchResults>;
}> {
  constructor(props) {
    super(props);
    this._inputRef = React.createRef();
  }

  state = {
    isLoading: false,
    query: '',
    searchResult: null,
    searchError: null,
  };

  _inputRef: any;
  _search: any;

  componentDidMount() {
    this._search = throttle(this._searchImpl.bind(this), 1000);
  }

  componentWillUnmount() {
    this._search?.cancel();
  }

  render() {
    const { isOpen, onClose } = this.props;
    const { isLoading, query, searchResult, searchError } = this.state;

    const hasQuery = !!query.trim();

    return (
      <NotionContextConsumer>
        {ctx => {
          const { components, defaultPageIcon, mapPageUrl } = ctx;

          return (
            <components.Modal
              isOpen={isOpen}
              contentLabel="검색"
              className="notion-search"
              overlayClassName="notion-search-overlay"
              onRequestClose={onClose}
              onAfterOpen={this._onAfterOpen}
            >
              <div className="quickFindMenu">
                <div className="searchBar">
                  <div className="inlineIcon">
                    {isLoading ? <LoadingIcon className="loadingIcon" /> : <SearchIcon />}
                  </div>

                  <input
                    className="searchInput"
                    aria-label="검색어"
                    placeholder="검색어"
                    value={query}
                    ref={this._inputRef}
                    onChange={this._onChangeQuery}
                  />

                  {query && (
                    <button
                      type="button"
                      aria-label="검색어 지우기"
                      className="clearButton"
                      onClick={this._onClearQuery}
                    >
                      <ClearIcon className="clearIcon" />
                    </button>
                  )}
                </div>

                {hasQuery && searchResult && (
                  <>
                    {searchResult.results.length ? (
                      // @ts-ignore
                      <NotionContextProvider {...ctx} recordMap={searchResult.recordMap}>
                        <div className="resultsPane">
                          {searchResult.results.map(result => (
                            <components.PageLink
                              key={result.id}
                              className={cs('result', 'notion-page-link')}
                              href={mapPageUrl(result.page.id, searchResult.recordMap)}
                            >
                              <PageTitle block={result.page} defaultIcon={defaultPageIcon} />

                              {result.highlight?.html && (
                                <div
                                  className="notion-search-result-highlight"
                                  dangerouslySetInnerHTML={{
                                    __html: result.highlight.html,
                                  }}
                                />
                              )}
                            </components.PageLink>
                          ))}
                        </div>

                        <footer className="resultsFooter">
                          <div>
                            <span className="resultsCount">{searchResult.total}</span>

                            {searchResult.total === 1 ? ' result' : ' results'}
                          </div>
                        </footer>
                      </NotionContextProvider>
                    ) : (
                      <div className="noResultsPane">
                        <div className="noResults">검색 결과가 없습니다</div>
                        <div className="noResultsDetail">다른 검색어를 입력해 보세요</div>
                      </div>
                    )}
                  </>
                )}

                {hasQuery && !searchResult && searchError && (
                  <div className="noResultsPane">
                    <div className="noResults">검색 요청이 실패했습니다</div>
                  </div>
                )}
              </div>
            </components.Modal>
          );
        }}
      </NotionContextConsumer>
    );
  }

  _onAfterOpen = () => {
    if (this._inputRef.current) {
      this._inputRef.current.focus();
    }
  };

  _onChangeQuery = e => {
    const query = e.target.value;
    if (!query.trim()) {
      this._search?.cancel();
      this.setState({ query, isLoading: false, searchResult: null, searchError: null });
      return;
    }

    this.setState({ query }, () => this._search());
  };

  _onClearQuery = () => {
    this._onChangeQuery({ target: { value: '' } });
  };

  _searchImpl = async () => {
    const { searchNotion, rootBlockId } = this.props;
    const { query } = this.state;

    if (!query.trim()) {
      this.setState({ isLoading: false, searchResult: null, searchError: null });
      return;
    }

    this.setState({ isLoading: true });
    const result = await searchNotion({
      query,
      ancestorId: rootBlockId,
    }).catch(() => ({ error: 'Search request failed' }));

    if (this.state.query !== query) return;

    let searchResult: any = null; // TODO
    let searchError = false;

    if ('error' in result || 'errorId' in result) {
      searchError = true;
    } else {
      searchResult = { ...result };

      const results = searchResult.results
        .map((result: any) => {
          const block = searchResult.recordMap.block[result.id]?.value;
          if (!block) return;

          const title = getBlockTitle(block, searchResult.recordMap);
          if (!title) {
            return;
          }

          result.title = title;
          result.block = block;
          result.recordMap = searchResult.recordMap;
          result.page =
            getBlockParentPage(block, searchResult.recordMap, {
              inclusive: true,
            }) || block;

          if (!result.page.id) {
            return;
          }

          if (result.highlight?.text) {
            result.highlight.html = result.highlight.text
              .replace(/<gzkNfoUU>/gi, '<b>')
              .replace(/<\/gzkNfoUU>/gi, '</b>');
          }

          return result;
        })
        .filter(Boolean);

      // dedupe results by page id
      const searchResultsMap = results.reduce(
        (map, result) => ({
          ...map,
          [result.page.id]: result,
        }),
        {},
      );
      searchResult.results = Object.values(searchResultsMap);
    }

    if (this.state.query === query) {
      this.setState({ isLoading: false, searchResult, searchError });
    }
  };
}
