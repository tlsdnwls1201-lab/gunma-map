// 일정 자동 생성 (규칙 기반)
// 1) 시간 블록마다 조건에 맞는 장소를 점수로 골라 채운다  → generatePlan
// 2) 경로 서버(OSRM)에서 실제 길과 거리를 받아 온다        → routePlan
// 3) 실제 거리로 시각을 다시 계산한다                       → retime
// 이동 시간·요금은 거리 기반 추정치다.

import { PLACES } from './data.js';

export const BLOCK_TYPES = {
  sight: { label: '관광', cats: ['sight'] },
  meal: { label: '식사', cats: ['food'] },
  rest: { label: '휴식·카페', cats: ['rest'] },
  onsen: { label: '온천', cats: ['onsen'] },
  hotel: { label: '숙소 체크인', cats: ['hotel'] },
};

export const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
export const fmt = (m) => {
  m = Math.round(m);
  return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
};

const WALK_MAX_KM = 1.2; // 이 거리까지는 걷는다
const WALK_KMH = 4.0;    // 언덕이 많은 온천가 기준 보행 속도
const DETOUR = 1.35;     // 직선거리 → 도로 거리 환산 계수

export function distKm(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// 이동 구간 하나의 소요 시간과 요금. secs(경로 서버 소요 시간)가 있으면 그것을 쓴다.
export function makeLeg(mode, km, o, secs) {
  if (mode === 'walk') {
    return { mode, km, cost: 0, min: Math.max(1, Math.ceil(secs != null ? secs / 60 : (km / WALK_KMH) * 60)) };
  }
  if (mode === 'bus') { // 草津 町内巡回バス: 1회 100엔, 배차 대기 8분 가정
    return { mode, km, cost: 100 * o.party, min: 8 + Math.ceil(secs != null ? (secs / 60) * 1.3 : (km / 20) * 60) };
  }
  const cars = Math.ceil(o.party / 4); // 택시: 기본 600엔 + 1km 초과분 km당 400엔 가정
  const fare = Math.round((600 + Math.max(0, km - 1) * 400) / 10) * 10;
  return { mode: 'taxi', km, cost: fare * cars, min: 3 + Math.ceil(secs != null ? (secs / 60) * 1.15 : (km / 25) * 60) };
}

function estimateLeg(a, b, o) {
  const km = distKm(a, b) * DETOUR;
  return makeLeg(km <= WALK_MAX_KM ? 'walk' : o.ride, km, o);
}

// t 시각에 이용할 수 있는 영업 구간. 곧 문을 여는 곳은 wait분까지 기다린다.
function windowFor(p, t, wait) {
  for (const w of p.hours) if (t < w[1] && t >= w[0] - wait) return w;
  return null;
}

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// o: { arrive, blocks:[{type,start,end}], party, budget(1~3), interests:Set, ride:'bus'|'taxi', seed }
export function generatePlan(o) {
  const rnd = mulberry32(o.seed || 1);
  const jitter = (o.seed || 1) > 1 ? 1.0 : 0; // '다른 추천'은 점수에 무작위성을 섞어 다른 안을 만든다
  const hub = PLACES.find((p) => p.cat === 'hub');
  const used = new Set();
  const items = [{ kind: 'start', place: hub, arr: o.arrive, dep: o.arrive }];
  const warnings = [];
  let cur = hub, t = o.arrive, hotel = null;

  const best = (b) => {
    const isHotel = b.type === 'hotel';
    let top = null;
    for (const p of PLACES) {
      if (!BLOCK_TYPES[b.type].cats.includes(p.cat) || used.has(p.id)) continue;
      const leg = estimateLeg(cur, p, o);
      const arr0 = Math.max(t + leg.min, b.start);
      const w = windowFor(p, arr0, isHotel ? 120 : 20);
      if (!w) continue;
      const arr = Math.max(arr0, w[0]);
      const minStay = isHotel ? 20 : Math.max(15, Math.round(p.stay * 0.6));
      const limit = isHotel ? arr + 20 : Math.min(b.end, w[1]);
      if (arr + minStay > limit + 5) continue;
      // 관광은 권장 시간만큼, 식사·온천·휴식은 블록이 허락하면 조금 더 머문다
      const want = isHotel ? 20 : b.type === 'sight' ? p.stay : Math.max(p.stay, Math.min(limit - arr, Math.round(p.stay * 1.5)));
      const dep = Math.max(arr + minStay, Math.min(arr + want, limit));

      let s = p.rating;
      for (const tag of p.tags) if (o.interests.has(tag)) s += 0.5;
      if (p.price) s -= Math.abs(p.price - o.budget) * 0.5;
      s -= leg.min * 0.06 + (arr - arr0) * 0.03;
      if (leg.mode !== 'walk') s -= 0.4;
      s += rnd() * jitter;
      if (!top || s > top.s) top = { p, leg, arr, dep, want, minStay, s };
    }
    return top;
  };

  for (const b of [...o.blocks].sort((x, y) => x.start - y.start)) {
    const label = `${fmt(b.start)}–${fmt(b.end)} ${BLOCK_TYPES[b.type].label}`;
    if (b.end - Math.max(t, b.start) < 15) { warnings.push(`${label}: 앞 일정과 겹쳐서 건너뛰었습니다.`); continue; }
    let n = 0;
    for (;;) {
      const c = best(b);
      if (!c) break;
      items.push({ kind: 'visit', place: c.p, block: b, leg: c.leg, arr: c.arr, dep: c.dep, want: c.want, minStay: c.minStay });
      used.add(c.p.id); cur = c.p; t = c.dep; n++;
      if (b.type === 'hotel') hotel = c.p;
      if (b.type !== 'sight' || b.end - t < 20) break; // 관광 블록만 여러 곳을 이어서 채운다
    }
    if (!n) warnings.push(`${label}: 이 시간에 갈 수 있는 곳을 찾지 못했습니다.`);
  }

  // 마무리: 숙소를 잡았으면 숙소로, 아니면 버스터미널로 돌아간다
  const endPlace = hotel || hub;
  if (cur !== endPlace) {
    const leg = estimateLeg(cur, endPlace, o);
    items.push({ kind: 'end', place: endPlace, leg, arr: t + leg.min, dep: t + leg.min });
  }
  return finalize({ items, warnings, opts: o, hotel });
}

function finalize(plan) {
  const o = plan.opts;
  const sum = { admission: 0, food: 0, onsen: 0, hotel: 0, transport: 0, km: 0, moveMin: 0, visits: 0 };
  for (const it of plan.items) {
    if (it.leg) { sum.transport += it.leg.cost; sum.km += it.leg.km; sum.moveMin += it.leg.min; }
    if (it.kind !== 'visit') continue;
    sum.visits++;
    const cat = it.place.cat, fee = (it.place.fee || 0) * o.party;
    if (cat === 'food' || cat === 'rest') sum.food += fee;
    else if (cat === 'onsen') sum.onsen += fee;
    else if (cat === 'hotel') sum.hotel += fee;
    else sum.admission += fee;
  }
  sum.total = sum.admission + sum.food + sum.onsen + sum.hotel + sum.transport;
  sum.perPerson = sum.total / o.party;
  plan.sum = sum;
  return plan;
}

// 순서는 그대로 두고, 실제 이동 시간으로 도착·출발 시각만 다시 계산한다
export function retime(plan) {
  let t = plan.items[0].dep;
  for (const it of plan.items.slice(1)) {
    if (it.kind === 'end') { it.arr = it.dep = t + it.leg.min; continue; }
    const b = it.block, p = it.place, isHotel = b.type === 'hotel';
    const arr0 = Math.max(t + it.leg.min, b.start);
    const w = windowFor(p, arr0, 240) || p.hours[p.hours.length - 1];
    const arr = Math.max(arr0, w[0]);
    const limit = isHotel ? arr + it.want : Math.min(b.end, w[1]);
    it.arr = arr;
    it.dep = Math.max(arr + it.minStay, Math.min(arr + it.want, limit));
    it.late = it.dep > w[1]; // 영업 종료 시각을 넘김
    t = it.dep;
  }
  return finalize(plan);
}

// ── 경로 서버에서 실제 길 받아 오기 (공개 OSRM 서버: 걷기·자동차) ─────────────
const routeCache = new Map();

async function fetchRoute(a, b, mode) {
  const foot = mode === 'walk';
  const key = `${a.id}>${b.id}:${foot ? 'foot' : 'car'}`;
  if (routeCache.has(key)) return routeCache.get(key);
  const host = foot
    ? 'https://routing.openstreetmap.de/routed-foot/route/v1/driving/'
    : 'https://router.project-osrm.org/route/v1/driving/';
  const url = `${host}${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 7000);
  try {
    const j = await (await fetch(url, { signal: ctl.signal })).json();
    if (j.code !== 'Ok') throw new Error(j.code);
    const r = j.routes[0];
    const out = { coords: r.geometry.coordinates, km: r.distance / 1000, secs: r.duration };
    routeCache.set(key, out);
    return out;
  } catch {
    return null; // 실패하면 직선으로 대신 그린다
  } finally {
    clearTimeout(timer);
  }
}

export async function routePlan(plan) {
  const jobs = [];
  plan.items.forEach((it, i) => { if (it.leg) jobs.push({ it, from: plan.items[i - 1].place }); });
  let failed = 0;
  const worker = async () => {
    for (let job; (job = jobs.shift()); ) {
      const { it, from } = job, to = it.place;
      const a = [from.lng, from.lat], b = [to.lng, to.lat];
      const r = await fetchRoute(from, to, it.leg.mode);
      if (r) {
        it.leg = { ...makeLeg(it.leg.mode, Math.max(r.km, distKm(from, to)), plan.opts, r.secs), geom: [a, ...r.coords, b], real: true };
      } else {
        it.leg.geom = [a, b];
        failed++;
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]); // 동시에 3건까지만 요청
  plan.routeFailed = failed;
  return retime(plan);
}
