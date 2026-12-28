// ガイド記事の更新情報（RSS）。Google はサイトマップの代わりに RSS も読めるので、サイトマップが読まれない場合の保険
import { getCollection } from 'astro:content';
import { SITE } from '../config/site';
const x = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export async function GET() {
  const g = (await getCollection('guide')).filter((a) => a.data.reviewed).sort((a, b) => b.data.updated.localeCompare(a.data.updated) || b.data.order - a.data.order);
  const items = g.map((a) => { const u = new URL(`/guide/${a.id}/`, SITE.url).href; return `<item><title>${x(a.data.title)}</title><link>${u}</link><guid isPermaLink="true">${u}</guid><description>${x(a.data.description)}</description><pubDate>${new Date(`${a.data.updated}T09:00:00+09:00`).toUTCString()}</pubDate></item>`; });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${x(SITE.siteName)}</title><link>${SITE.url}/guide/</link><description>金沢・石川の不動産売却ガイド</description><language>ja</language>${items.join('')}</channel></rss>`, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
