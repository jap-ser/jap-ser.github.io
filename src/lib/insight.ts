// 相場ページの「中身」を作るための読み取り口。
//   data/analysis.json … 条件別（前面道路・形・広さ・築年数・間取り）と年別の集計（scripts/analyze.mjs）
//   data/geo.json      … 町の近さ・最寄り駅・公的な地価（scripts/geo-towns.py）
// 数字はすべてこの2つと aggregated.json から入る。ページに数字を手で書かない
import anRaw from '../../data/analysis.json';
import geoRaw from '../../data/geo.json';
import { agg, relatedTowns, townsWithPage, type City, type Town } from './data';
import type { CityKey, TypeKey } from '../config/site';

export type Band = { label: string; n: number; tsubo: number | null; price: number | null; p25: number | null; p75: number | null; ratio?: number; ratioN?: number };
export type Annual = { year: number; n: number; tsubo: number | null; price: number | null };
export type Analysis = { p25: number; p50: number; p75: number; n: number; annual: Annual[]; road: Band[]; shape: Band[]; size: Band[]; zone: Band[]; age: Band[]; plan: Band[] };
export type Official = {
  kind: '公示' | '調査'; year: number; price: number; yoy: number | null; place: string; cls: string; area: number; use: string; road: number;
  desc: string; st: string; stm: number; zone: string; plan: string; bcr: number; far: number; hist: [number, number][]; km?: number;
};
type TownGeo = { station?: { name: string; km: number }; near?: { slug: string; km: number; next: boolean }[]; official?: Official[]; nearOfficial?: Official };
type OfficialSum = { year: number; n: number; resN: number; resMedian: number | null; resYoy: number | null; up: number; flat: number; down: number; top: { place: string; price: number; yoy: number | null }[] };

const an = anRaw as unknown as { made: string; lastYear: number; lastQ: number; partial: boolean; cities: Record<CityKey, Record<TypeKey, Analysis>>; towns: Record<string, Partial<Record<TypeKey, [number, number, number | null][]>>> };
const geo = geoRaw as unknown as { made: string; towns: Record<string, TownGeo>; cities: Record<CityKey, Partial<Record<'公示' | '調査', OfficialSum>>> };

export const TSUBO = 3.30579;
export const analysisOf = (c: CityKey) => an.cities[c];
export const townAnnual = (c: CityKey, slug: string) => an.towns[`${c}_${slug}`] ?? {};
export const geoOf = (c: CityKey, slug: string): TownGeo => geo.towns[`${c}_${slug}`] ?? {};
export const officialSum = (c: CityKey) => geo.cities[c] ?? {};

// 公的な地価（円/㎡）→ 坪あたり万円
export const perTsubo = (yenSqm: number) => Math.round((yenSqm * TSUBO) / 1000) / 10;
export const kindName = (k: Official['kind']) => (k === '公示' ? '地価公示' : '地価調査');
export const kindDate = (o: { kind: Official['kind']; year: number }) => `${o.year}年${o.kind === '公示' ? '1月1日' : '7月1日'}時点`;

// 年の途中までしかデータが無い年は「2026年（1〜3月）」と書く
export const yearLabel = (y: number) => (an.partial && y === an.lastYear ? `${y}年（1〜${an.lastQ * 3}月）` : `${y}年`);
export const isPartialYear = (y: number) => an.partial && y === an.lastYear;

// 種別ごとの代表の数字: 土地・マンション＝坪単価（万円/坪）、戸建＝価格（万円）
export const mainValue = (t: Town, type: TypeKey, w: 'y1' | 'y3' = 'y3') => (type === 'house' ? t.summary.house[w].medianPrice : t.summary[type][w].medianTsubo) ?? null;

export const RANK_MIN = 5; // ランキングや比較に出すのは、直近3年で5件以上の町だけ
export type Ranked = { town: Town; value: number; n: number };
const rankCache = new Map<string, Ranked[]>();
export function ranking(city: City, type: TypeKey): Ranked[] {
  const k = `${city.key}:${type}`;
  if (!rankCache.has(k)) {
    rankCache.set(k, townsWithPage(city)
      .map((town) => ({ town, value: mainValue(town, type) ?? NaN, n: town.summary[type].y3.count }))
      .filter((r) => r.n >= RANK_MIN && Number.isFinite(r.value))
      .sort((a, b) => b.value - a.value || b.n - a.n));
  }
  return rankCache.get(k)!;
}
export function rankPos(city: City, type: TypeKey, town: Town): { pos: number; of: number } | null {
  const r = ranking(city, type);
  const i = r.findIndex((x) => x.town.slug === town.slug);
  return i < 0 ? null : { pos: i + 1, of: r.length };
}

// どの種別も3件未満で、町内にも近く（2km以内）にも公的な地価の地点が無い町。数字がほとんど出せないので noindex にし、サイトマップにも載せない
// （件数が増えれば自動で検索に出るようになる。astro.config.mjs にも同じ条件がある）
export const isThin = (city: CityKey, t: Town) =>
  Math.max(t.summary.land.y3.count, t.summary.house.y3.count, t.summary.condo.y3.count) < 3 && !geoOf(city, t.slug).official?.length && !geoOf(city, t.slug).nearOfficial;

// 近くの町（地図で隣り合う町 → 近い順）。場所が分からない町は、名前が近い町で代わりにする
export function nearTowns(city: City, self: Town, n = 6): { town: Town; km: number | null; next: boolean }[] {
  const near = (geoOf(city.key, self.slug).near ?? [])
    .map((x) => ({ town: Object.values(city.towns).find((t) => t.slug === x.slug)!, km: x.km, next: x.next }))
    .filter((x) => x.town?.hasPage);
  if (near.length) return near.slice(0, n);
  return relatedTowns(city, self, n).map((town) => ({ town, km: null, next: false }));
}

// 市町の種別ページ（/kanazawa/tochi/ など）。件数が十分ある組だけ作る
export const TYPE_SLUG: Record<TypeKey, string> = { land: 'tochi', house: 'kodate', condo: 'mansion' };
export const TYPE_PAGES: { city: CityKey; type: TypeKey }[] = [
  { city: 'kanazawa', type: 'land' }, { city: 'kanazawa', type: 'house' }, { city: 'kanazawa', type: 'condo' },
  { city: 'hakusan', type: 'land' }, { city: 'hakusan', type: 'house' },
  { city: 'nonoichi', type: 'land' }, { city: 'nonoichi', type: 'house' },
  { city: 'komatsu', type: 'land' }, { city: 'komatsu', type: 'house' },
];
export const typePage = (city: CityKey, type: TypeKey) => (TYPE_PAGES.some((p) => p.city === city && p.type === type) ? `/${city}/${TYPE_SLUG[type]}/` : null);

// 差の表し方。1.00=同じ、0.89 → 「約11%低い」
export const diffText = (ratio: number) => {
  const d = Math.round((ratio - 1) * 100);
  return d === 0 ? 'ほぼ同じ' : `約${Math.abs(d)}%${d > 0 ? '高い' : '低い'}`;
};
export const latestLabel = agg.latestPeriodLabel;
