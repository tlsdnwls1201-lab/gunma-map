// 草津温泉 구역의 건물·도로·물길·녹지를 OpenStreetMap에서 받아 3D 지도용 파일로 만든다.
// 실행: node scripts/fetch_kusatsu_scene.mjs  →  data/kusatsu_scene.json
// 범위를 바꾸려면 BOX만 고치고 다시 실행한다. (데이터: © OpenStreetMap contributors, ODbL)

import fs from 'node:fs';

const BOX = { w: 138.585, s: 36.6165, e: 138.608, n: 36.6295 }; // 프로토타입 범위 (약 2.0 × 1.4 km)

const pad = 0.002; // 경계에서 잘리는 길·숲까지 받아 온 뒤 BOX로 자른다
const q = `${BOX.s - pad},${BOX.w - pad},${BOX.n + pad},${BOX.e + pad}`;
const query = `[out:json][timeout:90];(way["building"](${q});relation["building"](${q});way["highway"](${q});way["waterway"](${q});way["natural"="water"](${q});way["natural"="wood"](${q});way["landuse"~"forest|grass|meadow"](${q});way["leisure"~"park|garden"](${q}););out geom;`;

const res = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'gunma-map-prototype/0.1' },
  body: 'data=' + encodeURIComponent(query),
});
if (!res.ok) throw new Error('Overpass 응답 오류: ' + res.status);
const { elements } = await res.json();

// ── 좌표 도구 ───────────────────────────────────────────────
const r6 = (v) => Math.round(v * 1e6) / 1e6;
const pts = (geom) => geom.map((p) => [p.lon, p.lat]);
const round = (line) => line.map(([x, y]) => [r6(x), r6(y)]);
const closed = (l) => l.length > 3 && l[0][0] === l[l.length - 1][0] && l[0][1] === l[l.length - 1][1];
const inBox = ([x, y]) => x >= BOX.w && x <= BOX.e && y >= BOX.s && y <= BOX.n;
const MX = 111320 * Math.cos((36.623 * Math.PI) / 180), MY = 110570; // 도 → 미터
const areaM2 = (r) => {
  let a = 0;
  for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1];
  return (Math.abs(a) / 2) * MX * MY;
};
const centroid = (r) => {
  const n = r.length - 1;
  return [r.slice(0, n).reduce((s, p) => s + p[0], 0) / n, r.slice(0, n).reduce((s, p) => s + p[1], 0) / n];
};

// 다각형을 BOX로 자르기 (Sutherland–Hodgman)
function clipPoly(ringIn) {
  let out = ringIn.slice(0, -1);
  const cutX = (X) => (a, b) => [X, a[1] + ((X - a[0]) / (b[0] - a[0])) * (b[1] - a[1])];
  const cutY = (Y) => (a, b) => [a[0] + ((Y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), Y];
  const edges = [
    [(p) => p[0] >= BOX.w, cutX(BOX.w)], [(p) => p[0] <= BOX.e, cutX(BOX.e)],
    [(p) => p[1] >= BOX.s, cutY(BOX.s)], [(p) => p[1] <= BOX.n, cutY(BOX.n)],
  ];
  for (const [inside, cut] of edges) {
    const src = out;
    out = [];
    for (let i = 0; i < src.length; i++) {
      const a = src[i], b = src[(i + 1) % src.length], ia = inside(a), ib = inside(b);
      if (ia && ib) out.push(b);
      else if (ia) out.push(cut(a, b));
      else if (ib) out.push(cut(a, b), b);
    }
    if (out.length < 3) return null;
  }
  return [...out, out[0]];
}

// 선을 BOX로 자르기 (Liang–Barsky). 여러 조각이 나올 수 있다.
function clipSeg(a, b) {
  let t0 = 0, t1 = 1;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, d] of [[-dx, a[0] - BOX.w], [dx, BOX.e - a[0]], [-dy, a[1] - BOX.s], [dy, BOX.n - a[1]]]) {
    if (p === 0) { if (d < 0) return null; continue; }
    const r = d / p;
    if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  return { a: [a[0] + t0 * dx, a[1] + t0 * dy], b: [a[0] + t1 * dx, a[1] + t1 * dy], cutA: t0 > 0, cutB: t1 < 1 };
}
function clipLine(line) {
  const parts = [];
  let cur = [];
  const flush = () => { if (cur.length > 1) parts.push(cur); cur = []; };
  for (let i = 0; i < line.length - 1; i++) {
    const s = clipSeg(line[i], line[i + 1]);
    if (!s) { flush(); continue; }
    if (!cur.length || s.cutA) { flush(); cur = [s.a]; }
    cur.push(s.b);
    if (s.cutB) flush();
  }
  flush();
  return parts;
}

// 여러 way로 나뉜 바깥 테두리를 이어 붙여 닫힌 고리로 만든다
function stitch(lines) {
  const rings = [], open = lines.map((l) => l.slice());
  while (open.length) {
    let cur = open.shift();
    for (let guard = 0; !closed(cur) && guard < 500; guard++) {
      const end = cur[cur.length - 1];
      const i = open.findIndex((l) => (l[0][0] === end[0] && l[0][1] === end[1]) || (l[l.length - 1][0] === end[0] && l[l.length - 1][1] === end[1]));
      if (i < 0) break;
      let next = open.splice(i, 1)[0];
      if (next[0][0] !== end[0] || next[0][1] !== end[1]) next = next.reverse();
      cur = cur.concat(next.slice(1));
    }
    if (closed(cur)) rings.push(cur);
  }
  return rings;
}

// ── 건물 높이 추정: 층수 태그가 있으면 그것을, 없으면 종류와 바닥 면적으로 ──────────
const TALL = new Set(['hotel', 'apartments', 'commercial', 'retail', 'public', 'civic', 'school', 'hospital', 'office', 'dormitory']);
const LOW = new Set(['shed', 'garage', 'garages', 'roof', 'carport', 'hut', 'greenhouse', 'toilets']);
function height(tags, ring) {
  const h = parseFloat(tags.height);
  if (h > 0) return Math.round(h * 10) / 10;
  const lv = parseFloat(tags['building:levels']);
  if (lv > 0) return Math.round((lv * 3.1 + 1) * 10) / 10;
  if (LOW.has(tags.building)) return 3;
  const a = areaM2(ring);
  if (TALL.has(tags.building) || tags.tourism === 'hotel') return a > 1500 ? 20 : a > 500 ? 15 : 11;
  return a < 50 ? 3.5 : a < 250 ? 6.5 : a < 700 ? 9.5 : a < 1800 ? 14 : 18;
}

const ROAD = {
  2: ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link'],
  1: ['residential', 'unclassified', 'service', 'living_street', 'road'],
  0: ['pedestrian', 'footway', 'path', 'steps', 'track', 'cycleway'],
};
const roadClass = (t) => {
  if (t.area === 'yes' || ['driveway', 'parking_aisle'].includes(t.service)) return -1;
  for (const c of [2, 1, 0]) if (ROAD[c].includes(t.highway)) return c;
  return -1;
};

// ── 변환 ────────────────────────────────────────────────────
const out = { bbox: [BOX.w, BOX.s, BOX.e, BOX.n], fetched: new Date().toISOString().slice(0, 10), buildings: [], roads: [], waterLines: [], waterPolys: [], green: [] };

for (const el of elements) {
  const t = el.tags || {};
  if (t.building) {
    const rings = el.type === 'way' ? [pts(el.geometry)] : stitch((el.members || []).filter((m) => m.type === 'way' && m.role !== 'inner' && m.geometry).map((m) => pts(m.geometry)));
    for (const r of rings) {
      if (!closed(r) || !inBox(centroid(r))) continue; // 건물은 자르지 않고, 중심이 범위 안인 것만 쓴다
      out.buildings.push([height(t, r), round(r)]);
    }
  } else if (el.type !== 'way' || !el.geometry) {
    continue;
  } else if (t.highway) {
    const c = roadClass(t);
    if (c >= 0) for (const part of clipLine(pts(el.geometry))) out.roads.push([c, round(part)]);
  } else if (t.waterway) {
    for (const part of clipLine(pts(el.geometry))) out.waterLines.push(round(part));
  } else {
    const r = pts(el.geometry);
    if (!closed(r)) continue;
    const c = clipPoly(r);
    if (c) (t.natural === 'water' ? out.waterPolys : out.green).push(round(c));
  }
}

const file = new URL('../data/kusatsu_scene.json', import.meta.url);
fs.writeFileSync(file, JSON.stringify(out));
console.log(`건물 ${out.buildings.length} · 도로 ${out.roads.length} · 물길 ${out.waterLines.length + out.waterPolys.length} · 녹지 ${out.green.length} → data/kusatsu_scene.json (${Math.round(fs.statSync(file).size / 1024)} KB)`);
