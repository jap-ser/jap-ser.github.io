# -*- coding: utf-8 -*-
"""町名ごとの「場所の情報」を作って data/geo.json に書く（年1回ほど。地価公示3月・地価調査9月の公表後に流す）

  使い方: python -X utf8 scripts/geo-towns.py

入力（karte/geodata。すべて無料の公開データ）
  - parcels_*.jsonl        登記所備付地図データ（法務省）を変換したもの … 町の中心・隣り合う町を調べるためだけに使う
  - L01/L01-26 , L02/L02-26 国土数値情報 地価公示・都道府県地価調査（CC BY 4.0）
  - N02/UTF-8              国土数値情報 鉄道（駅。CC BY 4.0）
学区（A27）と用途地域（A29-2019）は市町村ごとの利用制限があるので使わない。
数字はここで計算したものだけがサイトに出る（手で書かない）。
"""
import glob
import json
import math
import os
import re
import sys
import unicodedata
import zipfile
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from statistics import median

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GEO = os.path.join(os.path.dirname(ROOT), 'geodata')
AGG = os.path.join(ROOT, 'data', 'aggregated.json')
OUT = os.path.join(ROOT, 'data', 'geo.json')
CENTERS = os.path.join(ROOT, 'data', 'geo-centers.json')  # 筆のデータに場所が無い町の中心（scripts/geo-centers.py が国土地理院の住所検索で作る）
CODE = {'kanazawa': '17201', 'komatsu': '17203', 'hakui': '17207', 'kahoku': '17209', 'hakusan': '17210',
        'nomi': '17211', 'nonoichi': '17212', 'tsubata': '17361'}
CITY_NAME = {'kanazawa': '金沢市', 'komatsu': '小松市', 'hakui': '羽咋市', 'kahoku': 'かほく市', 'hakusan': '白山市',
             'nomi': '能美市', 'nonoichi': '野々市市', 'tsubata': '津幡町'}
CLAT, CLON = 0.0004, 0.0005  # 約45mのマス目

# 国土数値情報の鉄道は2023年末時点。その後に開業した駅を足す（出典: IRいしかわ鉄道 2024-03-16 開業）
EXTRA_STATIONS = [('西松任', 36.51769, 136.54891)]

# 市町のおおよその範囲（南・北・西・東）。地図データには座標が大きくずれた筆が混ざっているので、範囲の外は捨てる
BOX = {'17201': (36.35, 36.72, 136.52, 136.88), '17203': (36.18, 36.48, 136.36, 136.66), '17207': (36.82, 37.00, 136.70, 136.95),
       '17210': (36.00, 36.60, 136.44, 136.80), '17211': (36.35, 36.52, 136.42, 136.65), '17212': (36.48, 36.57, 136.56, 136.65),
       '17209': (36.64, 36.82, 136.64, 136.82), '17361': (36.58, 36.78, 136.68, 136.90)}

ZONE = {
    '1低専': '第一種低層住居専用地域', '2低専': '第二種低層住居専用地域', '1中専': '第一種中高層住居専用地域', '2中専': '第二種中高層住居専用地域',
    '1住居': '第一種住居地域', '2住居': '第二種住居地域', '準住居': '準住居地域', '田園住': '田園住居地域', '近商': '近隣商業地域', '商業': '商業地域',
    '準工': '準工業地域', '工業': '工業地域', '工専': '工業専用地域',
}


def norm(s):
    s = str(s or '').strip()
    return re.sub(r'[\s　]', '', s).replace('ヶ', 'ケ').replace('が丘', 'ケ丘').replace('ヵ', 'カ')


def place(addr, town=''):
    """公的地価の所在を「◯◯町3丁目」までの表示にする（番地は出さない）"""
    a = unicodedata.normalize('NFKC', addr)
    m = re.match(r'^(.+?\d+丁目)', a)
    if m:
        return m.group(1)
    if town and a.startswith(town):
        return town
    return re.sub(r'[イ-ンい-ん甲乙丙丁]$', '', re.split(r'\d', a)[0])


def km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 6371.0 * 2 * math.asin(math.sqrt(h))


def scan_city(args):
    """筆のデータを1行ずつ読み、町ごとの中心と、同じマス目・隣のマス目に出てくる町の組を数える"""
    key, path = args
    b = BOX[re.search(r'parcels_(\d+)', path).group(1)]
    pts, every, cells = defaultdict(list), defaultdict(list), defaultdict(set)
    with open(path, encoding='utf-8') as f:
        for line in f:
            try:
                r = json.loads(line)
            except Exception:
                continue
            t = norm(r.get('oaza'))
            la, lo = r.get('lat'), r.get('lon')
            if not t or la is None or lo is None or not (b[0] < la < b[1] and b[2] < lo < b[3]):
                continue
            a = r.get('area_m2') or 0
            every[t].append((la, lo))
            if 60 <= a <= 1200 and '道' not in str(r.get('chiban')) and '水' not in str(r.get('chiban')):
                pts[t].append((la, lo))
            for x, y in r.get('ring') or []:
                cells[(int(y / CLAT), int(x / CLON))].add(t)
    # 宅地らしい広さの筆が5つ以上あればその真ん中、無ければ全部の筆の真ん中を「町の中心」とする
    cen = {}
    for t, v in every.items():
        u = pts[t] if len(pts.get(t, [])) >= 5 else v
        cen[t] = (median(p[0] for p in u), median(p[1] for p in u), len(u))
    adj = defaultdict(int)
    for (i, j), s in cells.items():
        near = set(s)
        for d in ((0, 1), (1, 0), (1, 1), (1, -1)):
            near |= cells.get((i + d[0], j + d[1]), set())
        for x in s:
            for y in near:
                if x < y:
                    adj[(x, y)] += 1
                elif y < x:
                    adj[(y, x)] += 1
    return key, cen, {f'{a}|{b}': n for (a, b), n in adj.items() if n >= 3}


def load_official():
    """地価公示（1月1日時点）と都道府県地価調査（7月1日時点）を同じ形にそろえる"""
    out = []

    def feats(zip_pat):
        z = sorted(glob.glob(os.path.join(GEO, zip_pat)))[-1]
        with zipfile.ZipFile(z) as zf:
            n = [x for x in zf.namelist() if x.endswith('.geojson')][0]
            return json.loads(zf.read(n).decode('utf-8'))['features']

    def clean(v):
        return '' if v in (None, '_', '-') else str(v).strip()

    spec = [
        ('公示', 'L01/L01-26/*.zip', dict(year='L01_007', price='L01_008', yoy='L01_009', code='L01_001', name='L01_024', cls='L01_002', no='L01_003', addr='L01_025',
                                          area='L01_027', use='L01_028', road='L01_042', desc='L01_047', st='L01_048', stm='L01_050', zone='L01_051', plan='L01_053', bcr='L01_057', far='L01_058'), 'L01_', 1921, 62, 105),
        ('調査', 'L02/L02-26/*.zip', dict(year='L02_005', price='L02_006', yoy='L02_007', code='L02_020', name='L02_021', cls='L02_001', no='L02_002', addr='L02_022',
                                          area='L02_024', use='L02_025', road='L02_039', desc='L02_044', st='L02_045', stm='L02_046', zone='L02_047', plan='L02_049', bcr='L02_051', far='L02_052'), 'L02_', 1927, 56, 99),
    ]
    for kind, pat, m, pre, base, a, b in spec:
        for ft in feats(pat):
            p = ft['properties']
            code = str(p[m['code']])
            key = next((k for k, c in CODE.items() if c == code), None)
            if not key:
                continue
            lon, lat = ft['geometry']['coordinates'][:2]
            hist = {n + base: int(p.get(f'{pre}{n:03d}') or 0) for n in range(a, b + 1)}
            year = int(p[m['year']])
            if hist.get(year) != int(p[m['price']]):
                raise SystemExit(f'{kind} の年の読み方が合わない: {p[m["addr"]]} {hist.get(year)} != {p[m["price"]]}')
            addr = re.sub(r'^石川県', '', re.sub(r'[\s　]', '', str(p[m['addr']])))
            addr = re.sub(r'^(河北郡)?' + CITY_NAME[key], '', addr)
            z = clean(p[m['zone']])
            out.append(dict(
                kind=kind, city=key, year=year, price=int(p[m['price']]), yoy=(float(p[m['yoy']]) if hist.get(year - 1) else None),
                addr=addr, place=place(addr), cls=str(p[m['cls']]), area=int(p[m['area']] or 0), use=clean(p[m['use']]), road=float(p[m['road']] or 0), desc=clean(p[m['desc']]),
                st=clean(p[m['st']]), stm=int(p[m['stm']] or 0), zone=ZONE.get(z, z), plan=clean(p[m['plan']]), bcr=int(p[m['bcr']] or 0), far=int(p[m['far']] or 0),
                hist=[[y, hist[y]] for y in range(year - 10, year + 1) if hist.get(y)], lat=lat, lon=lon))
    return out


def main():
    agg = json.load(open(AGG, encoding='utf-8'))
    jobs = [(k, os.path.join(GEO, f'parcels_{c}.jsonl')) for k, c in CODE.items() if os.path.exists(os.path.join(GEO, f'parcels_{c}.jsonl'))]
    with ProcessPoolExecutor(max_workers=3) as ex:
        scanned = {k: (cen, adj) for k, cen, adj in ex.map(scan_city, jobs)}
    official = load_official()
    stations = {}
    for ft in json.load(open(os.path.join(GEO, 'N02', 'UTF-8', 'N02-23_Station.geojson'), encoding='utf-8'))['features']:
        cs = ft['geometry']['coordinates']
        cs = cs[0] if isinstance(cs[0][0], list) else cs
        lon, lat = (sum(c[0] for c in cs) / len(cs), sum(c[1] for c in cs) / len(cs))
        if 36.2 < lat < 37.1 and 136.3 < lon < 137.0:
            stations.setdefault(ft['properties']['N02_005'], []).append((lat, lon))
    st = {n: (sum(p[0] for p in v) / len(v), sum(p[1] for p in v) / len(v)) for n, v in stations.items()}
    for n, la, lo in EXTRA_STATIONS:
        st[n] = (la, lo)

    extra = json.load(open(CENTERS, encoding='utf-8')) if os.path.exists(CENTERS) else {}
    towns, miss = {}, []
    for key, c in agg['cities'].items():
        cen, adj = scanned.get(key, ({}, {}))
        by = {norm(t['name']): t for t in c['towns'].values()}
        for n, t in by.items():
            if n not in cen and f'{key}_{t["slug"]}' in extra:
                cen[n] = (*extra[f'{key}_{t["slug"]}'], 0)
        for n, t in by.items():
            id_ = f'{key}_{t["slug"]}'
            e = {}
            here = cen.get(n)
            off = [o for o in official if o['city'] == key and re.match(re.escape(n) + r'(?=$|[０-９0-9一二三四五六七八九十甲乙丙丁イ-ンい-ん字])', norm(o['addr']))]
            if not here and off:
                here = (median(o['lat'] for o in off), median(o['lon'] for o in off), 0)
            if here:
                e['at'] = [round(here[0], 4), round(here[1], 4)]
                s = min(st.items(), key=lambda kv: km(here, kv[1]))
                e['station'] = {'name': s[0], 'km': round(km(here, s[1]), 1)}
            elif t['hasPage']:
                miss.append(id_)
            if off:
                off.sort(key=lambda o: (o['cls'] != '000', o['kind'] != '公示', -o['price']))
                e['official'] = [{**{k: v for k, v in o.items() if k not in ('lat', 'lon', 'city', 'addr')}, 'place': place(o['addr'], t['name'])} for o in off[:4]]
            nb = []
            for pair, cnt in adj.items():
                a, b = pair.split('|')
                o = b if a == n else a if b == n else None
                if here and o and o in by and o in cen and by[o]['hasPage']:
                    nb.append({'slug': by[o]['slug'], 'km': round(km(here, cen[o]), 1), 'touch': cnt})
            nb.sort(key=lambda x: x['km'])
            if len(nb) < 6 and here:  # 隣の町が足りないときは、近い順に足す
                have = {x['slug'] for x in nb} | {t['slug']}
                rest = sorted(((km(here, cen[o]), by[o]) for o in cen if o in by and by[o]['hasPage'] and by[o]['slug'] not in have), key=lambda x: x[0])
                nb += [{'slug': o['slug'], 'km': round(d, 1), 'touch': 0} for d, o in rest[:6 - len(nb)] if d < 4]
            if nb:
                e['near'] = [{'slug': x['slug'], 'km': x['km'], 'next': x['touch'] > 0} for x in nb[:8]]
            if here and not off:  # 町内に地点が無いとき、いちばん近い住宅地の地点（2kmまで）
                cand = [(km(here, (o['lat'], o['lon'])), o) for o in official if o['city'] == key and o['cls'] == '000']
                if cand:
                    d, o = min(cand, key=lambda x: x[0])
                    if d <= 2:
                        e['nearOfficial'] = {**{k: v for k, v in o.items() if k not in ('lat', 'lon', 'city', 'addr')}, 'km': round(d, 1)}
            if e:
                towns[id_] = e

    # 市町ごとの地価公示・地価調査のまとめ（住宅地。変動率は継続地点の単純平均）
    cities = {}
    for key in CODE:
        cities[key] = {}
        names = sorted((unicodedata.normalize('NFKC', t['name']) for t in agg['cities'][key]['towns'].values()), key=len, reverse=True)
        short = lambda o: o['place'] if '丁目' in o['place'] else next((x for x in names if o['place'].startswith(x)), o['place'])
        for kind in ('公示', '調査'):
            v = [o for o in official if o['city'] == key and o['kind'] == kind]
            res = [o for o in v if o['cls'] == '000']  # 000=住宅地
            yy = [o['yoy'] for o in res if o['yoy'] is not None]
            if v:
                top = sorted(res, key=lambda o: -o['price'])[:5]
                cities[key][kind] = dict(year=v[0]['year'], n=len(v), resN=len(res), resMedian=(median(o['price'] for o in res) if res else None),
                                         resYoy=(round(sum(yy) / len(yy), 1) if yy else None), resYoyN=len(yy), up=sum(y > 0 for y in yy), flat=sum(y == 0 for y in yy), down=sum(y < 0 for y in yy),
                                         top=[dict(place=short(o), price=o['price'], yoy=o['yoy']) for o in top])
    json.dump({'made': __import__('datetime').date.today().isoformat(), 'towns': towns, 'cities': cities}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    pages = [f'{k}_{t["slug"]}' for k, c in agg['cities'].items() for t in c['towns'].values() if t['hasPage']]
    has = lambda f: sum(1 for i in pages if f in towns.get(i, {}))
    print(f'町名ページ {len(pages)} / 中心 {has("at")} / 近くの町 {has("near")} / 町内の公的地価 {has("official")} / 近くの公的地価 {has("nearOfficial")} / 駅 {len(st)}')
    print('場所が分からない町:', len(miss), miss[:40])
    print('公的地価', len(official), {k: v.get('公示', {}).get('resYoy') for k, v in cities.items()})


if __name__ == '__main__':
    sys.exit(main())
