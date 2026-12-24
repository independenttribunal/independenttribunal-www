// Official Instagram post frame. No embed.js on our pages.
const INSTAGRAM_URL = /^https:\/\/www\.instagram\.com\/p\/([A-Za-z0-9_-]+)\/$/;

export function instagramPostId(url) {
  return INSTAGRAM_URL.exec(url ?? "")?.[1] ?? null;
}

export function instagramEmbedHtml(post, escapeHtml) {
  const e = escapeHtml;
  const src = `https://www.instagram.com/p/${instagramPostId(post.url)}/embed/`;
  return `<figure class="tweet-embed instagram-embed"><iframe src="${e(src)}" title="${e(post.title)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe><figcaption><a href="${e(post.url)}" target="_blank" rel="noopener noreferrer">${e(post.title)}</a></figcaption></figure>`;
}
