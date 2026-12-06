import * as React from 'react';

import Document, { Html, Head, Main, NextScript } from 'next/document';

// import { defaultTheme } from '~/lib/config';

export default class MyDocument extends Document {
  render() {
    return (
      <Html lang="ko">
        <Head>
          <meta
            name="google-site-verification"
            content="Zd8IhHjBYgO5M3l0oOViRYwa8OXdg2aLSOjUTIwe7yw"
          />
          <meta name="naver-site-verification" content="a50a08504e695cb943751e7ba6409a62103efc5c" />
          <link rel="icon" href="/favicon.ico?v=3" sizes="16x16 32x32 48x48" />
          <link rel="icon" type="image/png" sizes="32x32" href="/favicon.png?v=3" />
          <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=3" />

          <link rel="manifest" href="/manifest.json?v=3" />

          <link href="/fonts/SpoqaHanSansNeo/index.css" rel="stylesheet" />
        </Head>

        <body>
          {/* 로딩 전 다크모드 적용 */}
          {/* <script
            dangerouslySetInnerHTML={{
              __html: `
;(function () {
  const isCurrentUserDarkMode = ${
    defaultTheme === 'light'
      ? 'false'
      : defaultTheme === 'dark'
      ? 'true'
      : `window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches`
  };
  const isDarkMode = localStorage.getItem('preferences') ? JSON.parse(localStorage.getItem('preferences')).isDarkMode : isCurrentUserDarkMode;

  if (isDarkMode) {
    document.body.classList.add('dark-mode');
  }
})();
`,
            }}
          /> */}
          <Main />

          <NextScript />
        </body>
      </Html>
    );
  }
}
