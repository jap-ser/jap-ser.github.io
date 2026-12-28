# 町名別相場サイト（baikyaku.jap-ser.com 予定）

金沢・石川8市町の町名別不動産相場を国交省データから毎月自動更新し、仲介と自社買取の両方を提示して仕入れ案件を集めるサイト。
設計の背景・ルールは [HANDOVER.md](HANDOVER.md)。**表現ルール（5章）は必ず守る。**

## 買取の専用ページ（/fudosan-kaitori/ 以下の4本）の決まり（2026-11-29 公開）

- 4本: /fudosan-kaitori/（総合）・souzoku-jikka/（相続した実家を家財が残ったまま）・hiroi-tochi-apart-souko/（100坪超の土地・一棟アパート・倉庫）・himitsu/（近所に知られずに）。共通の文面は src/lib/kaitori.ts、フォームは LeadForm の kaitori 表示、Base.astro の kaitori 切替（離脱時の案内を出さない・「仲介と買取」のメニューを出さない・固定ボタンはページ内のフォームへ）
- **この4本には次の言葉を書かない**（2026-11-20 康太さんの方針。買取LPと同じ）: 仲介・両方の価格・買主探し・市場価格／まずは・価格だけ・住所だけ・売ると決めていなくても・お気軽に・相談だけ／高値・高額・最短◯日・必ず・0円・No.1。買取は「査定・物件確認のうえで」。title・description・よくあるご質問・構造化データも同じ
- 文面（見出し・本文・よくあるご質問・フォームの言葉）は、康太さんが2026-11-29に確認して「公開して」と言ったもの。**日次・週次の自動修正では、この4本の文面を変えない**（変えたいときは提案にとどめ、文面を見せてから）。メニューやフッターなど全ページ共通の部品に言葉を足すときも、この4本に出ないか確かめる
- 確認の道具: ビルドのあとに `python -I "../chatgpt-ads/ChatGPT対策_下書き/確認用の道具/ngscan.py" dist`（0件ならOK）
- 実績（data/results.json）に載せるのは「年月・市町・町名・種別・買取か仲介か」だけ。**金額・丁目・番地・面積・築年・売主の事情・買い取ったあとの予定などの詳細は、絶対に公開しない**（2026-11-29 康太さん）。note は空のまま。決めた項目以外を書くとビルドが止まる（src/lib/data.ts）。足すのは康太さんから聞いた案件だけ（架空の実績は入れない）。ガイド記事・よくあるご質問・SNSやGoogleの投稿・llms.txt・構造化データでも、個別の買取の金額や詳細には触れない

## 2026-12-28 の作り直し（康太さん「これを柱にしていけるくらいに頑張ってほしい・再度考えて実行して」）

分かったこと: 通常の検索（店舗枠を除く）では主要ワードがすべて30位圏外／Googleが見に来るのは1日5回弱／外からのリンクが0本／9月14日のデータのまま「毎月更新」と書いていた。町名の「土地相場」は全国型サイトだけで1ページ目が埋まるので、同じ「坪単価だけ」のページでは勝てない。

- **ページの種類**: トップ＝「金沢市の不動産売却・査定」／市町ページ＝「◯◯市の不動産売却・査定と相場」／**種別ページ（新設）** `/kanazawa/tochi/` `/kodate/` `/mansion/` と 白山・野々市・小松の `/tochi/` `/kodate/`（作る組は `src/lib/insight.ts` の TYPE_PAGES）／町名ページ／ガイド
- **独自の数字**: `scripts/analyze.mjs` → `data/analysis.json`（前の道の幅・形・広さ・用途地域・築年数・間取り別と、年別。「同じ町の中で比べた差」は場所の違いを除いた値）
- **場所の情報**: `scripts/geo-towns.py` → `data/geo.json`（隣の町・最寄り駅・地価公示と地価調査）。年1回、地価公示（3月）と地価調査（9月）が出たら `karte/geodata/L01・L02` を入れ替えて流す。学区（A27）と用途地域（A29-2019）は市町村ごとの利用制限があるので使わない。2026年の住宅地の平均変動率が石川県の公表値と8市町すべて一致することを確認済み
- **ガイド**: 分類と関連リンクは `src/lib/guide-map.ts`。**記事を足したら GUIDE_GROUPS に id を1つ足す**。地元の数字を入れたい記事は GUIDE_DATA にも足す
- **サイトマップ**: lastmod は本当に中身が変わった日だけ（`astro.config.mjs` の PAGES_CHANGED）。数字がほとんど出せない町（isThin）は noindex にして載せない。保険に `/rss.xml` もある
- **IndexNow**: `node scripts/indexnow.mjs`（Bing などへ更新を知らせる。ChatGPT の検索にも関わる。Google には効かない）
- **外からのリンク**: 2026-12-28 康太さんの指示で、アットホームの会社ページ・買取プロフィールと、スーモ売買の店舗情報のリンクを相場サイトに変えた（それまでは乗っ取られた旧サイト kanazawa-fudosan.com などを向いていた）。旧サイトからの転送はしない
- **「毎月更新」とは書かない**（データの更新が自動で回り始めるまで）
- 町名ごとの年別の表では、3件未満の年の価格を出さない。題名・質問に数字を出すのも3件以上のときだけ

## 決定事項（2026-09-14 康太さん回答）

| 項目 | 決定 |
|---|---|
| 公開先 | GitHub Pages（GitHub組織 **jap-ser** → https://jap-ser.github.io。`japanservice` は取得済みで使えなかった） |
| 独自ドメイン | **baikyaku.jap-ser.com**（DNS管理者が不明のため、まずは github.io で公開し、後からCNAME追加） |
| フォーム | Formspree 無料枠（月50件）。通知先: kota0206h7@gmail.com と jap-ser@outlook.jp |
| 文章生成 | **Claude Code サブスク枠**（このPCで月次実行。Anthropic API は使わない＝追加費用ゼロ） |
| 相場データ | 国交省 不動産情報ライブラリ API（申請中→キーが届いたら `.env` に `MLIT_API_KEY=`） |

## 仕組み

```
[このPC / 毎月2日 04:00]  run-monthly.bat → scripts/monthly.mjs
   fetch.mjs      国交省API → data/raw/*.json（ローカルのみ・gitignore）
   aggregate.mjs  町名×種別で集計 → data/aggregated.json
   generate-text.mjs  Claude Code で解説文 → data/text/*.json（数字が変わった町だけ再生成）
   git commit & push
[GitHub Actions]  .github/workflows/deploy.yml → astro build → GitHub Pages 公開
```

- AIには数字を書かせない。生成文は `generate-text.mjs` がデータ外の数字を含んでいないか検査し、NGなら捨てる
- `data/aggregated.json` に `sample:true` が付いている間は、サイトに赤い帯が出て、GitHub Actions は公開を拒否する

## よく使うコマンド（フォルダ: karte\baikyaku-site）

| やること | コマンド / 操作 |
|---|---|
| ローカルで見る | `preview.bat` をダブルクリック → http://localhost:4321 |
| サンプルデータで見る（開発用） | `npm run data:sample` |
| サンプルを消す | `npm run data:clear-sample` |
| 実データ取得（APIキー必要） | `npm run data:fetch` → `npm run data:aggregate` |
| CSVから取り込み（APIキー待ちのつなぎ） | `node scripts/import-csv.mjs <CSVファイル>` → `npm run data:aggregate` |
| 解説文を生成 | `npm run data:text`（`-- --city kanazawa --limit 20` で絞れる） |
| 月次処理を手動で回す | `run-monthly.bat` |
| 月次タスクを登録 | `setup-monthly-task.bat`（1回だけ） |
| 実績を追加 | `data/results.json` の items に追記して push |

## SNS自動投稿（Facebook・Instagram）

- `scripts/social/make-cards.mjs`：aggregated.json から 1080×1080 の相場カード画像（JPEG）と投稿文を生成。数字はデータからのみ。出力 `public/social/cards/`、投稿文 `data/social/captions.json`
- `scripts/social/post.mjs`：未投稿の町名を1件選ぶ → カード生成 → push（GitHub Pages で画像を公開）→ Facebookページに写真投稿 → Instagram に投稿 → `data/social/log.json` に記録。`--dry-run` で投稿せずに確認
- `run-social.bat`：1回分の投稿。`setup-social-task.bat`：月・水・金 11:30 に自動実行を登録
- 必要な設定（karte\.env）：`FB_PAGE_ID`（ページID 61572478978322 = 「金沢市の不動産会社 ジャパンサービス」）、`FB_PAGE_TOKEN`（ページの長期アクセストークン）、`IG_USER_ID`（InstagramビジネスアカウントのID。無ければFacebookのみ）
- トークンの取り方：Meta for Developers に登録 → アプリ作成（ビジネス）→ Facebookログイン／Instagram Graph API を追加 → グラフAPIエクスプローラで pages_manage_posts, pages_read_engagement, instagram_basic, instagram_content_publish を付けてユーザートークン → 長期化 → /me/accounts でページトークン取得
- 同じ期（latestPeriod）では同じ町名を2回投稿しない。データが更新されると再投稿対象になる

## 設定を変える場所

- 会社情報・LINE・フォームID・GA4：`src/config/site.ts`
- 公開URL：`src/config/site.ts` の `SITE.url`、`astro.config.mjs` の `site`、`public/robots.txt`。独自ドメイン化するときは `public/CNAME` に `baikyaku.jap-ser.com` を1行書く
- 町名ページを作る最低件数（既定3件/3年）：`scripts/aggregate.mjs` の `MIN_TOWN_3Y`
- ガイド記事：`src/content/guide/*.md`。本人が目視したら frontmatter の `reviewed: true` にする（それまで noindex）

## データの現状（2026-09-14）

- 国交省サイトのCSV（石川県・2021Q1〜2026Q1、取引価格＋成約価格・全種別）を `data/csv/` に取得し取り込み済み（13,171件、町名ページ567件、最新期 2026年第1四半期）
- APIキーが届いたら `npm run data:fetch` に切り替える（CSV取り込みはつなぎ）
- 解説文（data/text）は全575件生成済み（Claude Code、数値検査済み）。Claude Code CLI のログインが切れたら karte\claude-login.bat で再ログイン
- git 初期化済み。remote は https://github.com/jap-ser/jap-ser.github.io

## 公開状況（2026-09-14 夜）

- **公開中: https://jap-ser.github.io**（GitHub組織 jap-ser / リポジトリ jap-ser.github.io、Pagesのソースは GitHub Actions）
- 国交省 不動産情報ライブラリ API 利用申請を送信済み（法人・担当 中橋康太・通知先 jap-ser@outlook.jp・5営業日目安）。承認メールが届いたら `karte\.env` に `MLIT_API_KEY=...` を追記 → `setup-monthly-task.bat` で月次タスク登録
- 公式LINEは kzL45s6 に統一
- 問い合わせフォームは買取LPと同じ Google Apps Script（`src/config/site.ts` の `FORM.endpoint`）に送信。受信はスプレッドシート「買取LP 査定依頼」＋メール通知（kota0206h7@gmail.com / jap-ser@outlook.jp）。「ページ」列のURLで相場サイト発かLP発かが分かる。メール件名は Apps Script 側の固定文言（【買取LP】）
- 写真は買取LPに埋め込まれていたもの（AI生成のイメージ写真）を `public/img/` に再利用。各所に「写真はイメージです」を表示
- 当社買取でも仲介手数料はかかる（康太さん指示 2026-09-14）。「仲介手数料なし」とは書かない

## 康太さんにやってもらうこと（進捗）

- [x] Claude Code 再ログイン（2026-09-14 完了）
- [ ] 国交省 API キーの登録: **承認メールは 2026-09-15 に jap-ser@outlook.jp へ届いている**（12/28に気づいた）。`mlit-key.bat` をダブルクリックして貼り付けると、確かめ→保存→データ更新→毎月の自動更新の登録まで進む
- [x] GitHub 組織 `jap-ser` とリポジトリ `jap-ser.github.io`（公開済み）
- [ ] Googleフォームの作成と埋め込み（Formspree は使わない）
- [x] Search Console 登録・所有権確認（HTMLファイル `public/google26c05ca144b0be6a.html`。消さない）、sitemap-index.xml 送信済み（2026-09-14）
- [x] Googleビジネスプロフィール「金沢市不動産売却相談ナビ」のウェブサイトを https://jap-ser.github.io/ に変更（審査待ち）。同プロフィールの郵便番号 920-0811 は 920-8202 が正しい（未修正）
- [ ] jap-ser.com のDNS（WADAX: wadax-sv.jp）に CNAME `baikyaku` → `jap-ser.github.io` を追加 → `public/CNAME` と `SITE.url`・`astro.config.mjs`・robots.txt を切替
- [x] GA4「ジャパンサービス 相場サイト」（プロパティID 554127940、測定ID G-29D3DP7W77、アカウント js）を作成し `src/config/site.ts` に設定（2026-09-15）
- [x] 日次分析タスク `baikyaku-daily-analysis`（毎日18:00、レポートは `karte\baikyaku-reports\`）
- [ ] 実績記録の初期データ（あれば）
