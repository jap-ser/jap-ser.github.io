// 更新したページを IndexNow（Bing など）に知らせる。無料・登録不要。Google には効かない
//   使い方: node scripts/indexnow.mjs            … 公開中のサイトマップの全ページ
//           node scripts/indexnow.mjs 2026-12-28  … lastmod がこの日以降のページだけ
//   鍵のファイル（public/◯◯.txt）は「このサイトの持ち主が送っている」ことの証明。中身も同じ文字で、秘密ではない
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './_common.mjs';
const SITE = 'https://jap-ser.github.io';
const key = fs.readdirSync(path.join(ROOT, 'public')).map((f) => f.match(/^([0-9a-f]{32})\.txt$/)?.[1]).find(Boolean);
const since = process.argv[2] ?? '';
const xml = await (await fetch(`${SITE}/sitemap-0.xml`)).text();
const urls = [...xml.matchAll(/<url><loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?/g)].filter((m) => !since || (m[2] ?? '') >= since).map((m) => m[1]);
const chk = await fetch(`${SITE}/${key}.txt`);
if (!key || !chk.ok) { console.error('鍵のファイルがまだ公開されていません'); process.exit(1); }
const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: 'jap-ser.github.io', key, keyLocation: `${SITE}/${key}.txt`, urlList: urls }) });
console.log(`IndexNow: ${urls.length}ページ → ${r.status} ${r.status === 200 || r.status === 202 ? '受け付けられました' : await r.text()}`);
