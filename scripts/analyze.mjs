// data/raw/*.json から「条件別の相場」と「年ごとの推移」を計算して data/analysis.json に書く
// （aggregate.mjs の数字は変えない。こちらは 前面道路の幅・土地の形・広さ・用途地域・築年数・間取り で分けた集計）
// 使い方: node scripts/analyze.mjs   （aggregate.mjs のあとに流す。月次処理にも入っている）
//
// ratio は「同じ町の中で比べた差」。1件ごとに その町の坪単価の中央値（直近5年・5件以上の町だけ）で割り、区分ごとに中央値をとる。
// 立地の差（便利な町ほど高い）を除いた、道路や形そのものの影響の目安になる。1.00 = その町の真ん中と同じ
import fs from 'node:fs';
import path from 'node:path';
import { CITIES, ROOT, RAW_DIR, TSUBO, num, median, quantile, townSlug } from './_common.mjs';

const OUT = path.join(ROOT, 'data', 'analysis.json');
const MIN = 5;            // これ未満の区分は数字を出さない（件数だけ残す）
const MIN_TOWN_YEAR = 3;  // 町名ごとの年別の表で、これ未満の年は価格を出さない（個別の取引が分からないように）
const SPECIAL = /調停|競売|関係者間|隣地|瑕疵|その他事情/; // 通常の売買と言いにくい取引は、条件別の集計から外す

const typeOf = (t) => (String(t).includes('マンション') ? 'condo' : String(t).includes('土地と建物') ? 'house' : String(t).includes('宅地') ? 'land' : null);
const recs = [];
for (const f of fs.readdirSync(RAW_DIR).filter((x) => x.endsWith('.json'))) {
  const j = JSON.parse(fs.readFileSync(path.join(RAW_DIR, f), 'utf8'));
  for (const r of j.data ?? []) {
    const type = typeOf(r.Type), price = num(r.TradePrice);
    if (!type || !price) continue;
    const area = /以上/.test(String(r.Area ?? '')) ? null : num(r.Area);
    const built = /戦前/.test(String(r.BuildingYear ?? '')) ? 1945 : num(r.BuildingYear);
    recs.push({
      city: j.city, year: j.year, pidx: j.year * 4 + j.quarter, type, price, area,
      tsubo: area ? (price / area) * TSUBO : null,
      age: built && built > 1800 ? Math.max(0, j.year - built) : null,
      floor: num(r.TotalFloorArea), road: num(r.Breadth), shape: String(r.LandShape ?? ''), zone: String(r.CityPlanning ?? ''),
      plan: String(r.FloorPlan ?? '').normalize('NFKC'), town: String(r.DistrictName ?? '').trim(),
      special: SPECIAL.test(String(r.Remarks ?? '')),
    });
  }
}
const last = Math.max(...recs.map((r) => r.pidx));
const man = (v) => (v == null ? null : Math.round(v / 10000));
const man1 = (v) => (v == null ? null : Math.round(v / 1000) / 10);

const BANDS = {
  land: {
    road: [['4m未満', (r) => r.road != null && r.road < 4], ['4m以上6m未満', (r) => r.road >= 4 && r.road < 6], ['6m以上8m未満', (r) => r.road >= 6 && r.road < 8], ['8m以上12m未満', (r) => r.road >= 8 && r.road < 12], ['12m以上', (r) => r.road >= 12]],
    shape: [['整った四角形', (r) => /長方形|正方形|ほぼ整形/.test(r.shape)], ['台形', (r) => /台形/.test(r.shape)], ['不整形・袋地', (r) => /不整形|袋地/.test(r.shape)]],
    size: [['100㎡未満（約30坪未満）', (r) => r.area && r.area < 100], ['100〜165㎡（約30〜50坪）', (r) => r.area >= 100 && r.area < 165], ['165〜230㎡（約50〜70坪）', (r) => r.area >= 165 && r.area < 230], ['230〜330㎡（約70〜100坪）', (r) => r.area >= 230 && r.area < 330], ['330㎡以上（約100坪以上）', (r) => r.area >= 330]],
    zone: [['低層の住宅地', (r) => /低住専|田園/.test(r.zone)], ['中高層の住宅地', (r) => /中住専/.test(r.zone)], ['住居地域', (r) => /種住居|準住居/.test(r.zone)], ['商業地域', (r) => /商業/.test(r.zone)], ['準工業・工業地域', (r) => /工業/.test(r.zone)], ['市街化調整区域', (r) => /調整/.test(r.zone)]],
  },
  house: {
    age: [['築5年以内', (r) => r.age != null && r.age <= 5], ['築6〜10年', (r) => r.age >= 6 && r.age <= 10], ['築11〜20年', (r) => r.age >= 11 && r.age <= 20], ['築21〜30年', (r) => r.age >= 21 && r.age <= 30], ['築31〜40年', (r) => r.age >= 31 && r.age <= 40], ['築41年以上', (r) => r.age >= 41]],
    size: [['100㎡未満（約30坪未満）', (r) => r.area && r.area < 100], ['100〜165㎡（約30〜50坪）', (r) => r.area >= 100 && r.area < 165], ['165〜230㎡（約50〜70坪）', (r) => r.area >= 165 && r.area < 230], ['230〜330㎡（約70〜100坪）', (r) => r.area >= 230 && r.area < 330], ['330㎡以上（約100坪以上）', (r) => r.area >= 330]],
  },
  condo: {
    age: [['築10年以内', (r) => r.age != null && r.age <= 10], ['築11〜20年', (r) => r.age >= 11 && r.age <= 20], ['築21〜30年', (r) => r.age >= 21 && r.age <= 30], ['築31〜40年', (r) => r.age >= 31 && r.age <= 40], ['築41年以上', (r) => r.age >= 41]],
    plan: [['ワンルーム・1K', (r) => /^(1K|1R)/.test(r.plan)], ['1DK・1LDK', (r) => /^1(DK|LDK)/.test(r.plan)], ['2K〜2LDK', (r) => /^2/.test(r.plan)], ['3DK・3LDK', (r) => /^3/.test(r.plan)], ['4LDK以上', (r) => /^[4-9]/.test(r.plan)]],
  },
};

const cities = {}, towns = {};
for (const c of CITIES) {
  const mine = recs.filter((r) => r.city === c.key);
  const base = new Map(); // 町ごとの土地の坪単価の中央値（直近5年）
  const byTown = new Map();
  for (const r of mine) { if (!byTown.has(r.town)) byTown.set(r.town, []); byTown.get(r.town).push(r); }
  for (const [t, rs] of byTown) {
    const v = rs.filter((r) => r.type === 'land' && r.tsubo && !r.special && r.pidx > last - 20);
    if (v.length >= 5) base.set(t, median(v.map((r) => r.tsubo)));
  }
  const out = {};
  for (const type of ['land', 'house', 'condo']) {
    const all = mine.filter((r) => r.type === type), y3 = all.filter((r) => r.pidx > last - 12);
    const years = [...new Set(all.map((r) => r.year))].sort();
    const o = {
      p25: man(quantile(y3.map((r) => r.price), 0.25)), p50: man(median(y3.map((r) => r.price))), p75: man(quantile(y3.map((r) => r.price), 0.75)), n: y3.length,
      annual: years.map((y) => { const v = all.filter((r) => r.year === y); return { year: y, n: v.length, tsubo: v.length >= MIN ? man1(median(v.map((r) => r.tsubo))) : null, price: v.length >= MIN ? man(median(v.map((r) => r.price))) : null }; }),
    };
    for (const [axis, bands] of Object.entries(BANDS[type])) {
      const pool = y3.filter((r) => !r.special);
      const pool5 = all.filter((r) => !r.special && r.pidx > last - 20 && r.tsubo && base.has(r.town));
      o[axis] = bands.map(([label, f]) => {
        const v = pool.filter(f), ok = v.length >= MIN;
        const rel = type === 'land' ? pool5.filter(f).map((r) => r.tsubo / base.get(r.town)) : [];
        return {
          label, n: v.length,
          tsubo: ok ? man1(median(v.map((r) => r.tsubo))) : null,
          price: ok ? man(median(v.map((r) => r.price))) : null,
          p25: ok ? man(quantile(v.map((r) => r.price), 0.25)) : null, p75: ok ? man(quantile(v.map((r) => r.price), 0.75)) : null,
          ...(rel.length >= 20 ? { ratio: Math.round(median(rel) * 100) / 100, ratioN: rel.length } : {}),
        };
      });
    }
    out[type] = o;
  }
  cities[c.key] = out;
  for (const [t, rs] of byTown) {
    if (rs.filter((r) => r.pidx > last - 12).length < 3) continue;
    const years = [...new Set(recs.map((r) => r.year))].sort();
    const a = {};
    for (const type of ['land', 'house', 'condo']) {
      const v = rs.filter((r) => r.type === type);
      if (!v.length) continue;
      a[type] = years.map((y) => { const w = v.filter((r) => r.year === y); const ok = w.length >= MIN_TOWN_YEAR; return [y, w.length, ok ? (type === 'house' ? man(median(w.map((r) => r.price))) : man1(median(w.map((r) => r.tsubo)))) : null]; });
    }
    towns[`${c.key}_${townSlug(t)}`] = a;
  }
}
const lastYear = Math.floor((last - 1) / 4), lastQ = ((last - 1) % 4) + 1;
fs.writeFileSync(OUT, JSON.stringify({ made: new Date().toISOString().slice(0, 10), lastYear, lastQ, partial: lastQ < 4, cities, towns }), 'utf8');
console.log(`条件別の集計: ${recs.length}件 → data/analysis.json（${Object.keys(towns).length}町名）`);
