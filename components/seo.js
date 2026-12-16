import Head from "next/head";

export const SITE_URL = "https://txt2img.tw";
const OG_IMAGE = `${SITE_URL}/icons/icon-512.png`;

// 每頁共用的搜尋引擎 / 社群分享標籤
// path 為不含 query 的正式網址, 避免 /img2video?image=xxx 被當成重複頁面
export default function Seo({ title, description, path, noindex = false }) {
  const url = `${SITE_URL}${path}`;
  return (
    <Head>
      <title>{title}</title>
      {description && <meta name="description" content={description} />}
      {noindex ? (
        <meta name="robots" content="noindex" />
      ) : (
        <link rel="canonical" href={url} />
      )}
      <meta property="og:type" content="website" />
      <meta property="og:locale" content="zh_TW" />
      <meta property="og:url" content={url} />
      <meta property="og:title" content={title} />
      {description && <meta property="og:description" content={description} />}
      <meta property="og:image" content={OG_IMAGE} />
    </Head>
  );
}
