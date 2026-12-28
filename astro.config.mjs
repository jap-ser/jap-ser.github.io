// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readdirSync, readFileSync } from 'node:fs';

// 公開URLは src/config/site.ts の SITE.url と合わせる（独自ドメイン切替時は両方＋public/CNAME）
const site = 'https://jap-ser.github.io';
const read = (/** @type {string} */ p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
let sample = false;
try { sample = !!read('./data/aggregated.json').sample; } catch {}

// サイトマップの lastmod（最終更新日）。2026-12-28 変更: それまで全ページに「最後のコミットの日」を入れていたが、
// 変わっていないページまで毎回更新日が変わると Google は lastmod を信用しなくなるので、本当に中身が変わった日を入れる。
//   相場のページ … データを集計した日か、ページの作りを変えた日（PAGES_CHANGED）の新しい方
//   ガイド記事   … 記事の updated
const PAGES_CHANGED = '2026-12-28'; // 相場ページの作り（テンプレート）を大きく変えたら、ここも直す
let dataDate = PAGES_CHANGED;
try { const d = read('./data/aggregated.json').generatedAt; if (d > dataDate) dataDate = d; } catch {}
/** @type {Record<string, string>} */
const guide = {};
for (const f of readdirSync(new URL('./src/content/guide/', import.meta.url))) {
  const m = readFileSync(new URL(`./src/content/guide/${f}`, import.meta.url), 'utf8').match(/^updated:\s*['"]?(\d{4}-\d{2}-\d{2})/m);
  if (m) guide[f.replace(/\.md$/, '')] = m[1];
}
// 数字がほとんど出せない町（noindex のページ）はサイトマップに載せない。条件は src/lib/insight.ts の isThin と同じ
const thin = new Set();
try {
  const a = read('./data/aggregated.json'), g = read('./data/geo.json').towns;
  for (const c of Object.values(a.cities)) for (const t of Object.values(c.towns)) {
    const s = t.summary, e = g[`${c.key}_${t.slug}`] ?? {};
    if (t.hasPage && Math.max(s.land.y3.count, s.house.y3.count, s.condo.y3.count) < 3 && !e.official?.length && !e.nearOfficial) thin.add(`/${c.key}/${t.slug}/`);
  }
} catch {}
const pathOf = (/** @type {string} */ u) => decodeURI(new URL(u).pathname);

export default defineConfig({
  site,
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/404') && !page.includes('/privacy/') && !thin.has(pathOf(page)),
      serialize: (item) => {
        const p = pathOf(item.url), m = p.match(/^\/guide\/([^/]+)\/$/);
        const day = m ? guide[m[1]] : /^\/(fudosan-kaitori|results|company|contact|kaitori)\//.test(p) ? undefined : dataDate;
        return { ...item, lastmod: day ? new Date(`${day}T09:00:00+09:00`).toISOString() : undefined };
      },
    }),
  ],
  vite: { define: { __SAMPLE__: JSON.stringify(sample) } },
});
