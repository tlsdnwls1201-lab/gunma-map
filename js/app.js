// 화면 전체: 3D 지도 · 설문 데이터 기둥 · 일정 만들기 · 일정 동선 표시
import { AREAS, PLACES, CATS, TAGS } from './data.js';
import { BLOCK_TYPES, generatePlan, routePlan, fmt, toMin } from './planner.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (n) => Math.round(n).toLocaleString('en-US');
const yen = (n) => '¥' + num(n);
const dist = (km) => (km < 1 ? `${Math.round(km * 100) * 10}m` : `${km.toFixed(1)}km`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const svg = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;

const ICON = {
  sight: svg('<path d="M3 19 9.5 8l4 6.5 2-3L21 19z"/><circle cx="17" cy="6" r="1.6"/>'),
  food: svg('<path d="M6 3v7a2 2 0 0 0 4 0V3M8 3v18M17 3c-2 1.5-3 4-3 7h3zM17 3v18"/>'),
  onsen: svg('<path d="M4 13h16a8 6 0 0 1-16 0z"/><path d="M9 3c-1.2 2 1.2 3 0 5M12 3c-1.2 2 1.2 3 0 5M15 3c-1.2 2 1.2 3 0 5"/>'),
  rest: svg('<path d="M5 9h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3v2.5M12 3v2.5"/>'),
  hotel: svg('<path d="M3 7v12M3 15h18v4M21 15v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11.5" r="1.8"/>'),
  hub: svg('<rect x="5" y="3" width="14" height="14" rx="2"/><path d="M5 11h14M8 17v2.5M16 17v2.5"/>'),
  walk: svg('<circle cx="13" cy="4.5" r="1.6"/><path d="M13 8l-3 3.5 3 2.5v6M10.5 11.5 8 13M13 14l3 1.5M10 15.5 8 20"/>'),
  taxi: svg('<path d="M5 11l1.5-4a2 2 0 0 1 1.9-1.3h7.2A2 2 0 0 1 17.5 7L19 11M4 11h16v6H4zM7 17v2M17 17v2M10 3h4"/>'),
  play: svg('<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>'),
  stop: svg('<rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor"/>'),
  eye: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>'),
  shuffle: svg('<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
};
ICON.bus = ICON.hub;
const MODE = { walk: '도보', bus: '순환버스', taxi: '택시' };
const dark = (cat) => (cat === 'rest' ? ' dark' : ''); // 노란 바탕에는 어두운 글자

const state = { tab: null, year: 'all', metric: 'count', survey: [], agg: null, area: null, plan: null, seed: 1, playing: false, blocks: [], base: 'pale' };
const WIDE = matchMedia('(min-width: 761px)').matches;
const VIEW = {
  gunma: { center: [138.98, 36.56], zoom: 8.7, pitch: 50, bearing: -10 },
  kusatsu: { center: [138.5962, 36.6226], zoom: 15.4, pitch: 62, bearing: -20 },
};

// ── 지도 ────────────────────────────────────────────────────
const GSI = '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院</a>';
const dem = () => ({ type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 14, encoding: 'terrarium' });

const map = new maplibregl.Map({
  container: 'map',
  style: {
    version: 8,
    sources: {
      pale: { type: 'raster', tiles: ['https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png'], tileSize: 256, minzoom: 5, maxzoom: 18, attribution: `地図: ${GSI}` },
      photo: { type: 'raster', tiles: ['https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg'], tileSize: 256, minzoom: 2, maxzoom: 18, attribution: `写真: ${GSI}` },
      dem: { ...dem(), attribution: '標高: Mapzen Terrain Tiles' },
      dem2: dem(),
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#e6edf0' } },
      { id: 'pale', type: 'raster', source: 'pale' },
      { id: 'photo', type: 'raster', source: 'photo', layout: { visibility: 'none' } },
      { id: 'hill', type: 'hillshade', source: 'dem2', paint: { 'hillshade-exaggeration': 0.32, 'hillshade-shadow-color': '#44566a' } },
    ],
    terrain: { source: 'dem', exaggeration: 1.5 },
  },
  ...VIEW.kusatsu, // 첫 화면이 일정 만들기라서 草津에서 시작한다
  maxPitch: 75,
  attributionControl: false,
});
map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: '장소·건물·경로: © OpenStreetMap contributors' }));
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
if (WIDE) map.setPadding({ left: 396, top: 0, right: 0, bottom: 0 });

const mapEl = $('#map');
const marker = (cls, html, lngLat, onClick, anchor = 'center') => {
  const el = document.createElement('div');
  el.className = 'mk ' + cls;
  el.innerHTML = html;
  if (onClick) el.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
  return new maplibregl.Marker({ element: el, anchor }).setLngLat(lngLat);
};
const show = (m, on) => (on ? m.addTo(map) : m.remove());

const poiMarkers = new Map(); // 장소 id → 마커
const areaMarkers = new Map();
let stopMarkers = [];
const mover = marker('mk-mover', '<div class="mover"></div>', [0, 0]);

// ── 1. 설문 데이터 지도 ────────────────────────────────────────
const RAMP = ['#cce3fd', '#b6d5f8', '#9dc8f7', '#84b9f3', '#6aabf1', '#519ced', '#338ced', '#257de0', '#2370cd', '#1b64be', '#1757ac', '#0f4a96', '#0e3d7e'];
const ramp = (t) => {
  const x = Math.max(0, Math.min(1, t)) * (RAMP.length - 1), i = Math.min(RAMP.length - 2, Math.floor(x)), f = x - i;
  const a = parseInt(RAMP[i].slice(1), 16), b = parseInt(RAMP[i + 1].slice(1), 16);
  const ch = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * f);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
};
const METRICS = {
  count: { label: '응답 수', get: (g) => g.n, fmt: (v) => num(v) + '건', fromZero: true },
  sat: { label: '만족도', get: (g) => g.sat, fmt: (v) => v.toFixed(2) + '점' },
  spend: { label: '평균 소비액', get: (g) => g.spend, fmt: (v) => yen(v) },
  revisit: { label: '재방문 의향', get: (g) => g.revisit, fmt: (v) => v.toFixed(2) + '점' },
};
const YEARS = [2021, 2022, 2023, 2024, 2025];

async function loadSurvey() {
  const lines = (await (await fetch('data/survey_sample.csv')).text()).trim().split('\n').slice(1);
  state.survey = lines.map((l) => {
    const c = l.split(',');
    return { year: +c[1], area: c[3], stay: +c[7], spend: +c[8], sat: +c[9], revisit: +c[10], also: c[11] ? c[11].split('|') : [] };
  });
}

function aggregate() {
  const agg = {};
  for (const a of AREAS) agg[a.id] = { n: 0, sat: 0, spend: 0, revisit: 0, stay: 0, also: {}, byYear: Object.fromEntries(YEARS.map((y) => [y, 0])) };
  for (const r of state.survey) {
    const g = agg[r.area];
    if (!g) continue;
    g.byYear[r.year]++; // 연도별 추이는 필터와 관계없이 전체 기간
    if (state.year !== 'all' && r.year !== +state.year) continue;
    g.n++; g.sat += r.sat; g.spend += r.spend; g.revisit += r.revisit; g.stay += r.stay;
    for (const o of r.also) g.also[o] = (g.also[o] || 0) + 1;
  }
  const all = { n: 0, sat: 0, spend: 0, revisit: 0 };
  for (const g of Object.values(agg)) {
    all.n += g.n; all.sat += g.sat; all.spend += g.spend; all.revisit += g.revisit;
    if (g.n) { g.sat /= g.n; g.spend /= g.n; g.revisit /= g.n; g.stay /= g.n; }
  }
  if (all.n) { all.sat /= all.n; all.spend /= all.n; all.revisit /= all.n; }
  state.agg = agg; state.all = all;
}

const circle = (lng, lat, rKm, n = 40) => {
  const dLat = rKm / 110.57, dLng = rKm / (111.32 * Math.cos((lat * Math.PI) / 180));
  return [Array.from({ length: n + 1 }, (_, i) => [lng + dLng * Math.cos((i / n) * 2 * Math.PI), lat + dLat * Math.sin((i / n) * 2 * Math.PI)])];
};

function renderData() {
  aggregate();
  const m = METRICS[state.metric], agg = state.agg;
  const vals = AREAS.map((a) => m.get(agg[a.id]));
  const hi = Math.max(...vals), lo = m.fromZero ? 0 : Math.min(...vals);
  const t = (v) => (hi > lo ? (v - lo) / (hi - lo) : 0);
  const maxN = Math.max(...AREAS.map((a) => agg[a.id].n), 1);

  // 지도: 기둥 높이 = 응답 수, 색 = 선택한 항목
  map.getSource('areas').setData({
    type: 'FeatureCollection',
    features: AREAS.map((a) => ({
      type: 'Feature',
      properties: { id: a.id, h: 700 + (agg[a.id].n / maxN) * 15000, color: ramp(t(m.get(agg[a.id]))) },
      geometry: { type: 'Polygon', coordinates: circle(a.lng, a.lat, 1.7) },
    })),
  });

  $('#tiles').innerHTML = [
    ['응답 수', num(state.all.n), '건'],
    ['평균 만족도', state.all.sat.toFixed(2), '/ 5'],
    ['평균 소비액', yen(state.all.spend), ''],
    ['재방문 의향', state.all.revisit.toFixed(2), '/ 5'],
  ].map(([k, v, u]) => `<div class="tile"><span>${k}</span><b>${v}<small>${u}</small></b></div>`).join('');

  $('#legend').innerHTML = `<div class="bar" style="background:linear-gradient(90deg,${RAMP.join(',')})"></div>
    <div class="ends"><span>${m.fmt(lo)}</span><span>${m.label}</span><span>${m.fmt(hi)}</span></div>
    <p>기둥 높이는 응답 수, 색은 ${m.label}입니다. 기둥을 누르면 지역 상세가 열립니다.</p>`;

  $('#rank-cap').textContent = `${m.label} 순`;
  $('#rank').innerHTML = [...AREAS]
    .sort((a, b) => m.get(agg[b.id]) - m.get(agg[a.id]))
    .map((a, i) => {
      const v = m.get(agg[a.id]);
      return `<li data-area="${a.id}" class="${state.area === a.id ? 'sel' : ''}"><span class="no">${i + 1}</span>
        <div><div class="nm">${a.name}<small>${a.ko}</small></div><div class="track"><i style="width:${Math.max(2, t(v) * 100)}%;background:${ramp(t(v))}"></i></div></div>
        <span class="val">${m.fmt(v)}</span></li>`;
    }).join('');

  if (state.area) openArea(state.area, false);
}

function openArea(id, move = true) {
  state.area = id;
  const a = AREAS.find((x) => x.id === id), g = state.agg[id];
  const maxY = Math.max(...YEARS.map((y) => g.byYear[y]), 1);
  const also = Object.entries(g.also).sort((x, y) => y[1] - x[1]).slice(0, 3);

  $('#detail').innerHTML = `
    <div class="top"><span class="cat">방문 지역 · 설문 샘플</span><button class="x" aria-label="닫기">${ICON.close}</button></div>
    <div><h2>${a.name}</h2><p class="sub">${a.ko}</p></div>
    <div class="tiles">
      <div class="tile"><span>응답 수</span><b>${num(g.n)}<small>건</small></b></div>
      <div class="tile"><span>평균 만족도</span><b>${g.sat.toFixed(2)}<small>/ 5</small></b></div>
      <div class="tile"><span>평균 소비액</span><b>${yen(g.spend)}</b></div>
      <div class="tile"><span>재방문 의향</span><b>${g.revisit.toFixed(2)}<small>/ 5</small></b></div>
    </div>
    <p class="fine">숙박 비율 ${Math.round(g.stay * 100)}% · ${state.year === 'all' ? '2021–2025년 전체' : state.year + '년'} 기준</p>
    <div><h3>연도별 응답 수</h3>
      <div class="ybars" style="margin-top:8px">${YEARS.map((y) => `<div><b>${num(g.byYear[y])}</b><i style="height:${(g.byYear[y] / maxY) * 78}px"></i></div>`).join('')}</div>
      <p class="ylab">${YEARS.map((y) => `<span>${y}</span>`).join('')}</p></div>
    <div><h3>함께 방문한 지역 <small>지도에 선으로 표시</small></h3>
      <ul class="also">${also.map(([k, n]) => `<li><span>${AREAS.find((x) => x.id === k).name}</span><span>${((n / g.n) * 100).toFixed(1)}% · ${num(n)}건</span></li>`).join('') || '<li><span>없음</span><span></span></li>'}</ul></div>`;
  $('#detail').hidden = false;

  map.getSource('covisit').setData({
    type: 'FeatureCollection',
    features: also.map(([k, n]) => {
      const b = AREAS.find((x) => x.id === k);
      return { type: 'Feature', properties: { w: 2 + (n / also[0][1]) * 4 }, geometry: { type: 'LineString', coordinates: [[a.lng, a.lat], [b.lng, b.lat]] } };
    }),
  });
  areaMarkers.forEach((mk, k) => mk.getElement().firstElementChild.classList.toggle('sel', k === id));
  $$('#rank li').forEach((li) => li.classList.toggle('sel', li.dataset.area === id));
  if (move) map.easeTo({ center: [a.lng, a.lat], zoom: Math.max(map.getZoom(), 9.4), duration: 800, freezeElevation: true });
}

function closeDetail() {
  $('#detail').hidden = true;
  if (state.area) {
    state.area = null;
    map.getSource('covisit')?.setData({ type: 'FeatureCollection', features: [] });
    areaMarkers.forEach((mk) => mk.getElement().firstElementChild.classList.remove('sel'));
    $$('#rank li').forEach((li) => li.classList.remove('sel'));
  }
}

// ── 2. 일정 만들기 ───────────────────────────────────────────
const PRESETS = {
  day: { arrive: '10:00', blocks: [['sight', '10:00', '12:00'], ['meal', '12:00', '13:00'], ['sight', '13:00', '15:00'], ['rest', '15:00', '15:45'], ['onsen', '15:45', '17:15']] },
  stay: { arrive: '11:00', blocks: [['meal', '11:30', '12:30'], ['sight', '12:30', '15:00'], ['hotel', '15:00', '15:30'], ['onsen', '16:00', '17:30'], ['meal', '18:00', '19:00']] },
};
const BLOCK_CAT = { sight: 'sight', meal: 'food', rest: 'rest', onsen: 'onsen', hotel: 'hotel' };

function usePreset(key) {
  $('#p-arrive').value = PRESETS[key].arrive;
  state.blocks = PRESETS[key].blocks.map(([type, start, end]) => ({ type, start, end }));
  $$('.presets button').forEach((b) => b.classList.toggle('on', b.dataset.preset === key));
  renderBlocks();
}

function renderBlocks() {
  $('#blocks').innerHTML = state.blocks.map((b, i) => `
    <div class="blk" data-i="${i}" style="--c:${CATS[BLOCK_CAT[b.type]].color}"><i></i>
      <select data-k="type" aria-label="블록 종류">${Object.entries(BLOCK_TYPES).map(([k, v]) => `<option value="${k}"${k === b.type ? ' selected' : ''}>${v.label}</option>`).join('')}</select>
      <input type="time" data-k="start" value="${b.start}" aria-label="시작"><em>–</em><input type="time" data-k="end" value="${b.end}" aria-label="끝">
      <button class="del" aria-label="블록 삭제">${ICON.close}</button>
    </div>`).join('');
}

function readForm() {
  const blocks = state.blocks.map((b) => ({ type: b.type, start: toMin(b.start), end: toMin(b.end) }));
  const err = !blocks.length ? '시간 블록을 하나 이상 넣어 주세요.'
    : blocks.some((b) => !(b.end > b.start)) ? '끝 시각이 시작 시각보다 늦어야 합니다.'
    : blocks.filter((b) => b.type === 'hotel').length > 1 ? '숙소 체크인 블록은 하나만 넣을 수 있습니다.' : '';
  $('#plan-err').textContent = err;
  if (err) return null;
  return {
    arrive: toMin($('#p-arrive').value || '10:00'),
    party: Math.max(1, Math.min(8, +$('#p-party').value || 1)),
    budget: +$('#p-budget .on').dataset.v,
    ride: $('#p-ride .on').dataset.v,
    interests: new Set($$('#p-tags .on').map((b) => b.dataset.v)),
    blocks,
    seed: state.seed,
  };
}

async function runPlan(reshuffle) {
  state.seed = reshuffle ? state.seed + 1 : 1;
  const o = readForm();
  if (!o) { setTab('plan'); return; }
  stopPlay();
  const btn = $('#go');
  btn.disabled = true; btn.textContent = '경로 계산 중…';
  try {
    state.plan = await routePlan(generatePlan(o));
    drawPlan();
    renderTrip();
    setTab('trip');
  } finally {
    btn.disabled = false; btn.textContent = '일정 자동 생성';
  }
}

// ── 3. 생성된 일정: 목록 + 지도 동선 ──────────────────────────────
const planIndex = (id) => (state.plan ? state.plan.items.findIndex((it) => it.kind === 'visit' && it.place.id === id) : -1);
const visitNo = (i) => state.plan.items.slice(0, i + 1).filter((it) => it.kind === 'visit').length;

function renderTrip() {
  const p = state.plan;
  $('#trip-empty').hidden = !!p;
  $('#trip-body').hidden = !p;
  if (!p) return;
  const s = p.sum, o = p.opts;

  const rows = p.items.map((it, i) => {
    const pl = it.place, c = CATS[pl.cat];
    let h = '';
    if (it.leg) {
      const gap = it.arr - (p.items[i - 1].dep + it.leg.min);
      h += `<li class="leg ${it.leg.mode}">${ICON[it.leg.mode]}<span>${MODE[it.leg.mode]} <b>${it.leg.min}분</b> · ${dist(it.leg.km)} · ${it.leg.cost ? yen(it.leg.cost) : '무료'}</span>${gap >= 10 ? `<em>여유 ${gap}분</em>` : ''}</li>`;
    }
    if (it.kind === 'visit') {
      const fee = pl.fee ? `${pl.feeText}` : '무료';
      h += `<li class="stop" data-i="${i}" style="--c:${c.color}"><span class="num${dark(pl.cat)}">${visitNo(i)}</span>
        <div class="when">${fmt(it.arr)}<small>–${fmt(it.dep)}</small></div>
        <div class="what"><b>${esc(pl.name)}</b><span>${pl.ko} · ${c.label} ${it.dep - it.arr}분 · ${fee}</span>${it.late ? '<span class="late">영업 종료 시각을 넘깁니다</span>' : ''}</div></li>`;
    } else {
      const label = it.kind === 'start' ? '草津 도착' : pl.cat === 'hotel' ? '숙소로 복귀 · 일정 끝' : '터미널 도착 · 일정 끝';
      h += `<li class="stop" data-i="${i}" style="--c:${c.color}"><span class="num">${ICON[pl.cat]}</span>
        <div class="when">${fmt(it.arr)}</div><div class="what"><b>${esc(pl.name)}</b><span>${label}</span></div></li>`;
    }
    return h;
  }).join('');

  const costRows = [['입장료', s.admission], ['식사·카페', s.food], ['온천', s.onsen], ['숙박', s.hotel], ['교통', s.transport]]
    .filter(([, v]) => v > 0).map(([k, v]) => `<tr><td>${k}</td><td>${yen(v)}</td></tr>`).join('');

  $('#trip-body').innerHTML = `
    <div class="tiles">
      <div class="tile"><span>방문</span><b>${s.visits}<small>곳</small></b></div>
      <div class="tile"><span>일정</span><b>${fmt(p.items[0].arr)}<small>→ ${fmt(p.items[p.items.length - 1].arr)}</small></b></div>
      <div class="tile"><span>이동</span><b>${s.km.toFixed(1)}<small>km · ${s.moveMin}분</small></b></div>
      <div class="tile"><span>1인 예상 비용</span><b>${yen(s.perPerson)}</b></div>
    </div>
    <div class="actions">
      <button id="a-view">${ICON.eye}한눈에 보기</button>
      <button id="a-play">${ICON.play}동선 재생</button>
      <button id="a-again">${ICON.shuffle}다른 추천</button>
    </div>
    ${p.warnings.length ? `<div class="warn">${p.warnings.map((w) => `<p>${esc(w)}</p>`).join('')}</div>` : ''}
    <ol class="tl">${rows}</ol>
    <div class="key"><span><i></i>도보</span><span><i class="ride"></i>버스·택시</span><span><b></b>색칠된 건물 = 일정에 쓰는 장소</span></div>
    <div><h3>예상 비용 <small>${o.party}명 합계</small></h3>
      <table class="cost">${costRows}<tr class="total"><td>합계</td><td>${yen(s.total)}</td></tr></table></div>
    <p class="fine">이동 시간·요금은 도로 거리로 계산한 추정치이고, 운영 시간·요금은 프로토타입용 참고값입니다.${p.routeFailed ? ` 경로 서버가 응답하지 않은 ${p.routeFailed}개 구간은 직선으로 그렸습니다.` : ''}</p>`;
}

function drawPlan() {
  const p = state.plan;
  map.getSource('route').setData({
    type: 'FeatureCollection',
    features: p.items.filter((it) => it.leg).map((it) => ({ type: 'Feature', properties: { mode: it.leg.mode }, geometry: { type: 'LineString', coordinates: it.leg.geom } })),
  });
  stopMarkers.forEach((m) => m.remove());
  stopMarkers = [];
  poiMarkers.forEach((m) => m.getElement().classList.remove('in-trip'));
  p.items.forEach((it, i) => {
    if (it.kind !== 'visit') return;
    const pl = it.place;
    poiMarkers.get(pl.id).getElement().classList.add('in-trip');
    const m = marker('mk-stop', `<div class="stopm${dark(pl.cat)}" data-i="${i}" style="--c:${CATS[pl.cat].color}">${visitNo(i)}<span class="lbl">${fmt(it.arr)} ${esc(pl.name)}</span></div>`,
      [pl.lng, pl.lat], () => openPlace(pl.id));
    stopMarkers.push(m);
  });
}

function overview(duration = 1200) {
  const b = new maplibregl.LngLatBounds();
  for (const it of state.plan.items) { b.extend([it.place.lng, it.place.lat]); it.leg?.geom.forEach((c) => b.extend(c)); }
  map.fitBounds(b, { padding: { top: 100, bottom: 90, left: 70, right: 70 }, pitch: 46, bearing: -20, maxZoom: 16.2, duration, freezeElevation: true });
}

// 동선 재생: 가까이 확대한 채 점을 따라가고, 들르는 곳마다 정보 팝업을 띄운다
let playToken = 0;
const FOLLOW = { zoom: 17.2, pitch: 60, bearing: -20 }; // 걸어서 이동할 때 따라가는 시점
const RIDE_ZOOM = 16.5; // 버스·택시는 빨리 지나가므로 조금 멀리서 본다
const DWELL = 3000;     // 들른 곳에서 팝업을 보여 주는 시간(ms)
const tick = (fn) => (document.hidden ? setTimeout(() => fn(performance.now()), 16) : requestAnimationFrame(fn));

// 재생 중에 지도를 직접 만지면 그 구간에서는 따라가기를 멈추고, 다음 구간에서 다시 따라간다
let following = false;
for (const ev of ['pointerdown', 'wheel']) mapEl.addEventListener(ev, () => { following = false; }, { capture: true, passive: true });

// 따라가기 시점으로 카메라를 옮긴다. 이미 그 자리면 바로 넘어간다.
// 지형 위에서는 easeTo가 도착 지점을 화면 가운데에 정확히 놓지 못하므로(높이 차이만큼 어긋난다) 프레임마다 직접 옮긴다.
function aim(center, zoom, ms, my) {
  following = true;
  const c0 = map.getCenter(), z0 = map.getZoom(), p0 = map.getPitch(), b0 = map.getBearing();
  const turn = ((FOLLOW.bearing - b0 + 540) % 360) - 180;
  if (Math.hypot(c0.lng - center[0], c0.lat - center[1]) < 2e-5 && Math.abs(z0 - zoom) < 0.02 && Math.abs(p0 - FOLLOW.pitch) < 0.5 && Math.abs(turn) < 0.5) return Promise.resolve();
  const mix = (a, b, e) => a + (b - a) * e;
  return new Promise((done) => {
    const t0 = performance.now();
    const step = (now) => {
      if (my !== playToken || !following) return done();
      const f = Math.max(0, Math.min(1, (now - t0) / ms)), e = f < 0.5 ? 2 * f * f : 1 - (2 - 2 * f) ** 2 / 2;
      map.jumpTo({ center: [mix(c0.lng, center[0], e), mix(c0.lat, center[1], e)], zoom: mix(z0, zoom, e), pitch: mix(p0, FOLLOW.pitch, e), bearing: b0 + turn * e });
      f < 1 ? tick(step) : done();
    };
    tick(step);
  });
}

function moveAlong(coords, ms, my) {
  const seg = [];
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    const d = Math.hypot((coords[i][0] - coords[i - 1][0]) * 0.8, coords[i][1] - coords[i - 1][1]);
    seg.push(d); total += d;
  }
  return new Promise((done) => {
    const t0 = performance.now();
    let cam = coords[0], last = t0;
    const step = (now) => {
      if (my !== playToken) return done();
      const f = Math.max(0, Math.min(1, (now - t0) / ms));
      let d = f * total, i = 0;
      while (i < seg.length - 1 && d > seg[i]) d -= seg[i++];
      const r = seg[i] ? Math.min(1, d / seg[i]) : 0, a = coords[i], b = coords[i + 1];
      const pos = [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r];
      mover.setLngLat(pos);
      if (following) { // 점보다 살짝 늦게 따라가서 모퉁이에서 화면이 덜컥 꺾이지 않게 한다
        const k = 1 - Math.exp(-Math.max(0, now - last) / 170);
        cam = [cam[0] + (pos[0] - cam[0]) * k, cam[1] + (pos[1] - cam[1]) * k];
        map.jumpTo({ center: cam });
      }
      last = now;
      f < 1 ? tick(step) : done();
    };
    tick(step);
  });
}

function markNow(i) {
  $$('.tl .stop').forEach((li) => li.classList.toggle('now', +li.dataset.i === i));
  $$('.stopm').forEach((el) => el.classList.toggle('now', +el.dataset.i === i));
  if (i >= 0) $(`.tl .stop[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
const chip = (text) => { $('#nowchip').textContent = text || ''; $('#nowchip').hidden = !text; };

// 들른 곳 위에 뜨는 정보 팝업
let pop = null;
const hidePop = () => { pop?.remove(); pop = null; };

function showPop(i, ms) {
  hidePop();
  const p = state.plan, it = p.items[i], pl = it.place, c = CATS[pl.cat], next = p.items[i + 1];
  const visit = it.kind === 'visit';
  const tag = visit ? `${c.label} · ${visitNo(i)}번째` : it.kind === 'start' ? '출발' : '일정 끝';
  const when = visit ? `${fmt(it.arr)}–${fmt(it.dep)}` : `${fmt(it.arr)} 도착`;
  const note = visit ? pl.desc
    : it.kind === 'start' ? '여기서 일정을 시작합니다.'
    : pl.cat === 'hotel' ? '숙소로 돌아와 일정을 마칩니다.' : '터미널로 돌아와 일정을 마칩니다.';
  const facts = !visit ? []
    : pl.cat === 'hotel' ? [['체크인', pl.checkin + '부터'], ['체크아웃', pl.checkout + '까지'], ['요금', pl.feeText]]
    : [['머무는 시간', `${it.dep - it.arr}분`], ['운영', pl.hoursText], ['요금', pl.feeText]];

  const el = document.createElement('div');
  el.className = 'mk-pop';
  el.innerHTML = `<div class="pop" style="--c:${c.color}">
    <div class="ph"><span class="cat"><i class="${dark(pl.cat).trim()}">${ICON[pl.cat]}</i>${tag}</span><time>${when}</time></div>
    <b class="nm">${esc(pl.name)}</b><span class="ko">${pl.ko}</span>
    <p>${note}</p>
    ${facts.length ? `<dl>${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` : ''}
    ${it.late ? '<span class="late">영업 종료 시각을 넘깁니다</span>' : ''}
    ${next ? `<div class="nx">${ICON[next.leg.mode]}<span>다음 · ${MODE[next.leg.mode]} ${next.leg.min}분 → ${esc(next.place.name)}</span></div>` : ''}
    <i class="bar" style="animation-duration:${ms}ms"></i></div>`;
  pop = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, state.mascot ? -64 : -24], opacityWhenCovered: '1' }).setLngLat([pl.lng, pl.lat]).addTo(map);
}

async function play() {
  if (state.playing) return stopPlay();
  const p = state.plan, my = ++playToken;
  const stale = () => my !== playToken;
  const at = (it) => [it.place.lng, it.place.lat];
  state.playing = true;
  closeDetail();
  mapEl.classList.add('playing');
  $('#a-play').classList.add('on');
  $('#a-play').innerHTML = ICON.stop + '재생 멈춤';

  mover.setLngLat(at(p.items[0])).addTo(map);
  markNow(0);
  chip(`${fmt(p.items[0].arr)} ${p.items[0].place.name} 도착`);
  await aim(at(p.items[0]), FOLLOW.zoom, 1500, my);
  if (stale()) return;
  chip('');
  showPop(0, DWELL * 0.7);
  await sleep(DWELL * 0.7);

  for (let i = 1; i < p.items.length && !stale(); i++) {
    const it = p.items[i], prev = p.items[i - 1], ride = it.leg.mode !== 'walk';
    hidePop();
    chip(`${fmt(prev.dep)} ${prev.place.name} → ${it.place.name} · ${MODE[it.leg.mode]} ${it.leg.min}분`);
    if (it.leg.km > 0.02) {
      await aim(at(prev), ride ? RIDE_ZOOM : FOLLOW.zoom, 600, my);
      if (stale()) return;
      mapEl.classList.add('walking');
      await moveAlong(it.leg.geom, Math.max(1800, Math.min(9000, it.leg.km * (ride ? 6000 : 9000))), my);
      mapEl.classList.remove('walking');
      if (stale()) return;
    }
    markNow(i);
    await aim(at(it), FOLLOW.zoom, 600, my);
    if (stale()) return;
    chip('');
    showPop(i, DWELL);
    await sleep(DWELL);
  }
  if (stale()) return;
  stopPlay();
  overview(1600); // 다 돌았으면 전체 동선으로 돌아간다
}

function stopPlay() {
  playToken++;
  if (!state.playing) return;
  state.playing = false;
  following = false;
  mover.remove();
  hidePop();
  chip('');
  markNow(-1);
  mapEl.classList.remove('playing', 'walking');
  const b = $('#a-play');
  if (b) { b.classList.remove('on'); b.innerHTML = ICON.play + '동선 재생'; }
}

// 지형 높이는 화면을 그릴 때 갱신되는데 HTML 마커는 그보다 먼저 자리를 잡는다.
// 그래서 카메라가 멈춘 직후에는 마커가 한 프레임 전 높이에 남는다 → 그린 뒤 높이가 달라졌으면 자리를 다시 계산한다.
let syncedElev = null;
map.on('render', () => {
  const e = map.transform.elevation;
  if (syncedElev !== null && Math.abs(e - syncedElev) < 0.05) return;
  syncedElev = e;
  for (const m of [...poiMarkers.values(), ...areaMarkers.values(), ...stopMarkers, mover, pop]) m?.setLngLat(m.getLngLat());
});

// ── 군마현 마스코트 ぐんまちゃん 테마 ─────────────────────────────
// assets/gunmachan.png 파일이 있을 때만 곳곳에 넣는다. 파일이 없으면 아무것도 바뀌지 않는다.
const MASCOT = 'assets/gunmachan.png';
const gm = (cls) => `<img class="gm ${cls}" src="${MASCOT}" alt="ぐんまちゃん">`;
const gmProbe = new Image();
gmProbe.onload = () => {
  state.mascot = true;
  document.body.classList.add('gm-on');
  $('.brand .logo').innerHTML = gm('gm-logo');                       // 제목 옆
  $('#trip-empty').insertAdjacentHTML('afterbegin', gm('gm-empty')); // 일정이 아직 없을 때
  mover.getElement().innerHTML = gm('gm-walk');                      // 동선 재생에서 길을 따라 걷는다 (팝업은 말풍선이 된다)
  $('#side').insertAdjacentHTML('beforeend', '<p class="gm-credit">ぐんまちゃん ©群馬県 · 비공식 프로토타입</p>');
};
gmProbe.src = MASCOT;

// ── 장소 상세 ────────────────────────────────────────────────
function openPlace(id, move = true) {
  closeDetail();
  const pl = PLACES.find((x) => x.id === id), c = CATS[pl.cat];
  const i = planIndex(id), it = i >= 0 && state.tab === 'trip' ? state.plan.items[i] : null;
  const g = state.agg?.kusatsu;
  const facts = pl.cat === 'hotel'
    ? [['체크인', pl.checkin + ' 부터'], ['체크아웃', pl.checkout + ' 까지'], ['요금', pl.feeText]]
    : pl.cat === 'hub' ? [['운행', pl.hoursText]]
    : [['운영 시간', pl.hoursText], ['요금', pl.feeText], ['권장 체류', pl.stay + '분']];
  if (pl.tags.length) facts.push(['성격', pl.tags.map((t) => TAGS[t]).join(' · ')]);

  $('#detail').innerHTML = `
    <div class="top"><span class="cat" style="--c:${c.color}"><i class="${dark(pl.cat).trim()}">${ICON[pl.cat]}</i>${c.label}</span><button class="x" aria-label="닫기">${ICON.close}</button></div>
    <div><h2>${esc(pl.name)}</h2><p class="sub">${pl.ko}</p></div>
    <p class="desc">${pl.desc}</p>
    <dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    ${it ? `<div class="inplan"><b>이번 일정 ${visitNo(i)}번째 · ${fmt(it.arr)} 도착 → ${fmt(it.dep)} 출발</b>
      ${esc(state.plan.items[i - 1].place.name)}에서 ${MODE[it.leg.mode]} ${it.leg.min}분 (${dist(it.leg.km)}${it.leg.cost ? ', ' + yen(it.leg.cost) : ''})</div>` : ''}
    ${g ? `<p class="src">설문 샘플 기준 <b>草津温泉</b> 지역 만족도 <b>${g.sat.toFixed(2)} / 5</b>, 응답 ${num(g.n)}건</p>` : ''}
    <a class="out" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(pl.name + ' 草津温泉')}">Google 지도에서 보기</a>
    <p class="fine">운영 시간·요금은 프로토타입용 참고값입니다. 방문 전에 공식 정보를 확인하세요.</p>`;
  $('#detail').hidden = false;
  if (move) map.easeTo({ center: [pl.lng, pl.lat], zoom: Math.max(map.getZoom(), 15.6), duration: 700, freezeElevation: true });
}

// ── 탭 전환 ─────────────────────────────────────────────────
function setTab(tab) {
  const from = state.tab;
  state.tab = tab;
  if (tab !== 'trip') stopPlay();
  closeDetail();
  $$('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  for (const k of ['data', 'plan', 'trip']) $(`#pane-${k}`).hidden = k !== tab;

  const data = tab === 'data', trip = tab === 'trip' && !!state.plan;
  for (const id of ['areas-3d', 'covisit']) map.setLayoutProperty(id, 'visibility', data ? 'visible' : 'none');
  for (const id of ['route-case', 'route-ride', 'route-walk']) map.setLayoutProperty(id, 'visibility', trip ? 'visible' : 'none');
  areaMarkers.forEach((m) => show(m, data));
  poiMarkers.forEach((m) => show(m, !data));
  stopMarkers.forEach((m) => show(m, trip));
  mapEl.classList.toggle('trip', trip);
  applyBase();

  if (data) { lockTown(false); flyToken++; map.flyTo({ ...VIEW.gunma, duration: from === "data" ? 0 : 1600, freezeElevation: true }); }
  else if (trip) flyView(VIEW.kusatsu, 2400, () => overview(1100));
  else if (from === null) lockTown(true); // 첫 화면: 지도가 이미 草津에 있으므로 움직이지 않는다
  else if (from !== 'plan') flyView(VIEW.kusatsu, from === 'data' ? 2400 : 1000);
}

// 3D 지형을 켠 채로 높은 산지(草津는 해발 약 1,200m)까지 한 번에 날아가면, 목적지의 표고 타일이
// 뜨기 전에 카메라가 내려가 땅속으로 들어가 버린다. 그래서 먼 이동은
// '높이 떠서 이동 → 표고 타일이 뜰 때까지 대기 → 다가가기' 순서로 나눈다.
// MapLibre 4.7.1은 freezeElevation 없이 flyTo·easeTo·fitBounds를 쓰면 지형 고도 갱신이 멈춘 채로 남는다.
// 카메라를 옮기는 모든 호출에 freezeElevation: true를 넣는다.
let flyToken = 0;
const tilesReady = (ms) => new Promise((done) => {
  const t = setTimeout(done, ms);
  map.once('idle', () => { clearTimeout(t); done(); });
});
// 지형 높이를 받기 전에 카메라를 움직이면 草津(해발 약 1,200m)에서는 카메라가 땅속에 놓인다 → 받을 때까지 잠깐 기다린다
const terrainUp = () => new Promise((done) => {
  const t0 = performance.now();
  const check = () => (map.transform.elevation > 1 || performance.now() - t0 > 4000 ? done() : setTimeout(check, 100));
  check();
});
async function flyView(v, ms, then) {
  const my = ++flyToken;
  map.once('moveend', () => my === flyToken && map.getZoom() >= 13.9 && lockTown(true));
  if (map.getZoom() >= 11.5) {
    await terrainUp();
    if (my !== flyToken) return;
    return then ? then() : map.flyTo({ ...v, duration: ms * 0.5, freezeElevation: true });
  }
  map.flyTo({ center: v.center, zoom: 11.8, pitch: 40, bearing: v.bearing, duration: ms * 0.55, freezeElevation: true });
  await new Promise((done) => map.once('moveend', done));
  await tilesReady(3000);
  if (my !== flyToken) return; // 그 사이 다른 탭으로 옮겼다
  map.once('moveend', () => my === flyToken && lockTown(true));
  then ? then() : map.flyTo({ ...v, duration: ms * 0.45, freezeElevation: true });
}

// ── 草津 3D 건물 모형 ─────────────────────────────────────────
// 일정 탭에서는 래스터 지도 대신, 이 구역만 건물을 세운 단순한 모형을 보여 준다.
const TOWN_LAYERS = ['k-ground', 'k-green', 'k-waterfill', 'k-water', 'k-foot', 'k-road-case', 'k-road', 'k-edge', 'k-buildings'];
const WALLS = ['#e6dfd1', '#dbd3c4', '#d1c9ba', '#ebe6dc', '#d6d0c5']; // 건물마다 조금씩 다른 벽 색
const fc = (features) => ({ type: 'FeatureCollection', features });
const feat = (type, coordinates, properties = {}) => ({ type: 'Feature', properties, geometry: { type, coordinates } });
const inRing = (pt, ring) => { // 점이 다각형 안에 있는가
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

async function addTown() {
  const s = await (await fetch('data/kusatsu_scene.json')).json();
  const [w, so, e, n] = s.bbox;
  state.townBox = s.bbox;
  const src = (id, features) => map.addSource(id, { type: 'geojson', data: fc(features) });
  const round = { 'line-cap': 'round', 'line-join': 'round' };
  // 도로 폭: 확대할수록 굵게, 큰길(c=2)은 더 굵게
  const roadW = (major, minor) => ['interpolate', ['exponential', 1.7], ['zoom'], 13, ['match', ['get', 'c'], 2, major[0], minor[0]], 18, ['match', ['get', 'c'], 2, major[1], minor[1]]];

  src('k-ground', [feat('Polygon', [[[w, so], [e, so], [e, n], [w, n], [w, so]]])]);
  src('k-green', s.green.map((r) => feat('Polygon', [r])));
  src('k-waterfill', s.waterPolys.map((r) => feat('Polygon', [r])));
  src('k-water', s.waterLines.map((l) => feat('LineString', l)));
  src('k-roads', s.roads.map(([c, l]) => feat('LineString', l, { c })));
  // 일정에 쓰는 장소가 들어 있는 건물은 분류 색으로 칠한다
  src('k-buildings', s.buildings.map(([h, ring], i) => {
    const pl = PLACES.find((p) => inRing([p.lng, p.lat], ring));
    return feat('Polygon', [ring], { h: h * 1.25, color: pl ? CATS[pl.cat].color : WALLS[i % WALLS.length] });
  }));

  const hidden = { visibility: 'none' };
  map.addLayer({ id: 'k-ground', type: 'fill', source: 'k-ground', layout: hidden, paint: { 'fill-color': '#f1eee6' } }, 'hill');
  map.addLayer({ id: 'k-green', type: 'fill', source: 'k-green', layout: hidden, paint: { 'fill-color': '#d9e6cc' } }, 'hill');
  map.addLayer({ id: 'k-waterfill', type: 'fill', source: 'k-waterfill', layout: hidden, paint: { 'fill-color': '#b3d3ee' } }, 'hill');
  map.addLayer({ id: 'k-water', type: 'line', source: 'k-water', layout: { ...round, ...hidden }, paint: { 'line-color': '#9cc6e8', 'line-width': ['interpolate', ['exponential', 1.7], ['zoom'], 13, 1.2, 18, 8] } }, 'covisit');
  map.addLayer({ id: 'k-foot', type: 'line', source: 'k-roads', filter: ['==', ['get', 'c'], 0], layout: hidden, paint: { 'line-color': '#c9c3b7', 'line-width': 1.4, 'line-dasharray': [2, 1.5] } }, 'covisit');
  map.addLayer({ id: 'k-road-case', type: 'line', source: 'k-roads', filter: ['>=', ['get', 'c'], 1], layout: { ...round, ...hidden }, paint: { 'line-color': '#cdc7bb', 'line-width': roadW([2.8, 26], [1.8, 16]) } }, 'covisit');
  map.addLayer({ id: 'k-road', type: 'line', source: 'k-roads', filter: ['>=', ['get', 'c'], 1], layout: { ...round, ...hidden }, paint: { 'line-color': '#ffffff', 'line-width': roadW([1.8, 23], [0.9, 13]) } }, 'covisit');
  map.addLayer({ id: 'k-edge', type: 'line', source: 'k-ground', layout: hidden, paint: { 'line-color': '#b3ad9f', 'line-width': 2 } }, 'covisit');
  map.addLayer({ id: 'k-buildings', type: 'fill-extrusion', source: 'k-buildings', layout: hidden, paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.97 } }, 'route-case');
  map.setLight({ anchor: 'map', position: [1.5, 140, 55], intensity: 0.62 }); // 해가 남동쪽에서 비추는 고정 조명
}

// 탭과 바탕 지도 버튼에 맞춰 레이어를 켜고 끈다
function applyBase() {
  const town = state.tab !== 'data', photo = state.base === 'photo';
  const vis = (id, on) => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  vis('pale', !photo && !town);
  vis('photo', photo);
  vis('hill', !photo);
  for (const id of TOWN_LAYERS) vis(id, town && !photo);
  map.setPaintProperty('bg', 'background-color', town ? '#e4e9ec' : '#e6edf0');
  if (map.getLayer('k-buildings')) map.setPaintProperty('k-buildings', 'fill-extrusion-opacity', state.tab === 'trip' && state.plan ? 0.72 : 0.97);
}

// 일정 탭에서는 草津 구역 밖으로 멀리 벗어나지 못하게 한다
function lockTown(on) {
  if (!state.townBox) return;
  const [w, so, e, n] = state.townBox;
  map.setMaxBounds(on ? [[w - 0.02, so - 0.016], [e + 0.02, n + 0.016]] : null);
  map.setMinZoom(on ? 14 : 7);
}

// ── 시작 ────────────────────────────────────────────────────
map.once('style.load', async () => { // 타일이 다 뜰 때까지 기다리지 않고 바로 화면을 채운다
  try { map.setSky({ 'sky-color': '#9cc7ee', 'horizon-color': '#e4eff7', 'fog-color': '#f4f8fb', 'fog-ground-blend': 0.7, 'horizon-fog-blend': 0.6, 'sky-horizon-blend': 0.7 }); } catch { /* 하늘 표현을 지원하지 않는 버전 */ }

  const empty = { type: 'FeatureCollection', features: [] };
  map.addSource('areas', { type: 'geojson', data: empty });
  map.addSource('covisit', { type: 'geojson', data: empty });
  map.addSource('route', { type: 'geojson', data: empty });
  map.addLayer({ id: 'covisit', type: 'line', source: 'covisit', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#191919', 'line-width': ['get', 'w'], 'line-opacity': 0.6 } });
  map.addLayer({ id: 'areas-3d', type: 'fill-extrusion', source: 'areas', paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.92 } });
  map.addLayer({ id: 'route-case', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 9 } });
  map.addLayer({ id: 'route-ride', type: 'line', source: 'route', filter: ['!=', ['get', 'mode'], 'walk'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#191919', 'line-width': 5 } });
  map.addLayer({ id: 'route-walk', type: 'line', source: 'route', filter: ['==', ['get', 'mode'], 'walk'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#6a4ce2', 'line-width': 5 } });

  for (const a of AREAS) areaMarkers.set(a.id, marker('mk-area', `<div class="alabel">${a.name}</div>`, [a.lng, a.lat], () => openArea(a.id), 'top'));
  for (const pl of PLACES) {
    poiMarkers.set(pl.id, marker('mk-poi', `<div class="poi${dark(pl.cat)}" style="--c:${CATS[pl.cat].color}">${ICON[pl.cat]}<span class="lbl">${esc(pl.name)}</span></div>`, [pl.lng, pl.lat], () => openPlace(pl.id)));
  }

  // 기둥에 마우스를 올리면 값, 누르면 지역 상세
  const tip = $('#tooltip');
  map.on('mousemove', 'areas-3d', (e) => {
    const id = e.features[0].properties.id, a = AREAS.find((x) => x.id === id), g = state.agg[id], m = METRICS[state.metric];
    map.getCanvas().style.cursor = 'pointer';
    tip.innerHTML = `<b>${a.name} · ${a.ko}</b>응답 ${num(g.n)}건${state.metric === 'count' ? '' : ` · ${m.label} ${m.fmt(m.get(g))}`}`;
    tip.style.left = e.originalEvent.clientX + 'px'; tip.style.top = e.originalEvent.clientY + 'px';
    tip.hidden = false;
  });
  map.on('mouseleave', 'areas-3d', () => { map.getCanvas().style.cursor = ''; tip.hidden = true; });
  map.on('click', 'areas-3d', (e) => openArea(e.features[0].properties.id));
  map.on('zoom', () => mapEl.classList.toggle('zoomed', map.getZoom() >= 16.4));

  await Promise.all([loadSurvey(), addTown()]);
  renderData();
  setTab('plan'); // 첫 화면
  state.ready = true;
});

// ── 이벤트 ──────────────────────────────────────────────────
const pickOne = (box, btn) => $$('button', box).forEach((b) => b.classList.toggle('on', b === btn));

$('.tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && state.ready) setTab(b.dataset.tab); });
$('#f-year').addEventListener('change', (e) => { state.year = e.target.value; renderData(); });
$('#f-metric').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; pickOne($('#f-metric'), b); state.metric = b.dataset.v; renderData(); });
$('#rank').addEventListener('click', (e) => { const li = e.target.closest('li'); if (li) openArea(li.dataset.area); });
$('#detail').addEventListener('click', (e) => { if (e.target.closest('.x')) closeDetail(); });

for (const id of ['#p-budget', '#p-ride']) $(id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pickOne($(id), b); });
$('#p-tags').addEventListener('click', (e) => e.target.closest('button')?.classList.toggle('on'));
$('.presets').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) usePreset(b.dataset.preset); });
$('#blocks').addEventListener('change', (e) => {
  const row = e.target.closest('.blk');
  state.blocks[+row.dataset.i][e.target.dataset.k] = e.target.value;
  $$('.presets button').forEach((b) => b.classList.remove('on'));
  if (e.target.dataset.k === 'type') renderBlocks();
});
$('#blocks').addEventListener('click', (e) => {
  if (!e.target.closest('.del')) return;
  state.blocks.splice(+e.target.closest('.blk').dataset.i, 1);
  $$('.presets button').forEach((b) => b.classList.remove('on'));
  renderBlocks();
});
$('#blk-add').addEventListener('click', () => {
  const last = state.blocks[state.blocks.length - 1], start = last ? last.end : $('#p-arrive').value;
  state.blocks.push({ type: 'sight', start, end: fmt(Math.min(toMin(start) + 60, 23 * 60 + 59)) });
  $$('.presets button').forEach((b) => b.classList.remove('on'));
  renderBlocks();
});
$('#go').insertAdjacentHTML('beforebegin', '<p class="err" id="plan-err"></p>');
$('#go').addEventListener('click', () => state.ready && runPlan(false));

$('#pane-trip').addEventListener('click', (e) => {
  if (e.target.closest('[data-goto]')) return setTab('plan');
  if (e.target.closest('#a-view')) { stopPlay(); return overview(); }
  if (e.target.closest('#a-play')) return play();
  if (e.target.closest('#a-again')) return runPlan(true);
  const li = e.target.closest('.tl .stop');
  if (li) { stopPlay(); openPlace(state.plan.items[+li.dataset.i].place.id); }
});

$('#basemap').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || !state.ready) return;
  pickOne($('#basemap'), b);
  state.base = b.dataset.v;
  applyBase();
});

usePreset('day');
window.app = { map, state }; // 개발 중 콘솔에서 살펴보기용
