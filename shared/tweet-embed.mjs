// Official X post frame. dnt=true asks the frame not to track. No widgets.js on our pages.
const TWEET_URL = /^https:\/\/x\.com\/[A-Za-z0-9_]+\/status\/(\d+)$/;

export function tweetStatusId(url) {
  return TWEET_URL.exec(url ?? "")?.[1] ?? null;
}

export function tweetEmbedHtml(tweet, escapeHtml) {
  const id = tweetStatusId(tweet.url);
  const e = escapeHtml;
  const src = `https://platform.twitter.com/embed/Tweet.html?dnt=true&id=${id}`;
  return `<figure class="tweet-embed"><iframe src="${e(src)}" title="${e(tweet.title)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe><figcaption><a href="${e(tweet.url)}" target="_blank" rel="noopener noreferrer">${e(tweet.title)}</a></figcaption></figure>`;
}
