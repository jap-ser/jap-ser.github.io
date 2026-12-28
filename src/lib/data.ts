// 集計データと生成文章の読み込み・整形ヘルパー
import aggRaw from '../../data/aggregated.json';
import { CITIES, type CityKey, type TypeKey } from '../config/site';

export type Stats = {
  count: number; medianPrice?: number | null; medianTsubo?: number | null;
  p25Tsubo?: number | null; p75Tsubo?: number | null; medianArea?: number | null; medianBuildingYear?: number | null;
};
export type TypeSummary = { y1: Stats; y3: Stats; trend: { pct: number; curCount: number; prevCount: number } | null };
export type Summary = { land: TypeSummary; house: TypeSummary; condo: TypeSummary; total3y: number; total1y: number };
export type QuarterRow = { period: string; label: string } & Record<TypeKey, { count: number; medianTsubo: number | null; medianPrice: number | null }>;
export type Town = { name: string; slug: string; hasPage: boolean; summary: Summary; quarterly?: QuarterRow[] };
export type City = { key: CityKey; name: string; code: string; records: number; summary: Summary; quarterly: QuarterRow[]; towns: Record<string, Town>; townCount: number; pageCount: number };
export type Aggregated = { generatedAt: string; latestPeriod: string; latestPeriodLabel: string; windowY1: string; windowY3: string; sample: boolean; totalRecords: number; cities: Record<CityKey, City> };

export const agg = aggRaw as unknown as Aggregated;
export const isSample = !!agg.sample;

export function cityList(): City[] {
  return CITIES.map((c) => agg.cities[c.key]).filter(Boolean);
}
export function cityMeta(key: string) { return CITIES.find((c) => c.key === key)!; }

export function townsWithPage(city: City): Town[] {
  return Object.values(city.towns).filter((t) => t.hasPage).sort((a, b) => b.summary.total3y - a.summary.total3y || a.name.localeCompare(b.name, 'ja'));
}
export function townsWithoutPage(city: City): Town[] {
  return Object.values(city.towns).filter((t) => !t.hasPage).sort((a, b) => b.summary.total3y - a.summary.total3y || a.name.localeCompare(b.name, 'ja'));
}

// 生成文章（data/text/*.json）。無ければ null
const textFiles = import.meta.glob('../../data/text/*.json', { eager: true, import: 'default' }) as Record<string, { paragraphs: string[]; summary: string; generatedAt: string }>;
// 数字が新しくなったのに文章の作り直しが済んでいない町（data/text-stale.json）は、古い数字の文章を出さない
import staleRaw from '../../data/text-stale.json';
const stale = new Set(staleRaw as string[]);
export function textFor(id: string) {
  if (stale.has(id)) return null;
  const hit = Object.entries(textFiles).find(([p]) => p.endsWith(`/${id}.json`));
  return hit ? hit[1] : null;
}

// 実績記録（data/results.json）
import resultsRaw from '../../data/results.json';
// town は町名（丁目・番地は書かない）。省いてもよい
export type ResultItem = { date: string; city: string; town?: string; type: string; kind: '買取' | '仲介'; note: string };
export const results = (resultsRaw as { items: ResultItem[] }).items ?? [];
// 実績で公開するのは「年月・市町・町名・種別・区分」だけ（2026-11-29 康太さん「詳細は絶対オープンにしない」）。
// 金額・面積・丁目などをうっかり書いても公開されないよう、決めた項目以外や note の記入があればビルドを止める。
// （中身はログに出さない。GitHub のビルド記録は誰でも見られるため）
const RESULT_KEYS = ['date', 'city', 'town', 'type', 'kind', 'note'];
(results as unknown as Record<string, unknown>[]).forEach((it, i) => {
  const str = (k: string) => String(it[k] ?? '');
  const problems = [
    ...Object.keys(it).filter((k) => !RESULT_KEYS.includes(k)).map((k) => `決めていない項目「${k}」`),
    str('note') !== '' ? 'note に記入がある' : '',
    /^\d{4}-\d{2}-\d{2}$/.test(str('date')) ? '' : 'date の形が YYYY-MM-DD でない',
    str('kind') === '買取' || str('kind') === '仲介' ? '' : 'kind が 買取・仲介 以外',
    /丁目|番地|[0-9０-９]/.test(str('town')) ? 'town に丁目・番地・数字がある' : '',
    /[0-9０-９]/.test(str('city') + str('type')) || str('city').length > 12 || str('type').length > 16 ? 'city か type に数字・長い文がある' : '',
  ].filter(Boolean);
  if (problems.length) throw new Error(`data/results.json の ${i + 1} 件目: ${problems.join('、')}。実績に書けるのは 年月・市町・町名・種別・区分 だけです（詳細は公開しない決まり。README を参照）`);
});
// 実績の年月の表示（例: 2024-05-01 → 2024年5月）
export const ym = (d: string) => `${Number(d.slice(0, 4))}年${Number(d.slice(5, 7))}月`;

// 表示用フォーマット
export const yen = (man?: number | null) => (man == null ? '—' : man >= 10000 ? `${(man / 10000).toFixed(man % 10000 === 0 ? 0 : 1)}億円` : `${man.toLocaleString('ja-JP')}万円`);
export const tsubo = (v?: number | null) => (v == null ? '—' : `${v.toLocaleString('ja-JP', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}万円/坪`);
export const sqm = (v?: number | null) => (v == null ? '—' : `${v.toLocaleString('ja-JP')}㎡（約${Math.round(v / 3.30579)}坪）`);
export const pct = (v?: number | null) => (v == null ? null : `${v > 0 ? '+' : ''}${v.toFixed(1)}%`);
export const nendo = (y?: number | null) => (y == null ? '—' : `${y}年頃`);

// 町名の「幹」（末尾の 町 を外したもの）。泉野町→泉野、泉野出町→泉野出
function townStem(name: string): string {
  return name.replace(/町$/, '');
}

// 名前の頭2文字が同じ町名同士は地理的にも隣接していることが多い（泉野町/泉野出町、畝田東/畝田中/畝田西、金石北/金石東、額新町/額新保 など）
function isSimilarName(a: Town, b: Town): boolean {
  const sa = townStem(a.name);
  const sb = townStem(b.name);
  if (sa.length < 2 || sb.length < 2) return false;
  return sa.startsWith(sb.slice(0, 2)) || sb.startsWith(sa.slice(0, 2));
}

// 町名ページの「近くの町名」: 名前が似ている（隣接しやすい）町名を先頭に、残りは同じ市町で件数が多い順に、合計 n 件（自分を除く）
export function relatedTowns(city: City, self: Town, n = 8): Town[] {
  const others = townsWithPage(city).filter((t) => t.slug !== self.slug);
  const similar = others.filter((t) => isSimilarName(self, t)).slice(0, 4);
  const rest = others.filter((t) => !similar.includes(t));
  return [...similar, ...rest].slice(0, n);
}
