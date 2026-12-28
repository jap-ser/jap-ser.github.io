# -*- coding: utf-8 -*-
"""地図データ（筆）に場所が無い町（金沢の中心部など）の、おおよその中心を data/geo-centers.json に書く。
   使い方: python -X utf8 scripts/geo-centers.py  → そのあと scripts/geo-towns.py
   材料は手元の公開データ: 学校（国土数値情報 P29・CC BY 4.0）と 医療機関一覧（karte/医療機関マップ）の住所と座標。町ごとの真ん中をとる。
   町どうしの近さを並べるためだけに使う（座標そのものはサイトに出さない）"""
import csv, glob, json, os, re, unicodedata
from collections import defaultdict
from statistics import median
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KARTE = os.path.dirname(ROOT)
OUT = os.path.join(ROOT, 'data', 'geo-centers.json')
agg = json.load(open(os.path.join(ROOT, 'data', 'aggregated.json'), encoding='utf-8'))
geo = json.load(open(os.path.join(ROOT, 'data', 'geo.json'), encoding='utf-8'))['towns']
n = lambda s: re.sub(r'\s', '', unicodedata.normalize('NFKC', str(s or ''))).replace('ヶ', 'ケ')
pts = []
for p in glob.glob(os.path.join(KARTE, '医療機関マップ', '*.csv')):
    rows = list(csv.reader(open(p, encoding='utf-8-sig')))
    if '緯度' not in rows[0]: continue
    a, la, lo = (rows[0].index(x) for x in ('住所', '緯度', '経度'))
    for r in rows[1:]:
        try: pts.append((n(r[a]), float(r[la]), float(r[lo])))
        except (ValueError, IndexError): pass
for f in json.load(open(glob.glob(os.path.join(KARTE, 'geodata', 'P29', '**', '*.geojson'), recursive=True)[0], encoding='utf-8'))['features']:
    lo, la = f['geometry']['coordinates'][:2]; pts.append((n(f['properties']['P29_005']), la, lo))
names = {k: c['name'] for k, c in agg['cities'].items()}
clean = [(re.sub(r'^(石川県)?(河北郡)?', '', a), la, lo) for a, la, lo in pts]
clean = [(re.sub(r'^(金沢市|野々市市|白山市|かほく市|能美市|小松市|羽咋市|津幡町)\1', r'\1', a), la, lo) for a, la, lo in clean]
done, diff, bad = {}, [], []
for k, c in agg['cities'].items():
    towns = sorted((n(t['name']) for t in c['towns'].values()), key=len, reverse=True)
    hit = defaultdict(list)
    for a, la, lo in clean:
        if not a.startswith(names[k]): continue
        rest = a[len(names[k]):]
        t = next((t for t in towns if rest.startswith(t) or rest.startswith(t.lstrip('字')) and t.startswith('字')), None)
        if t: hit[t].append((la, lo))
    for t in c['towns'].values():
        i = f'{k}_{t["slug"]}'; v = hit.get(n(t['name']))
        if not v: 
            if t['hasPage'] and not geo.get(i, {}).get('at'): bad.append(i)
            continue
        p = [round(median(x[0] for x in v), 5), round(median(x[1] for x in v), 5)]
        at = geo.get(i, {}).get('at')
        done[i] = p  # 使うのは筆のデータに中心が無い町だけ（geo-towns.py 側で選ぶ）
        if at: diff.append((round((((at[0]-p[0])*111)**2+((at[1]-p[1])*89)**2)**.5, 2), len(v), i))
json.dump(done, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
diff.sort(); print('材料', len(clean), '補った町', len(done), '補えない町', len(bad), bad)
print('確かめ', len(diff), '町。ずれ(km) 真ん中', diff[len(diff)//2][0], '90%点', diff[int(len(diff)*.9)][0], '大きい順', diff[-8:])
