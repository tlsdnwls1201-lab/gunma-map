// 가상 설문 응답 30,000건 생성기
// 대회에서 받을 실제 데이터(방문 지역·만족도·소비액·주유 상황·재방문 의향, 2021~2025년)와
// 같은 항목 구성으로 만든 '샘플'이다. 실제 수치가 아니다.
// 실행: node scripts/make_sample_survey.mjs  →  data/survey_sample.csv

import fs from 'node:fs';
import { AREAS } from '../js/data.js';

const N = 30000;

// 지역별 가정값: w 응답 비중, sat 평균 만족도(5점), stay 숙박 비율, k 소비 수준, near 함께 도는 지역, season 계절 성격
const P = {
  kusatsu: { w: 14, sat: 4.45, stay: 0.72, k: 1.15, near: ['naganohara', 'manza', 'tsumagoi', 'shima'], season: 'onsen' },
  ikaho: { w: 11, sat: 4.2, stay: 0.6, k: 1.05, near: ['haruna', 'takasaki', 'maebashi', 'shima'], season: 'onsen' },
  minakami: { w: 7, sat: 4.2, stay: 0.55, k: 1.0, near: ['kawaba', 'fukiware', 'oze'], season: 'outdoor' },
  takasaki: { w: 7, sat: 3.8, stay: 0.2, k: 0.8, near: ['maebashi', 'tomioka', 'haruna', 'ikaho'], season: 'city' },
  tomioka: { w: 6, sat: 3.9, stay: 0.08, k: 0.7, near: ['myogi', 'takasaki', 'usui'], season: 'city' },
  haruna: { w: 5, sat: 4.1, stay: 0.15, k: 0.75, near: ['ikaho', 'takasaki'], season: 'outdoor' },
  kawaba: { w: 5, sat: 4.3, stay: 0.18, k: 0.8, near: ['fukiware', 'minakami', 'akagi'], season: 'outdoor' },
  akagi: { w: 4.5, sat: 4.0, stay: 0.12, k: 0.7, near: ['maebashi', 'kawaba', 'kiryu'], season: 'outdoor' },
  shima: { w: 4, sat: 4.4, stay: 0.7, k: 1.1, near: ['kusatsu', 'ikaho', 'naganohara'], season: 'onsen' },
  maebashi: { w: 4, sat: 3.7, stay: 0.15, k: 0.75, near: ['takasaki', 'akagi', 'ikaho'], season: 'city' },
  fukiware: { w: 4, sat: 4.1, stay: 0.2, k: 0.75, near: ['kawaba', 'oze', 'minakami'], season: 'outdoor' },
  oze: { w: 3.5, sat: 4.5, stay: 0.45, k: 0.95, near: ['fukiware', 'kawaba'], season: 'summer' },
  tsumagoi: { w: 3, sat: 4.0, stay: 0.35, k: 0.9, near: ['kusatsu', 'manza', 'naganohara'], season: 'summer' },
  naganohara: { w: 3, sat: 3.9, stay: 0.2, k: 0.75, near: ['kusatsu', 'shima', 'tsumagoi'], season: 'outdoor' },
  kiryu: { w: 3, sat: 3.8, stay: 0.1, k: 0.7, near: ['akagi', 'tatebayashi', 'maebashi'], season: 'city' },
  tatebayashi: { w: 3, sat: 3.9, stay: 0.06, k: 0.65, near: ['kiryu'], season: 'spring' },
  usui: { w: 3, sat: 4.0, stay: 0.12, k: 0.7, near: ['tomioka', 'myogi'], season: 'outdoor' },
  manza: { w: 2.5, sat: 4.3, stay: 0.75, k: 1.1, near: ['kusatsu', 'tsumagoi'], season: 'onsen' },
  myogi: { w: 2.5, sat: 3.9, stay: 0.08, k: 0.65, near: ['tomioka', 'usui'], season: 'outdoor' },
};

// 월별 가중치 (1~12월)
const SEASON = {
  onsen: [9, 9, 8, 7, 9, 6, 8, 11, 8, 11, 10, 9],
  outdoor: [3, 3, 5, 8, 12, 7, 10, 14, 9, 14, 10, 4],
  summer: [1, 1, 2, 4, 9, 13, 18, 22, 13, 12, 4, 1],
  spring: [3, 3, 7, 24, 22, 6, 5, 6, 6, 7, 7, 4],
  city: [7, 6, 8, 9, 10, 7, 8, 10, 8, 10, 9, 8],
};
const YEARS = [2021, 2022, 2023, 2024, 2025];
const YEAR_W = [13, 17, 21, 24, 25]; // 2021년은 코로나 영향으로 적게
const HOME = ['群馬県内', '東京都', '埼玉県', '神奈川県', '千葉県', '栃木県', '茨城県', 'その他国内', '海外'];
const HOME_W = [22, 20, 18, 9, 7, 6, 4, 11, 3];
const AGE = ['10代', '20代', '30代', '40代', '50代', '60代', '70代以上'];
const AGE_W = [3, 14, 17, 20, 20, 16, 10];
const PARTY = ['ひとり', '夫婦・カップル', '家族', '友人', '団体'];
const PARTY_W = [10, 34, 33, 18, 5];

// 시드 고정 난수 (실행할 때마다 같은 파일이 나온다)
let seed = 20261202;
const rnd = () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
const pick = (items, weights) => {
  let r = rnd() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) if ((r -= weights[i]) < 0) return items[i];
  return items[items.length - 1];
};
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const ids = AREAS.map((a) => a.id);
const areaW = ids.map((id) => P[id].w);
const rows = ['id,year,month,area,home,age,party,stay,spend,satisfaction,revisit,also'];

for (let i = 1; i <= N; i++) {
  const area = pick(ids, areaW), p = P[area];
  const year = pick(YEARS, YEAR_W);
  const month = pick([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], SEASON[p.season]);
  const homeW = HOME_W.slice();
  if (year <= 2022) homeW[8] = 0.3; // 입국 제한 시기에는 해외 응답이 거의 없다
  const home = pick(HOME, homeW);
  const stay = rnd() < p.stay * (home === '群馬県内' ? 0.45 : 1.1) ? 1 : 0;
  const median = (stay ? 27000 : 6200) * p.k * (1 + (year - 2021) * 0.03);
  const spend = Math.max(500, Math.round((median * Math.exp(gauss() * (stay ? 0.45 : 0.6))) / 100) * 100);
  const sat = clamp(Math.round(p.sat + (stay ? 0.1 : 0) + gauss() * 0.8), 1, 5);
  const revisit = clamp(Math.round(sat - 0.15 + gauss() * 0.7), 1, 5);
  const also = p.near.filter(() => rnd() < (stay ? 0.3 : 0.18)).slice(0, 3);
  rows.push([i, year, month, area, home, pick(AGE, AGE_W), pick(PARTY, PARTY_W), stay, spend, sat, revisit, also.join('|')].join(','));
}

const out = new URL('../data/survey_sample.csv', import.meta.url);
fs.mkdirSync(new URL('../data/', import.meta.url), { recursive: true });
fs.writeFileSync(out, rows.join('\n') + '\n');
console.log(`${N}건 → data/survey_sample.csv`);
