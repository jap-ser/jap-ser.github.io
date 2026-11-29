// 買取の専用ページ（/fudosan-kaitori/ 以下）で共通に使う内容。
// 文面のルール（2026-11-20 康太さん指示・買取LPと同じ）:
//  - 仲介をほのめかさない（「仲介」「両方の価格」「買主探し」「市場価格」を書かない）
//  - 値段だけの問い合わせを誘わない（「まずは価格だけ」「住所だけ」「売ると決めていなくても」「お気軽に」を書かない）
//  - 「高値」「最短◯日」「必ず買い取ります」「仲介手数料0円」を書かない。買取は「査定・物件確認のうえで」
// 会社の事実は site.ts の COMPANY を使い、ここに数字や会社情報を手で書かない
import { SITE, COMPANY } from '../config/site';

export const KAITORI_BASE = '/fudosan-kaitori/';

// 4本のページ。一覧・相互リンク・llms.txt に使う
export const KAITORI_PAGES = [
  {
    href: '/fudosan-kaitori/',
    name: '金沢市の不動産買取',
    short: '買取のご案内（総合）',
    desc: '買い取っている不動産の種類、対応エリア、流れ、会社情報',
  },
  {
    href: '/fudosan-kaitori/souzoku-jikka/',
    name: '相続した実家を、家財が残ったまま買取',
    short: '相続した実家・空き家',
    desc: '片付けを始める前のご相談、相続登記がまだの場合、遠方にお住まいの場合',
  },
  {
    href: '/fudosan-kaitori/hiroi-tochi-apart-souko/',
    name: '100坪を超える土地・一棟アパート・倉庫の買取',
    short: '広い土地・アパート・倉庫',
    desc: '総額の大きい不動産、賃貸中のアパート、店舗・倉庫・社宅、複数物件の一括',
  },
  {
    href: '/fudosan-kaitori/himitsu/',
    name: '近所に知られずに家・土地を売りたい方の買取',
    short: '近所に知られずに売りたい',
    desc: 'ネット掲載・看板・内覧なしで進める方法と、事前に知っておきたいこと',
  },
] as const;

// 買い取っている不動産（買取LP「買取を強化している不動産」と同じ内容）
export const KAITORI_TARGETS = [
  { name: '土地', note: '100坪を超える広い土地、駐車場、使っていない土地' },
  { name: '戸建', note: '大きな家、二世帯住宅、住み替え予定の自宅' },
  { name: '相続した実家・空き家', note: '家財が残ったままの家、長く空いている家' },
  { name: '古家付きの土地', note: '建て替えを前提とした土地。建物の解体は当社が手配' },
  { name: '一棟アパート・収益物件', note: '築年数の古いアパート、賃貸中の物件' },
  { name: '店舗・倉庫・社宅', note: '使っていない倉庫、閉めた店舗、社宅や寮' },
  { name: '複数の物件', note: '相続や事業の整理で、土地・建物が複数ある場合の一括' },
];

// 対応エリア（買取LPの査定フォームの選択肢と同じ）
export const KAITORI_AREAS = ['金沢市', '野々市市', '白山市', 'かほく市', '津幡町', '内灘町', '小松市', '能美市', '加賀市', '羽咋市', '七尾市'];
export const KAITORI_AREA_TEXT = `金沢市を中心に石川県内（${KAITORI_AREAS.slice(1).join('・')}など）`;

// 買取までの流れ（買取LPの6ステップと同じ）
export const KAITORI_FLOW = [
  { t: 'ご相談', d: 'LINE・フォーム・電話でご連絡ください。物件の所在地と、ご希望の時期をお聞きします。' },
  { t: '現地確認・査定', d: '一度の訪問で、建物・土地・荷物の状況を確認します。' },
  { t: '買取価格のご提示', d: '買取の可否と価格をご提示します。片付けや登記の段取りも、ここでご説明します。' },
  { t: 'ご検討', d: 'ご家族と相談する時間をとってください。急かしません。' },
  { t: '売買契約', d: '引渡し日は、ご希望に合わせて決めます。' },
  { t: '決済・引渡し', d: '残代金のお支払いと同時に引渡しです。荷物はそのままで結構です。' },
];

// 末尾に必ず入れる注記
export const KAITORI_NOTE = '買取の可否と価格は、物件ごとの査定となります。すべての物件の買取をお約束するものではありません。';

// 構造化データ（Service）。どのページも「誰が・どこで・何を」を同じ形で伝える
export const serviceLd = (name: string, description: string, path: string) => ({
  '@context': 'https://schema.org',
  '@type': 'Service',
  serviceType: '不動産買取',
  name,
  description,
  url: new URL(path, SITE.url).href,
  provider: {
    '@type': 'RealEstateAgent',
    name: COMPANY.name,
    url: SITE.url,
    telephone: '+81-76-267-8552',
    address: { '@type': 'PostalAddress', addressCountry: 'JP', addressRegion: '石川県', addressLocality: '金沢市', streetAddress: '西都2丁目162番地' },
  },
  areaServed: KAITORI_AREAS.map((a) => ({ '@type': 'City', name: a })),
});
