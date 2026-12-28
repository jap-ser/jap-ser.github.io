// AI検索（ChatGPT・Perplexity・GoogleのAI概要など）向けのサイト案内 /llms.txt。
// 会社情報・ページ一覧は site.ts とガイド記事から自動で作る（手で数字や会社情報を書かない）
import { getCollection } from 'astro:content';
import { SITE, COMPANY, CITIES, DATA_SOURCE } from '../config/site';
import { agg } from '../lib/data';
import { TYPE_PAGES, TYPE_SLUG } from '../lib/insight';
import { KAITORI_PAGES, KAITORI_AREA_TEXT, KAITORI_TARGETS } from '../lib/kaitori';

export async function GET() {
  const guides = (await getCollection('guide'))
    .filter((g) => g.data.reviewed)
    .sort((a, b) => a.data.order - b.data.order);
  const u = (p: string) => new URL(p, SITE.url).href;
  const lines = [
    `# ${SITE.siteName}`,
    '',
    `> ${SITE.description}`,
    '',
    `運営: ${COMPANY.name}（代表 ${COMPANY.rep}）／${COMPANY.address}／TEL ${COMPANY.tel}（${COMPANY.hours}）／宅地建物取引業 ${COMPANY.license}`,
    `事業: ${COMPANY.business}`,
    `相場データ: ${DATA_SOURCE}を当社で町名別に集計（最新データ期：${agg.latestPeriodLabel}）。前面道路の幅・土地の形・広さ・築年数・間取り別の集計も公開。`,
    `買取: ${COMPANY.name}は、${KAITORI_AREA_TEXT}の不動産を自社の資金で直接買い取っています。対象は ${KAITORI_TARGETS.map((t) => t.name).join('、')}。現状のまま、家財が残っていても相談可。ネット掲載・看板・内覧なし。査定無料・秘密厳守。`,
    '当社買取は査定・物件確認のうえで判断します。買取の場合も仲介手数料が発生する取引があります。',
    '',
    '## 不動産の買取',
    ...KAITORI_PAGES.map((p) => `- [${p.name}](${u(p.href)}): ${p.desc}`),
    `- [買取・仲介の実績記録](${u('/results/')})`,
    '',
    '## 市町別の相場',
    ...CITIES.map((c) => `- [${c.name}の不動産相場](${u(`/${c.key}/`)}): ${c.name}の町名別の土地・戸建・マンションの取引価格`),
    '',
    '## 種別ごとの売却相場（条件別・町名別）',
    ...TYPE_PAGES.map((p) => `- [${agg.cities[p.city].name}の${{ land: '土地', house: '戸建', condo: 'マンション' }[p.type]}の売却相場](${u(`/${p.city}/${TYPE_SLUG[p.type]}/`)})`),
    '',
    '## 売却ガイド',
    ...guides.map((g) => `- [${g.data.title}](${u(`/guide/${g.id}/`)}): ${g.data.description}`),
    '',
    '## ご相談',
    `- [仲介と当社買取の違い](${u('/kaitori/')})`,
    `- [よくあるご質問](${u('/faq/')})`,
    `- [ご相談・査定フォーム](${u('/contact/')})`,
    `- [会社概要](${u('/company/')})`,
    `- [公式LINE](${COMPANY.line})`,
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
