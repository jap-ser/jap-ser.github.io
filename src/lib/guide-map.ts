// ガイド記事の分類・関連づけ・記事に入れる数字の対応表。
// 記事を足したら、GUIDE_GROUPS のどこかに id を1つ足す（足し忘れても「そのほか」に出る）。
// 地元の数字を入れたい記事は GUIDE_DATA にも足す（数字は data/analysis.json から自動。手で書かない）
import type { CityKey } from '../config/site';

export const GUIDE_GROUPS: { key: string; name: string; lead: string; ids: string[] }[] = [
  { key: 'souzoku', name: '相続・空き家・実家', lead: '名義の変更、片付け、空き家の管理から売却まで', ids: ['souzoku', 'souzoku-touki-kigen', 'akiya-koujo-kaisei', 'jikka-jimai', 'akiya', 'enpou', 'shisetsu', 'kyouyuu-meigi', 'souzoku-houki', 'akiya-fuyu'] },
  { key: 'ie', name: '家・マンションを売る', lead: '売り時、流れ、リフォーム、売れないときの見直し', ids: ['kanazawa-ie-uru', 'mansion-baikyaku', 'ie-uridoki', 'ie-urenai', 'baikyaku-mae-reform', 'sumikae', 'rikon', 'chintai-chu', 'jiko-bukken'] },
  { key: 'tochi', name: '土地を売る', lead: '相場の見方、古家付き、境界、道、農地や調整区域', ids: ['kanazawa-tochi-uru', 'furuie', 'kyoukai-sokuryou', 'tochi-bunkatsu', 'saikenchiku-fuka', 'shigaika-chousei', 'nouchi', 'urenai-tochi', 'akitenpo'] },
  { key: 'okane', name: '費用・税金・ローン', lead: '手取りの考え方、確定申告、返済が残っているとき', ids: ['hiyou-zeikin', 'loan-zandaka', 'nini-baikyaku', 'kakutei-shinkoku'] },
  { key: 'satei', name: '査定・会社選び・買取', lead: '査定書の読み方、会社の選び方、買取の流れと価格', ids: ['muryou-satei-mae', 'satei-no-mikata', 'satei-gaku-chigau', 'fudousan-kaisha-erabikata', 'kaitori-nagare', 'kaitori-kakaku'] },
  { key: 'area', name: '市町別の売却ガイド', lead: '白山市・野々市市・かほく市・津幡町', ids: ['hakusan-baikyaku', 'nonoichi-tochi', 'nonoichi-ie-mansion', 'kahoku-tsubata-baikyaku'] },
];
export const groupOf = (id: string) => GUIDE_GROUPS.find((g) => g.ids.includes(id));

// 関連ガイド: 同じ分類の記事を、一覧で自分の後ろにあるものから順に。足りない分は どの記事からも読んでほしい2本で補う
const COMMON = ['muryou-satei-mae', 'hiyou-zeikin'];
export function relatedGuides(id: string, exists: (id: string) => boolean, n = 6): string[] {
  const ids = groupOf(id)?.ids ?? [];
  const i = ids.indexOf(id);
  const ring = i < 0 ? ids : [...ids.slice(i + 1), ...ids.slice(0, i)];
  return [...new Set([...ring.slice(0, n - 2), ...COMMON, ...ring])].filter((x) => x !== id && exists(x)).slice(0, n);
}

export type GuideTable = { city: CityKey; axis: 'road' | 'shape' | 'size' | 'zone' | 'houseAge' | 'houseSize' | 'condoAge' | 'condoPlan' };
export const GUIDE_DATA: Record<string, GuideTable[]> = {
  'kanazawa-tochi-uru': [{ city: 'kanazawa', axis: 'road' }, { city: 'kanazawa', axis: 'size' }],
  'kanazawa-ie-uru': [{ city: 'kanazawa', axis: 'houseAge' }],
  'mansion-baikyaku': [{ city: 'kanazawa', axis: 'condoAge' }, { city: 'kanazawa', axis: 'condoPlan' }],
  'ie-uridoki': [{ city: 'kanazawa', axis: 'houseAge' }],
  'ie-urenai': [{ city: 'kanazawa', axis: 'houseAge' }],
  'baikyaku-mae-reform': [{ city: 'kanazawa', axis: 'houseAge' }],
  furuie: [{ city: 'kanazawa', axis: 'houseAge' }],
  akiya: [{ city: 'kanazawa', axis: 'houseAge' }],
  souzoku: [{ city: 'kanazawa', axis: 'houseAge' }],
  'jikka-jimai': [{ city: 'kanazawa', axis: 'houseAge' }],
  'akiya-koujo-kaisei': [{ city: 'kanazawa', axis: 'houseAge' }],
  'nini-baikyaku': [{ city: 'kanazawa', axis: 'houseAge' }],
  rikon: [{ city: 'kanazawa', axis: 'houseAge' }],
  sumikae: [{ city: 'kanazawa', axis: 'houseAge' }],
  'tochi-bunkatsu': [{ city: 'kanazawa', axis: 'size' }],
  'saikenchiku-fuka': [{ city: 'kanazawa', axis: 'road' }],
  'shigaika-chousei': [{ city: 'kanazawa', axis: 'zone' }],
  'urenai-tochi': [{ city: 'kanazawa', axis: 'shape' }],
  'hakusan-baikyaku': [{ city: 'hakusan', axis: 'road' }, { city: 'hakusan', axis: 'houseAge' }],
  'nonoichi-tochi': [{ city: 'nonoichi', axis: 'road' }, { city: 'nonoichi', axis: 'size' }],
  'nonoichi-ie-mansion': [{ city: 'nonoichi', axis: 'houseAge' }],
  'kahoku-tsubata-baikyaku': [{ city: 'kahoku', axis: 'houseAge' }, { city: 'tsubata', axis: 'houseAge' }],
};
