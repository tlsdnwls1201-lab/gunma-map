// 지도에 쓰는 기준 데이터
// - AREAS : 설문의 '방문 지역' 19곳 (군마현 전역)
// - PLACES: 일정 생성에 쓰는 草津温泉 장소 29곳
//   좌표는 OpenStreetMap 기준. 운영 시간·요금은 프로토타입용 참고값(일부 가정)이라 실제 확인이 필요하다.

export const AREAS = [
  { id: 'kusatsu', name: '草津温泉', ko: '구사쓰 온천', lat: 36.6229, lng: 138.5967 },
  { id: 'ikaho', name: '伊香保温泉', ko: '이카호 온천', lat: 36.4985, lng: 138.9195 },
  { id: 'minakami', name: 'みなかみ', ko: '미나카미', lat: 36.771, lng: 138.97 },
  { id: 'takasaki', name: '高崎', ko: '다카사키', lat: 36.3219, lng: 139.0033 },
  { id: 'tomioka', name: '富岡製糸場', ko: '도미오카 제사장', lat: 36.2553, lng: 138.8878 },
  { id: 'haruna', name: '榛名山・榛名湖', ko: '하루나', lat: 36.4767, lng: 138.878 },
  { id: 'kawaba', name: '川場', ko: '가와바', lat: 36.693, lng: 139.11 },
  { id: 'akagi', name: '赤城山', ko: '아카기산', lat: 36.553, lng: 139.179 },
  { id: 'shima', name: '四万温泉', ko: '시마 온천', lat: 36.688, lng: 138.78 },
  { id: 'maebashi', name: '前橋', ko: '마에바시', lat: 36.3895, lng: 139.0634 },
  { id: 'fukiware', name: '吹割の滝', ko: '후키와레 폭포', lat: 36.706, lng: 139.22 },
  { id: 'oze', name: '尾瀬', ko: '오제', lat: 36.845, lng: 139.248 },
  { id: 'tsumagoi', name: '嬬恋・鬼押出し', ko: '쓰마고이', lat: 36.47, lng: 138.534 },
  { id: 'naganohara', name: '八ッ場', ko: '얀바', lat: 36.556, lng: 138.711 },
  { id: 'kiryu', name: '桐生', ko: '기류', lat: 36.405, lng: 139.331 },
  { id: 'tatebayashi', name: '館林', ko: '다테바야시', lat: 36.244, lng: 139.553 },
  { id: 'usui', name: '碓氷峠', ko: '우스이 고개', lat: 36.36, lng: 138.696 },
  { id: 'manza', name: '万座温泉', ko: '만자 온천', lat: 36.636, lng: 138.509 },
  { id: 'myogi', name: '妙義山', ko: '묘기산', lat: 36.299, lng: 138.76 },
];

// 분류: 이름과 색(범주형 팔레트 고정 순서)
export const CATS = {
  sight: { label: '관광', color: '#257de0' },
  food: { label: '식사', color: '#f47230' },
  onsen: { label: '온천', color: '#00b894' },
  rest: { label: '휴식·카페', color: '#f2a600' },
  hotel: { label: '숙소', color: '#ee7fac' },
  hub: { label: '교통 거점', color: '#555555' },
};

export const TAGS = { nature: '자연·산책', culture: '역사·문화', gourmet: '미식', onsen: '온천 문화', fun: '체험·쇼' };

// '09:00-17:00' 또는 '11:00-15:00,18:00-21:00' → 분 단위 구간 배열
const H = (s) => s.split(',').map((r) => r.split('-').map((x) => { const [h, m] = x.split(':').map(Number); return h * 60 + m; }));
const ALLDAY = H('00:00-24:00');

export const PLACES = [
  // ── 교통 거점 ───────────────────────────────────────────────
  { id: 'terminal', cat: 'hub', name: '草津温泉バスターミナル', ko: '구사쓰온천 버스터미널', lat: 36.6208, lng: 138.59639,
    hours: ALLDAY, hoursText: '버스 운행 시간에 따름', fee: 0, feeText: '—', stay: 0, rating: 0, tags: [],
    desc: 'JR 나가노하라쿠사쓰구치역에서 버스로 약 25분. 도쿄(신주쿠)발 고속버스도 여기에 도착한다. 유바타케까지 걸어서 5분 남짓.' },

  // ── 관광 ───────────────────────────────────────────────────
  { id: 'yubatake', cat: 'sight', name: '湯畑', ko: '유바타케', lat: 36.62293, lng: 138.59674,
    hours: ALLDAY, hoursText: '24시간 (밤에는 조명)', fee: 0, feeText: '무료', stay: 30, rating: 4.9, tags: ['nature', 'culture', 'onsen'],
    desc: '온천가 한가운데에서 매분 약 4,000리터의 온천수가 솟는 구사쓰의 상징. 나무 수로를 따라 흐르는 온천과 유황 김을 바로 앞에서 볼 수 있다.' },
  { id: 'netsunoyu', cat: 'sight', name: '熱乃湯', ko: '네쓰노유 (유모미 쇼)', lat: 36.62273, lng: 138.59632,
    hours: H('09:30-11:00,15:30-17:00'), hoursText: '공연 09:30·10:00·10:30 / 15:30·16:00·16:30', fee: 700, feeText: '¥700', stay: 30, rating: 4.5, tags: ['culture', 'fun'],
    desc: '뜨거운 온천수를 긴 나무판으로 저어 식히는 전통 「유모미」와 춤 공연장. 직접 판을 저어 보는 체험 시간도 있다.' },
  { id: 'sainokawara', cat: 'sight', name: '西の河原公園', ko: '사이노카와라 공원', lat: 36.6242, lng: 138.5901,
    hours: ALLDAY, hoursText: '24시간 (산책로)', fee: 0, feeText: '무료', stay: 40, rating: 4.6, tags: ['nature', 'onsen'],
    desc: '곳곳에서 온천이 솟아 냇물처럼 흐르는 계곡 공원. 족욕탕과 작은 신사를 지나 노천탕까지 산책로가 이어진다.' },
  { id: 'kosenji', cat: 'sight', name: '光泉寺', ko: '고센지', lat: 36.62181, lng: 138.59529,
    hours: H('08:00-17:00'), hoursText: '08:00–17:00 (경내 자유 참배)', fee: 0, feeText: '무료', stay: 20, rating: 4.0, tags: ['culture'],
    desc: '유바타케 옆 돌계단 위의 절. 온천을 지키는 약사여래를 모시며, 계단 위에서 유바타케가 한눈에 내려다보인다.' },
  { id: 'jizo', cat: 'sight', name: '裏草津 地蔵', ko: '우라쿠사쓰 지조', lat: 36.62259, lng: 138.59821,
    hours: ALLDAY, hoursText: '24시간', fee: 0, feeText: '무료', stay: 25, rating: 4.2, tags: ['culture', 'onsen'],
    desc: '유바타케 뒤편 골목의 조용한 구역. 지조 원천과 눈을 씻는 지장보살, 얼굴에 김을 쐬는 「가오유」, 족욕탕이 모여 있다.' },
  { id: 'nettaiken', cat: 'sight', name: '草津熱帯圏', ko: '구사쓰 열대권', lat: 36.62258, lng: 138.60432,
    hours: H('08:30-17:00'), hoursText: '08:30–17:00 (입장 16:30까지)', fee: 1100, feeText: '¥1,100', stay: 60, rating: 4.1, tags: ['fun', 'nature'],
    desc: '온천열로 데우는 돔형 열대 동식물원. 카피바라와 원숭이, 파충류를 가까이서 볼 수 있어 비 오는 날에도 좋다.' },
  { id: 'tsurutaro', cat: 'sight', name: '片岡鶴太郎美術館', ko: '가타오카 쓰루타로 미술관', lat: 36.6241, lng: 138.59252,
    hours: H('08:00-17:00'), hoursText: '08:00–17:00 (입장 16:30까지)', fee: 950, feeText: '¥950', stay: 40, rating: 3.9, tags: ['culture'],
    desc: '배우이자 화가인 가타오카 쓰루타로의 수묵화·도예 작품을 전시한다. 사이노카와라 공원 입구에 있다.' },
  { id: 'saidori', cat: 'sight', name: '西の河原通り', ko: '사이노카와라 거리', lat: 36.62352, lng: 138.5947,
    hours: H('09:00-18:00'), hoursText: '가게마다 다름 (대체로 09:00–18:00)', fee: 0, feeText: '무료 (간식비 별도)', stay: 30, rating: 4.3, tags: ['gourmet', 'fun'],
    desc: '유바타케에서 공원으로 이어지는 상점가. 온천 만주 시식, 온천 달걀, 센베이 가게가 늘어서 먹으며 걷기 좋다.' },

  // ── 온천 ───────────────────────────────────────────────────
  { id: 'otaki', cat: 'onsen', name: '大滝乃湯', ko: '오타키노유', lat: 36.62296, lng: 138.60166,
    hours: H('09:00-21:00'), hoursText: '09:00–21:00 (입장 20:00까지)', fee: 1100, feeText: '¥1,100', stay: 70, rating: 4.6, tags: ['onsen'],
    desc: '온도가 다른 탕을 차례로 옮겨 가며 몸을 익히는 구사쓰 전통 「아와세유」를 체험할 수 있는 대형 당일 온천.' },
  { id: 'goza', cat: 'onsen', name: '御座之湯', ko: '고자노유', lat: 36.62238, lng: 138.59595,
    hours: H('08:00-21:00'), hoursText: '08:00–21:00 (4–11월은 07:00부터)', fee: 800, feeText: '¥800', stay: 50, rating: 4.3, tags: ['onsen', 'culture'],
    desc: '유바타케 바로 앞, 에도 시대 목조 탕을 재현한 당일 온천. 유바타케와 만다이 두 가지 원천을 즐길 수 있다.' },
  { id: 'roten', cat: 'onsen', name: '西の河原露天風呂', ko: '사이노카와라 노천탕', lat: 36.62425, lng: 138.58827,
    hours: H('09:00-20:00'), hoursText: '09:00–20:00 (4–11월은 07:00부터)', fee: 800, feeText: '¥800', stay: 60, rating: 4.7, tags: ['onsen', 'nature'],
    desc: '공원 가장 안쪽 숲에 둘러싸인 대형 노천탕. 계절마다 신록·단풍·설경을 보며 몸을 담근다.' },
  { id: 'shirahata', cat: 'onsen', name: '白旗の湯', ko: '시라하타노유', lat: 36.62258, lng: 138.59627,
    hours: H('05:00-23:00'), hoursText: '05:00–23:00', fee: 0, feeText: '무료 (공동 욕장)', stay: 25, rating: 4.0, tags: ['onsen', 'culture'],
    desc: '유바타케 옆의 무료 공동 욕장. 물이 매우 뜨겁고 씻는 곳이 따로 없어, 주민의 탕을 빌려 쓰는 마음으로 짧게 이용한다.' },

  // ── 식사 ───────────────────────────────────────────────────
  { id: 'mikuniya', cat: 'food', name: '石臼挽蕎麦 三国家', ko: '미쿠니야 (소바)', lat: 36.62365, lng: 138.59547,
    hours: H('11:00-15:00'), hoursText: '11:00–15:00 (소진 시 종료)', fee: 1400, feeText: '1인 약 ¥1,400', stay: 50, rating: 4.5, price: 2, tags: ['gourmet'],
    desc: '맷돌로 간 메밀로 만드는 소바 집. 마이타케 버섯 튀김을 곁들인 소바가 대표 메뉴이고 점심에는 줄이 길다.' },
  { id: 'yasuragi', cat: 'food', name: 'やすらぎ亭', ko: '야스라기테이', lat: 36.62363, lng: 138.59511,
    hours: H('10:30-20:00'), hoursText: '10:30–20:00', fee: 1200, feeText: '1인 약 ¥1,200', stay: 45, rating: 4.0, price: 1, tags: ['gourmet'],
    desc: '소바·우동과 덮밥을 부담 없는 값에 내는 식당. 상점가 한가운데에 있어 점심과 이른 저녁 모두 들르기 쉽다.' },
  { id: 'kamotetsu', cat: 'food', name: '日本蕎麦 鴨鉄', ko: '가모테쓰', lat: 36.6236, lng: 138.59577,
    hours: H('09:00-21:00'), hoursText: '09:00–21:00', fee: 1600, feeText: '1인 약 ¥1,600', stay: 50, rating: 4.2, price: 2, tags: ['gourmet'],
    desc: '오리 육수 소바가 간판인 집. 저녁까지 쉬는 시간 없이 문을 열어 시간 맞추기 편하다.' },
  { id: 'tsukinoi', cat: 'food', name: '月乃井', ko: '쓰키노이', lat: 36.62257, lng: 138.59673,
    hours: H('11:00-15:00,18:00-21:00'), hoursText: '11:00–15:00 / 18:00–21:00', fee: 2200, feeText: '1인 약 ¥2,200', stay: 60, rating: 4.3, price: 2, tags: ['gourmet'],
    desc: '유바타케가 보이는 옛 료칸 건물의 양식 레스토랑. 군마산 고기로 만든 햄버그와 스튜가 인기다.' },
  { id: 'wagyu', cat: 'food', name: '和牛 三国家', ko: '와규 미쿠니야', lat: 36.62363, lng: 138.59552,
    hours: H('11:00-15:00,17:00-20:30'), hoursText: '11:00–15:00 / 17:00–20:30', fee: 4500, feeText: '1인 약 ¥4,500', stay: 70, rating: 4.4, price: 3, tags: ['gourmet'],
    desc: '군마의 브랜드 소고기 「조슈 와규」를 스테이크와 스키야키로 내는 집. 여유 있는 저녁 식사에 어울린다.' },
  { id: 'ichiban', cat: 'food', name: 'らーめん 壱番', ko: '라멘 이치반', lat: 36.62269, lng: 138.59696,
    hours: H('11:00-14:30,18:00-22:00'), hoursText: '11:00–14:30 / 18:00–22:00', fee: 1000, feeText: '1인 약 ¥1,000', stay: 35, rating: 3.8, price: 1, tags: [],
    desc: '유바타케 바로 옆의 라멘 집. 온천 뒤에 가볍고 빠르게 한 끼 하기 좋다.' },

  // ── 휴식·카페 ──────────────────────────────────────────────
  { id: 'kissako', cat: 'rest', name: '喫茶 去', ko: '깃사코', lat: 36.62331, lng: 138.59615,
    hours: H('09:30-17:30'), hoursText: '09:30–17:30', fee: 900, feeText: '1인 약 ¥900', stay: 35, rating: 4.3, tags: ['gourmet'],
    desc: '노포 료칸 나라야가 운영하는 찻집. 사이폰 커피와 수제 케이크로 걷다 지친 다리를 쉬어 간다.' },
  { id: 'tsukinokao', cat: 'rest', name: 'カフェ 月の貌', ko: '카페 쓰키노카오', lat: 36.62302, lng: 138.59833,
    hours: H('09:00-17:00'), hoursText: '09:00–17:00', fee: 900, feeText: '1인 약 ¥900', stay: 35, rating: 4.2, tags: ['gourmet'],
    desc: '우라쿠사쓰 지조 구역의 카페. 큰 창으로 지조 원천의 김을 내려다보며 쉴 수 있다.' },
  { id: 'yukemuri', cat: 'rest', name: '湯けむり亭', ko: '유케무리테이 (족욕)', lat: 36.62288, lng: 138.59684,
    hours: ALLDAY, hoursText: '24시간', fee: 0, feeText: '무료', stay: 20, rating: 4.1, tags: ['onsen'],
    desc: '유바타케 바로 옆 정자형 무료 족욕탕. 수건 한 장만 있으면 유바타케를 보며 발을 담글 수 있다.' },
  { id: 'matsumura', cat: 'rest', name: '松むら饅頭', ko: '마쓰무라 만주', lat: 36.62357, lng: 138.59532,
    hours: H('08:00-17:00'), hoursText: '08:00–17:00 (소진 시 종료)', fee: 300, feeText: '1인 약 ¥300', stay: 15, rating: 4.2, tags: ['gourmet'],
    desc: '흑설탕 반죽의 온천 만주로 이름난 가게. 갓 찐 만주를 하나씩 사서 바로 맛볼 수 있다.' },

  // ── 숙소 (요금은 1인 1박 2식 기준 참고가) ──────────────────────
  { id: 'naraya', cat: 'hotel', name: '奈良屋', ko: '나라야', lat: 36.62339, lng: 138.59608,
    checkin: '14:00', checkout: '10:30', hours: H('14:00-24:00'), hoursText: '체크인 14:00 / 체크아웃 10:30', fee: 33000, feeText: '1인 1박 약 ¥33,000', stay: 20, rating: 4.7, price: 3, tags: ['onsen', 'culture'],
    desc: '유바타케 바로 위에 자리한 1877년 창업 노포 료칸. 구사쓰에서 가장 오래된 시라하타 원천을 끌어 쓴다.' },
  { id: 'ichii', cat: 'hotel', name: 'ホテル一井', ko: '호텔 이치이', lat: 36.62291, lng: 138.59614,
    checkin: '14:00', checkout: '10:00', hours: H('14:00-24:00'), hoursText: '체크인 14:00 / 체크아웃 10:00', fee: 22000, feeText: '1인 1박 약 ¥22,000', stay: 20, rating: 4.2, price: 2, tags: ['onsen'],
    desc: '유바타케 정면의 대형 온천 호텔. 객실과 노천탕에서 유바타케 쪽이 내려다보인다.' },
  { id: 'kusatsuhotel', cat: 'hotel', name: '草津ホテル', ko: '구사쓰 호텔', lat: 36.62425, lng: 138.59278,
    checkin: '14:00', checkout: '10:00', hours: H('14:00-24:00'), hoursText: '체크인 14:00 / 체크아웃 10:00', fee: 24000, feeText: '1인 1박 약 ¥24,000', stay: 20, rating: 4.4, price: 2, tags: ['onsen', 'culture'],
    desc: '사이노카와라 공원 입구의 다이쇼 시대 목조 료칸. 조용한 숲길 쪽에 있어 공원 산책과 묶기 좋다.' },
  { id: 'ohruri', cat: 'hotel', name: 'ホテルおおるり', ko: '호텔 오루리', lat: 36.62401, lng: 138.59423,
    checkin: '15:00', checkout: '10:00', hours: H('15:00-24:00'), hoursText: '체크인 15:00 / 체크아웃 10:00', fee: 9500, feeText: '1인 1박 약 ¥9,500', stay: 20, rating: 3.6, price: 1, tags: [],
    desc: '상점가 뒤편의 실속형 온천 호텔. 뷔페식 식사가 포함된 저렴한 요금이 장점이다.' },
  { id: 'village', cat: 'hotel', name: 'ホテルヴィレッジ', ko: '호텔 빌리지', lat: 36.6271, lng: 138.60432,
    checkin: '15:00', checkout: '11:00', hours: H('15:00-24:00'), hoursText: '체크인 15:00 / 체크아웃 11:00', fee: 17000, feeText: '1인 1박 약 ¥17,000', stay: 20, rating: 4.0, price: 2, tags: ['nature'],
    desc: '온천가에서 조금 떨어진 숲속 리조트 호텔. 넓은 대욕장과 온천 수영장이 있고 중심가까지는 버스나 택시를 탄다.' },
];
