// 国交省「不動産情報ライブラリ」のAPIキーを karte/.env に入れて、相場データの更新まで進める（mlit-key.bat から起動）
//   キーは画面に出さない・ログにも残さない。正しいキーか1回だけ問い合わせて確かめてから保存する
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { ROOT } from './_common.mjs';

const ENV = path.join(ROOT, '..', '.env');
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
console.log('\n国土交通省 不動産情報ライブラリの APIキーを登録します。');
console.log('9月15日に届いた「API利用申請に関する審査結果のお知らせ」のメールから、キー（英数字の長い文字）をコピーしてください。\n');
const key = (await rl.question('ここに貼り付けて Enter（右クリックで貼り付けられます）: ')).trim().replace(/^["']|["']$/g, '');
if (!/^[0-9A-Za-z_-]{16,128}$/.test(key)) { console.log('\nキーの形ではないようです。英数字だけをコピーして、もう一度やり直してください。'); rl.close(); process.exit(1); }
console.log('\nキーを確かめています…');
const res = await fetch('https://www.reinfolib.mlit.go.jp/ex-api/external/XIT001?year=2026&quarter=1&city=17201', { headers: { 'Ocp-Apim-Subscription-Key': key } }).catch((e) => ({ ok: false, status: e.message }));
if (!res.ok) { console.log(`\n使えませんでした（${res.status}）。キーが違うか、国交省側が混み合っています。時間をおいてもう一度お試しください。`); rl.close(); process.exit(1); }
const old = fs.existsSync(ENV) ? fs.readFileSync(ENV, 'utf8') : '';
const nl = old.includes('\r\n') ? '\r\n' : '\n';
const body = /^MLIT_API_KEY=.*$/m.test(old) ? old.replace(/^MLIT_API_KEY=.*$/m, `MLIT_API_KEY=${key}`) : `${old.replace(/\s*$/, '')}${nl}MLIT_API_KEY=${key}${nl}`;
fs.writeFileSync(`${ENV}.tmp`, body, 'utf8'); fs.renameSync(`${ENV}.tmp`, ENV);
console.log('登録しました。キーは正しく使えます。\n');
const go = (await rl.question('続けて最新の相場データを取り込み、サイトに反映しますか？（はい = Enter / やめる = n）: ')).trim().toLowerCase();
rl.close();
if (go === 'n') process.exit(0);
console.log('\n取り込みを始めます。10〜30分かかります。この窓は閉じないでください。\n');
const r = spawnSync('node', ['scripts/monthly.mjs'], { cwd: ROOT, stdio: 'inherit' });
if (r.status === 0) {
  spawnSync('cmd', ['/c', 'setup-monthly-task.bat'], { cwd: ROOT, stdio: 'ignore', input: '\n' });
  console.log('\n終わりました。これからは毎月2日の朝4時に、自動で更新します。');
} else console.log('\n途中で止まりました。Claude に「相場データの更新が止まった」と伝えてください。');
