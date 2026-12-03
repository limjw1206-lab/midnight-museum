/* =====================================================================
   Musée de Minuit · 한밤의 미술관 — main.js
   ---------------------------------------------------------------------
   데이터 출처
   · 1순위: The Cleveland Museum of Art Open Access API (인증키 불필요, CC0 이미지)
   · 2순위: The Metropolitan Museum of Art API (1순위가 실패하면 자동 전환)

   목차
   1. 설정 & 공통 함수        2. 입장 인트로 (setTimeout)
   3. 헤더: 시계·조명·메뉴     4. API 통신 (fetch · async/await · JSON · try/catch)
   5. 그랜드 홀 슬라이드쇼 (setInterval / clearInterval)
   6. 소장품 전시실 (DOM 생성)  7. 나의 컬렉션 (classList.toggle)
   8. 라이트박스              9. 관람 예약 폼 (유효성 검사)
   9-2. 한밤의 아틀리에 (쉬운 그리기 · 선물 포장)
   10. 스크롤 연출             11. 시작
   ===================================================================== */

/* ---------- 1. 설정 & 공통 함수 ---------- */
const CMA_API = 'https://openaccess-api.clevelandart.org/api/artworks/';
const CMA_FIELDS = 'id,title,creation_date,technique,measurements,culture,creators,images,wall_description';
const MET_API = 'https://collectionapi.metmuseum.org/public/collection/v1';
const SLIDE_MS = 4000;      // 그랜드 홀 자동 전환 간격 (4초)
const INTRO_MS = 1600;      // 인트로 커튼이 열리기까지 걸리는 시간
const HALL_COUNT = 12;      // 그랜드 홀에 걸 걸작 수

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

// 요소를 간단히 만드는 도우미 함수
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// 이미지가 깨졌을 때 보여줄 대체 그림 (SVG)
const BROKEN_IMG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><rect width="400" height="500" fill="#1f1712"/>' +
  '<text x="200" y="250" fill="#d6b46f" font-family="serif" font-size="22" text-anchor="middle">이미지 준비 중</text></svg>'
);

function altText(art) {
  return `${art.artist}의 작품 「${art.title}」`;
}

/* ---------- 2. 입장 인트로 (U4: setTimeout) ---------- */
const intro = $('#intro');
document.body.style.overflow = 'hidden';

function openIntro() {
  if (intro.classList.contains('intro--open')) return;
  intro.classList.add('intro--open');
  document.body.style.overflow = '';
}

// 페이지가 열리고 2.4초 뒤 커튼이 자동으로 열림
setTimeout(openIntro, INTRO_MS);
$('#introSkip').addEventListener('click', openIntro);

/* ---------- 3. 헤더: 시계 · 조명 · 메뉴 ---------- */
// 실시간 시계 (1초마다 갱신)
const clock = $('#clock');
function tick() {
  const now = new Date();
  clock.textContent = [now.getHours(), now.getMinutes(), now.getSeconds()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}
tick();
setInterval(tick, 1000);

// 조명 켜기 / 끄기 (U3: classList.toggle)
const themeBtn = $('#themeBtn');
themeBtn.addEventListener('click', () => {
  const isLight = document.body.classList.toggle('page--light');
  $('#themeLabel').textContent = isLight ? '조명 끄기' : '조명 켜기';
  themeBtn.querySelector('.header__light-icon').textContent = isLight ? '☾' : '☀';
  themeBtn.setAttribute('aria-pressed', String(isLight));
});

// 모바일 햄버거 메뉴 (U3: classList.toggle)
const menuBtn = $('#menuBtn');
const navList = $('#navList');
menuBtn.addEventListener('click', () => {
  const isOpen = navList.classList.toggle('nav__list--open');
  menuBtn.classList.toggle('burger--open', isOpen);
  menuBtn.setAttribute('aria-expanded', String(isOpen));
  menuBtn.setAttribute('aria-label', isOpen ? '메뉴 닫기' : '메뉴 열기');
});
navList.addEventListener('click', (e) => {
  if (!e.target.closest('.nav__link')) return;
  navList.classList.remove('nav__list--open');
  menuBtn.classList.remove('burger--open');
  menuBtn.setAttribute('aria-expanded', 'false');
});

// 스크롤하면 헤더에 그림자
const header = $('#header');
window.addEventListener('scroll', () => {
  header.classList.toggle('header--scrolled', window.scrollY > 20);
}, { passive: true });

/* ---------- 4. API 통신 (D1 fetch · D2 async/await · D3 JSON) ---------- */
async function getJSON(url) {
  const response = await fetch(url);                       // D1
  if (!response.ok) throw new Error(`서버 응답 오류 (${response.status})`);
  return await response.json();                            // D3: JSON 글자 → JS 객체
}

// 클리블랜드 미술관 데이터를 공통 모양으로 정리
function fromCMA(item) {
  const creator = (item.creators && item.creators[0]) || {};
  const artistFull = creator.description || '작자 미상';          // 예: "Claude Monet (French, 1840–1926)"
  const web = item.images?.web?.url;
  return {
    id: `cma-${item.id}`,
    source: 'The Cleveland Museum of Art',
    title: item.title || '제목 미상',
    artist: artistFull.split(' (')[0],
    artistDisplay: artistFull.replace(' (', '\n('),
    date: item.creation_date || '연도 미상',
    medium: item.technique || '정보 없음',
    dimensions: item.measurements || '정보 없음',
    place: item.culture || '정보 없음',
    note: item.wall_description || '',
    thumb: web,
    image: web,
    large: item.images?.print?.url || web,
  };
}

// 메트로폴리탄 미술관 데이터를 공통 모양으로 정리
function fromMet(item) {
  return {
    id: `met-${item.objectID}`,
    source: 'The Metropolitan Museum of Art',
    title: item.title || '제목 미상',
    artist: item.artistDisplayName || '작자 미상',
    artistDisplay: [item.artistDisplayName, item.artistDisplayBio].filter(Boolean).join('\n') || '작자 미상',
    date: item.objectDate || '연도 미상',
    medium: item.medium || '정보 없음',
    dimensions: item.dimensions || '정보 없음',
    place: item.country || item.culture || '정보 없음',
    thumb: item.primaryImageSmall,
    image: item.primaryImageSmall,
    large: item.primaryImage || item.primaryImageSmall,
  };
}

// 배열을 무작위로 섞기 (방문할 때마다 다른 걸작이 걸리도록)
function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// [클리블랜드] 미술관이 직접 고른 하이라이트 명화 가져오기
async function cmaHighlights() {
  const params = new URLSearchParams({
    highlight: '1', type: 'Painting', has_image: '1', cc0: '1', limit: '30', fields: CMA_FIELDS,
  });
  const json = await getJSON(`${CMA_API}?${params}`);
  const list = json.data.filter((item) => item.images?.web?.url).map(fromCMA);
  return shuffle(list).slice(0, HALL_COUNT);
}

// [클리블랜드] 검색어로 가져오기
async function cmaSearch(query) {
  const params = new URLSearchParams({ q: query, has_image: '1', cc0: '1', limit: '24', fields: CMA_FIELDS });
  const json = await getJSON(`${CMA_API}?${params}`);
  const withImage = json.data.filter((item) => item.images?.web?.url).map(fromCMA);

  // 작가 이름으로 검색했다면 그 작가의 작품을 우선
  const lastName = query.split(' ').pop().toLowerCase();
  const byArtist = withImage.filter((art) => art.artist.toLowerCase().includes(lastName));
  const list = byArtist.length >= 4 ? byArtist : withImage;
  return list.slice(0, 12);
}

// [메트로폴리탄] 검색어로 가져오기 (예비 경로)
async function metSearch(query) {
  const search = await getJSON(`${MET_API}/search?hasImages=true&q=${encodeURIComponent(query)}`);
  const ids = (search.objectIDs || []).slice(0, 24);
  const results = await Promise.allSettled(ids.map((id) => getJSON(`${MET_API}/objects/${id}`)));
  return results
    .filter((r) => r.status === 'fulfilled' && r.value.isPublicDomain && r.value.primaryImageSmall)
    .map((r) => fromMet(r.value))
    .slice(0, 12);
}

// 1순위 → 실패하면 2순위로 자동 전환
async function loadWithFallback(primary, backup) {
  try {
    const list = await primary();
    if (list.length > 0) return list;
    throw new Error('결과 없음');
  } catch (firstError) {
    console.warn('1순위(클리블랜드) API 실패, 메트로폴리탄 미술관으로 전환합니다:', firstError.message);
    return await backup();
  }
}

/* ---------- 5. 그랜드 홀 슬라이드쇼 (U5 setInterval · U6 clearInterval) ---------- */
const hero = {
  list: [],
  index: 0,
  timer: null,
  playing: true,
  layers: [$('#slideA'), $('#slideB')],
  front: 0,
};
const playBtn = $('#playBtn');
const progressBar = $('#progressBar');
const thumbs = $('#thumbs');
document.documentElement.style.setProperty('--slide-ms', `${SLIDE_MS}ms`);

async function loadHall() {
  try {
    hero.list = await loadWithFallback(
      () => cmaHighlights(),
      () => metSearch('impressionism painting')
    );
    $('#slideTotal').textContent = String(hero.list.length).padStart(2, '0');
    $('#statCount').textContent = `${hero.list.length}점`;
    renderThumbs();
    showSlide(0);
    renderMusePicks();
    startAuto();
  } catch (error) {
    console.error(error);
    $('#slideLoading').textContent = '작품을 불러오지 못했어요 · 인터넷 연결을 확인해 주세요';
    $('#slideTitle').textContent = '전시 준비 중';
  }
}

function renderThumbs() {
  thumbs.innerHTML = '';
  hero.list.forEach((art, i) => {
    const li = el('li');
    const btn = el('button', 'thumbs__btn');
    btn.type = 'button';
    btn.setAttribute('aria-label', `${i + 1}번째 작품 「${art.title}」 보기`);
    const img = el('img');
    img.src = art.thumb;
    img.alt = '';
    img.loading = 'lazy';
    btn.append(img);
    btn.addEventListener('click', () => { showSlide(i); restartAuto(); });
    li.append(btn);
    thumbs.append(li);
  });
}

function showSlide(i) {
  if (hero.list.length === 0) return;
  hero.index = (i + hero.list.length) % hero.list.length;
  const art = hero.list[hero.index];

  // 뒤쪽 레이어에 미리 그림을 불러온 뒤 교차 페이드
  const back = hero.layers[1 - hero.front];
  const front = hero.layers[hero.front];
  back.onload = () => {
    $('#slideLoading').hidden = true;
    back.classList.add('frame__img--active');
    front.classList.remove('frame__img--active');
    hero.front = 1 - hero.front;
  };
  back.onerror = () => { back.src = BROKEN_IMG; };
  back.src = art.image;   // 성능 개선: 슬라이드쇼는 웹용 크기, 큰 원본은 라이트박스에서만
  back.alt = altText(art);

  $('#slideIndex').textContent = String(hero.index + 1).padStart(2, '0');
  $('#slideTitle').textContent = art.title;
  $('#slideArtist').textContent = art.artist;
  $('#slideMeta').textContent = `${art.date} · ${art.medium}`;

  thumbs.querySelectorAll('.thumbs__btn').forEach((btn, n) => {
    btn.classList.toggle('thumbs__btn--active', n === hero.index);
  });
  restartProgress();
}

function restartProgress() {
  progressBar.classList.remove('progress__bar--run');
  void progressBar.offsetWidth;               // 애니메이션을 처음부터 다시 시작
  if (hero.playing) progressBar.classList.add('progress__bar--run');
}

function startAuto() {
  clearInterval(hero.timer);
  hero.timer = setInterval(() => showSlide(hero.index + 1), SLIDE_MS);   // U5
}

function stopAuto() {
  clearInterval(hero.timer);                                             // U6
  hero.timer = null;
  progressBar.classList.remove('progress__bar--run');
}

function restartAuto() {
  if (hero.playing) startAuto();
}

playBtn.addEventListener('click', () => {
  hero.playing = !hero.playing;
  if (hero.playing) {
    playBtn.textContent = '❚❚ 자동 감상 멈춤';
    startAuto();
    restartProgress();
  } else {
    playBtn.textContent = '▶ 자동 감상 시작';
    stopAuto();
  }
  playBtn.setAttribute('aria-pressed', String(hero.playing));
});
$('#prevBtn').addEventListener('click', () => { showSlide(hero.index - 1); restartAuto(); });
$('#nextBtn').addEventListener('click', () => { showSlide(hero.index + 1); restartAuto(); });

// 액자를 클릭하면 크게 보기
$('.frame__canvas').addEventListener('click', () => {
  if (hero.list.length) openLightbox(hero.list, hero.index);
});

// 마우스를 따라다니는 손전등 효과
const hall = $('#hall');
hall.addEventListener('mousemove', (e) => {
  const rect = hall.getBoundingClientRect();
  hall.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  hall.style.setProperty('--my', `${e.clientY - rect.top}px`);
});

/* ---------- 6. 소장품 전시실 (D4 DOM 생성 · D5 오류 처리) ---------- */
const grid = $('#galleryGrid');
const galleryStatus = $("#galleryStatus");
const roomBtns = $$('.rooms__btn');
let galleryList = [];

async function loadGallery(query, label) {
  showSkeleton();
  galleryStatus.classList.remove('collection__status--error');
  galleryStatus.textContent = `${label} 작품을 수장고에서 꺼내오는 중입니다…`;

  try {                                                                  // D5
    galleryList = await loadWithFallback(                                // D2
      () => cmaSearch(query),
      () => metSearch(query)
    );
    if (galleryList.length === 0) throw new Error('작품을 찾지 못했어요');
    renderWall(galleryList);
    galleryStatus.textContent = `${label} · ${galleryList.length}점의 작품이 걸렸습니다 (출처: ${galleryList[0].source})`;
  } catch (error) {
    console.error(error);
    grid.innerHTML = '';
    galleryStatus.classList.add('collection__status--error');
    galleryStatus.textContent = `작품을 불러오지 못했어요. 인터넷 연결을 확인해 주세요. (${error.message})`;
    const retry = el('button', 'btn btn--outline btn--sm collection__retry', '다시 시도');
    retry.type = 'button';
    retry.addEventListener('click', () => loadGallery(query, label));
    galleryStatus.append(retry);
  }
}

function showSkeleton() {
  grid.innerHTML = '';
  for (let i = 0; i < 6; i++) {
    const li = el('li', 'art art--skeleton');
    li.setAttribute('aria-hidden', 'true');
    li.innerHTML = '<div class="art__frame"><div class="art__mat"><div class="art__canvas"></div></div></div><div class="art__plaque"></div>';
    grid.append(li);
  }
}

// 가져온 작품 배열을 반복문으로 카드(li)로 만들어 벽에 걸기 → D4
function renderWall(list) {
  grid.innerHTML = '';
  list.forEach((art, i) => {
    const li = el('li', 'art');
    li.style.animationDelay = `${i * 0.08}s`;

    const open = el('button', 'art__open');
    open.type = 'button';
    open.setAttribute('aria-label', `「${art.title}」 크게 보기`);

    const frame = el('div', 'art__frame');
    const mat = el('div', 'art__mat');
    const canvas = el('div', 'art__canvas');
    const img = el('img', 'art__img');
    img.src = art.image;
    img.alt = altText(art);                                              // A3
    img.loading = 'lazy';
    img.addEventListener('error', () => { img.src = BROKEN_IMG; img.classList.add('art__img--broken'); }, { once: true });
    canvas.append(img);
    mat.append(canvas);
    frame.append(mat);
    open.append(frame);
    open.addEventListener('click', () => openLightbox(list, i));

    const plaque = el('div', 'art__plaque');
    plaque.append(
      el('h3', 'art__title', art.title),
      el('p', 'art__meta', `${art.artist} · ${art.date}`),
      makeFavButton(art)
    );

    li.append(open, plaque);
    grid.append(li);
  });
}

// 전시관 버튼
roomBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    roomBtns.forEach((b) => b.classList.remove('rooms__btn--active'));
    btn.classList.add('rooms__btn--active');
    loadGallery(btn.dataset.query, btn.firstChild.textContent.trim());
  });
});

// 작품 검색 (U7: 빈 값 검사)
const searchForm = $('#searchForm');
const searchInput = $('#searchInput');
const searchError = $('#searchError');
searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = searchInput.value.trim();
  let msg = '';
  if (q === '') msg = '검색어를 입력해 주세요.';
  else if (q.length < 2) msg = '두 글자 이상 입력해 주세요.';

  searchError.textContent = msg;
  searchInput.classList.toggle('search__input--invalid', msg !== '');
  searchInput.setAttribute('aria-invalid', String(msg !== ''));
  if (msg) { searchInput.focus(); return; }

  roomBtns.forEach((b) => b.classList.remove('rooms__btn--active'));
  loadGallery(q, `“${q}” 검색 결과`);
});

/* ---------- 7. 나의 컬렉션 (U3: classList.toggle) ---------- */
const FAV_KEY = 'musee-de-minuit-favorites';
let favorites = [];
try { favorites = JSON.parse(localStorage.getItem(FAV_KEY)) || []; } catch { favorites = []; }

const isFav = (art) => favorites.some((f) => f.id === art.id);

function saveFavorites() {
  try { localStorage.setItem(FAV_KEY, JSON.stringify(favorites)); } catch { /* 저장 불가 환경은 무시 */ }
}

function toggleFavorite(art) {
  if (isFav(art)) favorites = favorites.filter((f) => f.id !== art.id);
  else favorites.unshift(art);
  saveFavorites();
  renderMine();
  syncFavButtons();
  const badge = $('#favBadge');
  badge.classList.remove('nav__badge--bump');
  void badge.offsetWidth;
  badge.classList.add('nav__badge--bump');
}

function makeFavButton(art) {
  const btn = el('button', 'art__fav');
  btn.type = 'button';
  btn.dataset.id = art.id;
  btn.addEventListener('click', () => toggleFavorite(art));
  paintFav(btn, isFav(art), art);
  return btn;
}

function paintFav(btn, on, art) {
  btn.classList.toggle('art__fav--on', on);
  btn.textContent = on ? '♥' : '♡';
  btn.setAttribute('aria-pressed', String(on));
  btn.setAttribute('aria-label', `「${art.title}」 ${on ? '컬렉션에서 빼기' : '컬렉션에 담기'}`);
}

function syncFavButtons() {
  $$('.art__fav').forEach((btn) => {
    const art = galleryList.find((a) => a.id === btn.dataset.id);
    if (art) paintFav(btn, isFav(art), art);
  });
  if (lb.list.length) paintLightboxFav();
}

function renderMine() {
  const list = $('#mineList');
  list.innerHTML = '';
  $('#mineEmpty').hidden = favorites.length > 0;
  if (typeof renderMusePicks === 'function' && hero.list) renderMusePicks();
  $('#favBadge').textContent = favorites.length;

  favorites.forEach((art, i) => {
    const li = el('li', 'mine__item');
    const btn = el('button', 'mine__btn');
    btn.type = 'button';
    btn.setAttribute('aria-label', `「${art.title}」 크게 보기`);
    const img = el('img');
    img.src = art.thumb;
    img.alt = altText(art);
    img.loading = 'lazy';
    btn.append(img);
    btn.addEventListener('click', () => openLightbox(favorites, i));

    const remove = el('button', 'mine__remove', '컬렉션에서 빼기');
    remove.type = 'button';
    remove.addEventListener('click', () => toggleFavorite(art));

    li.append(btn, el('p', 'mine__name', art.title), remove);
    list.append(li);
  });
}

/* ---------- 8. 라이트박스 (작품 상세) ---------- */
const lightbox = $('#lightbox');
const lbImg = $('#lbImg');
const lbFav = $('#lbFav');
const lb = { list: [], index: 0, lastFocus: null };

function openLightbox(list, index) {
  lb.list = list;
  lb.lastFocus = document.activeElement;
  lightbox.hidden = false;
  document.body.style.overflow = 'hidden';
  if (hero.playing) stopAuto();               // 감상 중에는 슬라이드쇼 일시정지
  showLightbox(index);
  lightbox.querySelector('.lightbox__close').focus();
}

function showLightbox(index) {
  lb.index = (index + lb.list.length) % lb.list.length;
  const art = lb.list[lb.index];
  lbImg.classList.remove('lightbox__img--zoom');
  lbImg.src = art.large;
  lbImg.alt = altText(art);
  lbImg.onerror = () => { lbImg.src = art.image; lbImg.onerror = null; };
  $('#lbSource').textContent = art.source;
  $('#lbTitle').textContent = art.title;
  $('#lbArtist').textContent = art.artistDisplay;
  const note = $('#lbNote');
  note.textContent = (art.note || '').replace(/<[^>]+>/g, '');   // 큐레이터 설명 (HTML 태그 제거)
  note.hidden = note.textContent === '';
  $('#lbDate').textContent = art.date;
  $('#lbMedium').textContent = art.medium;
  $('#lbDim').textContent = art.dimensions;
  $('#lbPlace').textContent = art.place;
  $('#lbDraw').hidden = Boolean(art.visitor);
  paintLightboxFav();
}

function paintLightboxFav() {
  const on = isFav(lb.list[lb.index]);
  lbFav.textContent = on ? '♥ 컬렉션에 담김' : '♡ 컬렉션에 담기';
  lbFav.setAttribute('aria-pressed', String(on));
}

function closeLightbox() {
  lightbox.hidden = true;
  document.body.style.overflow = '';
  if (hero.playing) { startAuto(); restartProgress(); }
  if (lb.lastFocus) lb.lastFocus.focus();
}

lbImg.addEventListener('click', () => lbImg.classList.toggle('lightbox__img--zoom'));   // 확대 토글
lbFav.addEventListener('click', () => {
  const art = lb.list[lb.index];
  const wasMine = lb.list === favorites;
  toggleFavorite(art);
  if (wasMine) {                     // 나의 컬렉션에서 열었다면 목록이 바뀌므로 갱신
    lb.list = favorites;
    if (favorites.length === 0) { closeLightbox(); return; }
    showLightbox(Math.min(lb.index, favorites.length - 1));
  }
});
$('#lbPrev').addEventListener('click', () => showLightbox(lb.index - 1));
$('#lbNext').addEventListener('click', () => showLightbox(lb.index + 1));
lightbox.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeLightbox(); });
document.addEventListener('keydown', (e) => {
  if (lightbox.hidden) return;
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'ArrowLeft') showLightbox(lb.index - 1);
  if (e.key === 'ArrowRight') showLightbox(lb.index + 1);
});

/* ---------- 9. 관람 예약 폼 (U7 유효성 검사 + U4 setTimeout) ---------- */
const ticketForm = $('#ticketForm');
const ticketZone = $('#ticketZone');
const ticketSubmit = $('#ticketSubmit');
const today = new Date();
const todayStr = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
$('#tDate').min = todayStr;

const rules = [
  { id: 'tName', check: (v) => (v ? '' : '관람객 이름을 입력해 주세요.') },
  { id: 'tEmail', check: (v) => (!v ? '이메일을 입력해 주세요.' : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : '이메일 형식이 올바르지 않아요. (예: name@example.com)') },
  { id: 'tDate', check: (v) => (!v ? '관람일을 선택해 주세요.' : v < todayStr ? '오늘 이후 날짜를 선택해 주세요.' : '') },
  { id: 'tTime', check: (v) => (v ? '' : '입장 시간을 선택해 주세요.') },
  { id: 'tCount', check: (v) => (!v ? '인원을 입력해 주세요.' : v < 1 || v > 6 ? '인원은 1~6명까지 예약할 수 있어요.' : '') },
  { id: 'tAgree', check: (_, input) => (input.checked ? '' : '관람 수칙에 동의해 주세요.') },
];

function validate(rule) {
  const input = $(`#${rule.id}`);
  const value = input.type === 'number' ? Number(input.value || 0) || '' : input.value.trim();
  const msg = rule.check(value, input);
  $(`#${rule.id}Error`).textContent = msg;
  input.classList.toggle('form__input--invalid', msg !== '');
  input.setAttribute('aria-invalid', String(msg !== ''));
  input.setAttribute('aria-describedby', `${rule.id}Error`);
  return msg === '';
}

// 한 번 틀린 칸은 고치는 즉시 다시 검사
rules.forEach((rule) => {
  const input = $(`#${rule.id}`);
  input.addEventListener(input.type === 'checkbox' || input.tagName === 'SELECT' ? 'change' : 'input', () => {
    if (input.getAttribute('aria-invalid') === 'true') validate(rule);
  });
});

ticketForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const results = rules.map(validate);
  const firstBad = rules.find((_, i) => !results[i]);
  if (firstBad) { $(`#${firstBad.id}`).focus(); return; }

  const data = {
    name: $('#tName').value.trim(),
    date: $('#tDate').value,
    time: $('#tTime').value,
    count: $('#tCount').value,
  };

  // 발권 중 연출 → 1.6초 뒤 티켓 출력 (U4)
  ticketSubmit.disabled = true;
  ticketSubmit.textContent = '발권 중…';
  ticketZone.innerHTML = '<div class="ticket-zone__empty ticket-zone__empty--printing"><span class="ticket-zone__icon" aria-hidden="true">🖨</span><p>입장권을 인쇄하고 있습니다</p></div>';

  setTimeout(() => {
    printTicket(data);
    ticketSubmit.disabled = false;
    ticketSubmit.textContent = '입장권 다시 발권하기';
    ticketForm.reset();
    $('#tCount').value = 1;
  }, 1600);
});

function printTicket({ name, date, time, count }) {
  const mine = visitorWorks[0];                      // 내가 그린 작품이 있으면 티켓 표지로
  const art = mine || hero.list[hero.index] || galleryList[0];
  const no = `MM-${date.replaceAll('-', '').slice(2)}-${Math.floor(1000 + Math.random() * 9000)}`;
  const [y, m, d] = date.split('-');

  const ticket = el('article', 'ticket');
  ticket.setAttribute('aria-label', '발권된 입장권');

  const artBox = el('div', mine ? 'ticket__art ticket__art--mine' : 'ticket__art');
  if (art) {
    const img = el('img');
    img.src = art.image;
    img.alt = altText(art);
    artBox.append(img);
  }

  const body = el('div', 'ticket__body');
  const dl = el('dl', 'ticket__dl');
  [['관람객', name], ['관람일', `${y}. ${m}. ${d}.`], ['입장', time], ['인원', `${count}명`]].forEach(([k, v]) => {
    const wrap = el('div');
    wrap.append(el('dt', '', k), el('dd', '', v));
    dl.append(wrap);
  });
  body.append(
    el('p', 'ticket__brand', 'Musée de Minuit · Admit One'),
    el('p', 'ticket__title', art ? art.title : '한밤의 미술관'),
    dl,
    el('p', 'ticket__note', mine ? `표지 작품 — ${mine.artist} 작가의 「${mine.title}」` : art ? `오늘의 표지 작품 — ${art.artist}` : '플래시 촬영 금지 · 작품에 손대지 마세요')
  );

  const stub = el('div', 'ticket__stub');
  stub.append(el('span', 'ticket__no', no), el('span', 'ticket__barcode'));

  ticket.append(artBox, body, stub);
  ticketZone.innerHTML = '';
  ticketZone.append(ticket);
}

/* ---------- 9-2. 한밤의 아틀리에: 누구나 쉽게 그리는 명화 (체험) ---------- */
const paint = $('#paint');
const ctx = paint.getContext('2d');
const paintBg = $('#paintBg');
const bgCtx = paintBg.getContext('2d');
const underImg = $('#underImg');
const easelEmpty = $('#easelEmpty');
const brushBtns = $$('.tools__brush');
const symBtns = $$('.tools__sym');
const paletteList = $('#palette');
const colorPicker = $('#colorPicker');
const sizeRange = $('#sizeRange');
const traceToggle = $('#traceToggle');
const traceRange = $('#traceRange');
const W = paint.width;
const H = paint.height;

const studio = {
  tool: 'water',
  stamp: 'star',
  sym: 'none',      // none | mirror | kaleido
  bg: 'paper',
  color: '#2b4c7e',
  size: 18,
  drawing: false,
  last: null,       // 손떨림 보정된 마지막 위치
  lastStamp: null,  // 마지막으로 스탬프를 찍은 위치
  strokes: 0,
  history: [],
  muse: null,
};

/* --- 화가별 팔레트 --- */
const PALETTES = [
  { key: 'monet', name: '모네의 팔레트', colors: ['#3d6b8c', '#7fa7c9', '#a8c69f', '#5b8a5a', '#e7b7c8', '#f3e3b0'] },
  { key: 'gogh', name: '반 고흐의 팔레트', colors: ['#1f3a7a', '#3f6fb5', '#f2c230', '#e98b2a', '#5d8a3a', '#2b2b2b'] },
  { key: 'renoir', name: '르누아르의 팔레트', colors: ['#e8a6a0', '#f4d1b8', '#7aa0c4', '#4f7d5c', '#c2563d', '#fff2dc'] },
  { key: 'degas', name: '드가의 팔레트', colors: ['#e6c8d3', '#9fb6c9', '#c79a5d', '#5c6b74', '#f5ead6', '#2e2a28'] },
  { key: 'hokusai', name: '호쿠사이의 팔레트', colors: ['#1d3e6e', '#5b88b5', '#e8e1cf', '#c1453a', '#2b2b2b', '#8aa6b8'] },
  { key: 'zanne', name: '세잔의 팔레트', colors: ['#6b8f4e', '#c9763a', '#d7b46a', '#4d6d8a', '#8c4a2f', '#efe2c4'] },
  { key: 'seurat', name: '쇠라의 팔레트', colors: ['#3f7fb3', '#7cb06a', '#f0d27a', '#e48a5d', '#b9d4e6', '#f6f1e0'] },
];
const NIGHT_PALETTE = { name: '한밤의 팔레트', colors: ['#f3dca0', '#ffffff', '#e7b7c8', '#7fa7c9', '#b3263a', '#1b1b2f'] };

function paletteFor(art) {
  const artist = (art?.artist || '').toLowerCase();
  return PALETTES.find((p) => artist.includes(p.key)) || NIGHT_PALETTE;
}

function renderPalette(palette) {
  $('#paletteName').textContent = palette.name;
  paletteList.innerHTML = '';
  palette.colors.forEach((color, i) => {
    const li = el('li');
    const btn = el('button', 'palette__swatch');
    btn.type = 'button';
    btn.style.background = color;
    btn.dataset.color = color;
    btn.setAttribute('aria-label', `색상 ${color}`);
    btn.addEventListener('click', () => setColor(color));
    li.append(btn);
    paletteList.append(li);
    if (i === 0) setColor(color);
  });
}

function setColor(color) {
  studio.color = color;
  colorPicker.value = color;
  paletteList.querySelectorAll('.palette__swatch').forEach((sw) => {
    sw.classList.toggle('palette__swatch--active', sw.dataset.color === color);
  });
  if (studio.tool === 'eraser') selectTool('water');
}

/* --- 배경 한 번에 칠하기 --- */
// 매번 같은 무늬가 나오도록 하는 간단한 난수 생성기
function seeded(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

const BACKGROUNDS = [
  { key: 'paper', name: '크림 종이', chip: '#f7f1e4' },
  { key: 'pond', name: '모네의 연못', chip: 'linear-gradient(160deg,#a9c9c0,#5f8f8a 55%,#b7a6c9)' },
  { key: 'starry', name: '별이 빛나는 밤', chip: 'radial-gradient(circle at 70% 30%,#f2c230 0 8%,transparent 9%),linear-gradient(180deg,#0f1f4d,#2c4f8f)' },
  { key: 'sunset', name: '노을', chip: 'linear-gradient(180deg,#5b3a7a,#e0697a 50%,#f6b46b)' },
  { key: 'sea', name: '바다', chip: 'linear-gradient(180deg,#bfe0f0 0 45%,#2f6f9f 46%,#173f63)' },
  { key: 'dawn', name: '새벽 안개', chip: 'linear-gradient(180deg,#d9d2ec,#f7d9c4)' },
];

function drawBackground(c, w, h, key) {
  const sx = w / W;
  c.save();
  c.globalCompositeOperation = 'source-over';
  const lin = (stops, x0 = 0, y0 = 0, x1 = 0, y1 = h) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([o, col]) => g.addColorStop(o, col));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  };
  const rand = seeded(7);

  if (key === 'pond') {
    lin([[0, '#b9d6cc'], [0.5, '#6d9c94'], [1, '#9e93bd']], 0, 0, w, h);
    for (let i = 0; i < 14; i++) {                       // 연잎
      const x = rand() * w, y = h * 0.35 + rand() * h * 0.6, r = (30 + rand() * 50) * sx;
      c.fillStyle = `rgba(${70 + rand() * 40}, ${120 + rand() * 40}, ${80 + rand() * 30}, 0.55)`;
      c.beginPath();
      c.ellipse(x, y, r, r * 0.45, 0, 0.2, Math.PI * 2 - 0.2);
      c.lineTo(x, y);
      c.fill();
    }
  } else if (key === 'starry') {
    lin([[0, '#0c1a45'], [1, '#2c4f8f']]);
    c.lineCap = 'round';
    for (let i = 0; i < 7; i++) {                        // 고흐풍 소용돌이 바람
      const x = rand() * w, y = rand() * h * 0.6, r = (50 + rand() * 90) * sx, start = rand() * 6;
      for (let k = 0; k < 4; k++) {
        c.strokeStyle = k % 2 ? 'rgba(150, 190, 255, 0.28)' : 'rgba(230, 240, 255, 0.18)';
        c.lineWidth = (12 - k * 2) * sx;
        c.beginPath();
        c.arc(x, y, r - k * 16 * sx, start + k * 0.4, start + 3.6 + k * 0.3);
        c.stroke();
      }
    }
    for (let i = 0; i < 40; i++) {                       // 별
      const x = rand() * w, y = rand() * h * 0.75, r = (2 + rand() * 4) * sx;
      c.fillStyle = 'rgba(255, 236, 150, 0.9)';
      c.shadowColor = '#ffe680';
      c.shadowBlur = 18 * sx;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    c.shadowBlur = 40 * sx;
    c.fillStyle = '#f6d24a';
    c.beginPath();
    c.arc(w * 0.82, h * 0.2, 46 * sx, 0, Math.PI * 2);
    c.fill();
  } else if (key === 'sunset') {
    lin([[0, '#4a2f6b'], [0.45, '#d9607a'], [0.8, '#f6a25e'], [1, '#f9d18a']]);
    c.fillStyle = 'rgba(255, 230, 170, 0.85)';
    c.shadowColor = '#ffd08a';
    c.shadowBlur = 60 * sx;
    c.beginPath();
    c.arc(w * 0.5, h * 0.78, 90 * sx, 0, Math.PI * 2);
    c.fill();
  } else if (key === 'sea') {
    lin([[0, '#a8d4ec'], [0.48, '#e6f2f5'], [0.5, '#4f8fb8'], [1, '#163c60']]);
    c.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    c.lineWidth = 3 * sx;
    for (let i = 0; i < 30; i++) {                       // 잔물결
      const x = rand() * w, y = h * 0.52 + rand() * h * 0.45, len = (30 + rand() * 70) * sx;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + len / 2, y - 8 * sx, x + len, y);
      c.stroke();
    }
  } else if (key === 'dawn') {
    lin([[0, '#cfc6e8'], [0.6, '#f4d6cf'], [1, '#f9e7c9']]);
    for (let i = 0; i < 6; i++) {                        // 안개
      c.fillStyle = 'rgba(255, 255, 255, 0.25)';
      c.beginPath();
      c.ellipse(rand() * w, h * (0.45 + rand() * 0.5), 260 * sx, 50 * sx, 0, 0, Math.PI * 2);
      c.fill();
    }
  } else {
    c.fillStyle = '#f7f1e4';
    c.fillRect(0, 0, w, h);
  }
  c.restore();
}

function setBackground(key) {
  studio.bg = key;
  bgCtx.clearRect(0, 0, W, H);
  drawBackground(bgCtx, W, H, key);
  $$('.bgs__chip').forEach((chip) => {
    const on = chip.dataset.bg === key;
    chip.classList.toggle('bgs__chip--active', on);
    chip.setAttribute('aria-pressed', String(on));
  });
  // 어두운 배경이면 밝은 색으로 자동 변경
  if (['starry', 'sea'].includes(key) && studio.strokes === 0) setColor(NIGHT_PALETTE.colors[0]);
  updateEmpty();
}

function renderBackgrounds() {
  const list = $('#bgList');
  BACKGROUNDS.forEach((bg) => {
    const li = el('li');
    const btn = el('button', 'bgs__chip');
    btn.type = 'button';
    btn.dataset.bg = bg.key;
    btn.style.background = bg.chip;
    btn.title = bg.name;
    btn.setAttribute('aria-label', `배경: ${bg.name}`);
    btn.append(el('span', 'bgs__name', bg.name));
    btn.addEventListener('click', () => setBackground(bg.key));
    li.append(btn);
    list.append(li);
  });
}

/* --- 스탬프 모양 --- */
const STAMPS = [
  { key: 'star', label: '★ 별' },
  { key: 'heart', label: '♥ 하트' },
  { key: 'flower', label: '✿ 꽃' },
  { key: 'moon', label: '☾ 달' },
  { key: 'cloud', label: '☁ 구름' },
  { key: 'tree', label: '▲ 나무' },
  { key: 'sparkle', label: '✧ 반짝' },
];

function renderStamps() {
  const list = $('#stampList');
  STAMPS.forEach((st) => {
    const btn = el('button', 'tools__stamp', st.label);
    btn.type = 'button';
    btn.dataset.stamp = st.key;
    btn.setAttribute('aria-pressed', String(st.key === studio.stamp));
    btn.classList.toggle('tools__stamp--active', st.key === studio.stamp);
    btn.addEventListener('click', () => {
      studio.stamp = st.key;
      $$('.tools__stamp').forEach((b) => {
        const on = b.dataset.stamp === st.key;
        b.classList.toggle('tools__stamp--active', on);
        b.setAttribute('aria-pressed', String(on));
      });
    });
    list.append(btn);
  });
}

function starPath(c, spikes, outer, inner) {
  c.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI / spikes) * i - Math.PI / 2;
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.closePath();
}

// (0,0)을 중심으로 크기 s의 스탬프를 그림
function drawStampShape(c, type, s, color) {
  c.fillStyle = color;
  if (type === 'star') {
    starPath(c, 5, s, s * 0.45);
    c.fill();
  } else if (type === 'heart') {
    c.beginPath();
    c.moveTo(0, s * 0.35);
    c.bezierCurveTo(-s * 1.1, -s * 0.35, -s * 0.45, -s * 1.05, 0, -s * 0.45);
    c.bezierCurveTo(s * 0.45, -s * 1.05, s * 1.1, -s * 0.35, 0, s * 0.35);
    c.fill();
  } else if (type === 'flower') {
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI * 2 / 5) * i;
      c.beginPath();
      c.arc(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55, s * 0.45, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#f6d24a';
    c.beginPath();
    c.arc(0, 0, s * 0.32, 0, Math.PI * 2);
    c.fill();
  } else if (type === 'moon') {
    const off = document.createElement('canvas');
    off.width = off.height = Math.ceil(s * 2.4);
    const o = off.getContext('2d');
    const m = off.width / 2;
    o.fillStyle = color;
    o.beginPath(); o.arc(m, m, s, 0, Math.PI * 2); o.fill();
    o.globalCompositeOperation = 'destination-out';
    o.beginPath(); o.arc(m + s * 0.45, m - s * 0.25, s * 0.85, 0, Math.PI * 2); o.fill();
    c.drawImage(off, -m, -m);
  } else if (type === 'cloud') {
    [[-0.55, 0.1, 0.45], [0, -0.2, 0.6], [0.55, 0.1, 0.45], [0, 0.25, 0.45]].forEach(([x, y, r]) => {
      c.beginPath();
      c.arc(x * s, y * s, r * s, 0, Math.PI * 2);
      c.fill();
    });
  } else if (type === 'tree') {
    c.fillStyle = '#6b4a2a';
    c.fillRect(-s * 0.12, s * 0.45, s * 0.24, s * 0.5);
    c.fillStyle = color;
    [[-1.0, 0.25, 0.75], [-0.55, -0.15, 0.6], [-0.1, -0.5, 0.45]].forEach(([top, base, half]) => {
      c.beginPath();
      c.moveTo(0, top * s);
      c.lineTo(-half * s, (base + 0.3) * s);
      c.lineTo(half * s, (base + 0.3) * s);
      c.closePath();
      c.fill();
    });
  } else if (type === 'sparkle') {
    c.shadowColor = color;
    c.shadowBlur = s * 0.8;
    starPath(c, 4, s, s * 0.18);
    c.fill();
  }
}

function stampAt(p, scale = 1) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate((Math.random() - 0.5) * 0.5);
  drawStampShape(ctx, studio.stamp, studio.size * 1.4 * scale * (0.85 + Math.random() * 0.3), studio.color);
  ctx.restore();
}

/* --- 대칭: 한 번 그리면 거울/만화경으로 여러 번 --- */
function mirrors(p) {
  if (studio.sym === 'mirror') return [p, { x: W - p.x, y: p.y }];
  if (studio.sym === 'kaleido') {
    return [p, { x: W - p.x, y: p.y }, { x: p.x, y: H - p.y }, { x: W - p.x, y: H - p.y }];
  }
  return [p];
}

/* --- 붓 그리기 --- */
function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  return `rgb(${clamp((n >> 16) + amount)}, ${clamp(((n >> 8) & 255) + amount)}, ${clamp((n & 255) + amount)})`;
}

function drawSegment(from, to) {
  const { tool, color, size } = studio;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (tool === 'dots' || tool === 'glitter') {
    const steps = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 5));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const cx = from.x + (to.x - from.x) * t;
      const cy = from.y + (to.y - from.y) * t;
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * size * 1.3;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (tool === 'dots') {
        ctx.fillStyle = shade(color, Math.round((Math.random() - 0.5) * 70));
        ctx.beginPath();
        ctx.arc(x, y, Math.max(2, size * 0.25), 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 반짝이: 금빛·흰빛 작은 별
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = Math.random() < 0.5 ? '#fff6d8' : (Math.random() < 0.5 ? '#f3dca0' : color);
        ctx.shadowColor = '#ffe9a8';
        ctx.shadowBlur = 12;
        starPath(ctx, 4, Math.random() * size * 0.5 + 3, 1.5);
        ctx.fill();
        ctx.restore();
      }
    }
  } else {
    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = size * 1.8;
    } else if (tool === 'water') {
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = size * 2.2;
      ctx.shadowColor = color;
      ctx.shadowBlur = size * 0.8;
    } else {
      ctx.lineWidth = size * 0.5;
    }
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x + 0.01, to.y + 0.01);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStroke(from, to) {
  const a = mirrors(from);
  const b = mirrors(to);
  a.forEach((p, i) => drawSegment(p, b[i]));
}

function stampWithMirrors(p) {
  mirrors(p).forEach((q) => stampAt(q));
}

/* --- 도구 선택 (U3 classList.toggle) --- */
function selectTool(tool) {
  studio.tool = tool;
  brushBtns.forEach((btn) => {
    const on = btn.dataset.tool === tool;
    btn.classList.toggle('tools__brush--active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  $('#stampRow').hidden = tool !== 'stamp';
}
brushBtns.forEach((btn) => btn.addEventListener('click', () => selectTool(btn.dataset.tool)));

symBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    studio.sym = btn.dataset.sym;
    symBtns.forEach((b) => {
      const on = b === btn;
      b.classList.toggle('tools__sym--active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  });
});

colorPicker.addEventListener('input', () => setColor(colorPicker.value));
sizeRange.addEventListener('input', () => {
  studio.size = Number(sizeRange.value);
  $('#sizeOut').textContent = sizeRange.value;
});

function updateTrace() {
  traceRange.disabled = !traceToggle.checked;
  underImg.style.opacity = traceToggle.checked ? traceRange.value / 100 : 0;
}
traceToggle.addEventListener('change', updateTrace);
traceRange.addEventListener('input', updateTrace);

/* --- 1단계: 영감을 줄 명화 --- */
function renderMusePicks() {
  const source = favorites.length ? favorites.filter((a) => !a.visitor) : hero.list;
  $('#museHint').textContent = favorites.length
    ? '나의 컬렉션에 담은 작품이에요. 하나를 골라 보세요.'
    : '아직 컬렉션이 비어 있어 오늘의 걸작을 보여드려요. ♡로 작품을 담으면 여기에 나타나요.';
  const list = $('#musePicks');
  list.innerHTML = '';
  source.slice(0, 8).forEach((art) => {
    const li = el('li');
    const btn = el('button', 'muse__pick');
    btn.type = 'button';
    btn.dataset.id = art.id;
    btn.setAttribute('aria-label', `「${art.title}」을(를) 영감 작품으로 선택`);
    btn.classList.toggle('muse__pick--active', studio.muse?.id === art.id);
    const img = el('img');
    img.src = art.thumb;
    img.alt = '';
    img.loading = 'lazy';
    btn.append(img);
    btn.addEventListener('click', () => selectMuse(art));
    li.append(btn);
    list.append(li);
  });
  if (!studio.muse && source.length) selectMuse(source[0]);
}

function selectMuse(art) {
  studio.muse = art;
  $('#museImg').src = art.image;
  $('#museImg').alt = altText(art);
  const caption = $('#museCaption');
  caption.textContent = art.title;
  caption.append(el('small', '', `${art.artist} · ${art.date}`));
  underImg.src = art.image;
  renderPalette(paletteFor(art));
  $$('.muse__pick').forEach((btn) => btn.classList.toggle('muse__pick--active', btn.dataset.id === art.id));
}

/* --- 캔버스 입력 (마우스·터치 공통) --- */
function pointFrom(e) {
  const rect = paint.getBoundingClientRect();
  return { x: (e.clientX - rect.left) * (W / rect.width), y: (e.clientY - rect.top) * (H / rect.height) };
}

function snapshot() {
  studio.history.push({ image: ctx.getImageData(0, 0, W, H), strokes: studio.strokes });
  if (studio.history.length > 12) studio.history.shift();
}

function updateEmpty() {
  easelEmpty.classList.toggle('easel__empty--hidden', studio.strokes > 0 || studio.bg !== 'paper');
}

paint.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  paint.setPointerCapture(e.pointerId);
  snapshot();
  studio.drawing = true;
  const p = pointFrom(e);
  studio.last = p;
  if (studio.tool === 'stamp') {
    stampWithMirrors(p);
    studio.lastStamp = p;
  } else {
    drawStroke(p, p);
  }
  if (studio.tool !== 'eraser') studio.strokes++;
  updateEmpty();
  $('#canvasError').textContent = '';
});

paint.addEventListener('pointermove', (e) => {
  if (!studio.drawing) return;
  const raw = pointFrom(e);
  if (studio.tool === 'stamp') {
    // 끌면 일정 간격마다 스탬프가 줄지어 찍힘
    if (Math.hypot(raw.x - studio.lastStamp.x, raw.y - studio.lastStamp.y) > studio.size * 2.6) {
      stampWithMirrors(raw);
      studio.lastStamp = raw;
    }
    return;
  }
  // 손떨림 보정: 실제 위치로 45%씩만 따라가며 부드러운 선을 만듦
  const smooth = {
    x: studio.last.x + (raw.x - studio.last.x) * 0.45,
    y: studio.last.y + (raw.y - studio.last.y) * 0.45,
  };
  drawStroke(studio.last, smooth);
  studio.last = smooth;
});
['pointerup', 'pointercancel'].forEach((type) => {
  paint.addEventListener(type, () => { studio.drawing = false; });
});

function undo() {
  const prev = studio.history.pop();
  if (!prev) return;
  ctx.putImageData(prev.image, 0, 0);
  studio.strokes = prev.strokes;
  updateEmpty();
}
$('#undoBtn').addEventListener('click', undo);
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && lightbox.hidden && $('#gift').hidden) {
    const tag = document.activeElement.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA') { e.preventDefault(); undo(); }
  }
});

$('#clearBtn').addEventListener('click', () => {
  if (studio.strokes === 0) return;
  snapshot();
  ctx.clearRect(0, 0, W, H);
  studio.strokes = 0;
  updateEmpty();
});

// 배경 + 그림을 합친 새 캔버스
function exportCanvas(width, height) {
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const octx = out.getContext('2d');
  drawBackground(octx, width, height, studio.bg);
  octx.drawImage(paint, 0, 0, width, height);
  return out;
}

function downloadCanvas(canvas, filename) {
  canvas.toBlob((blob) => {
    const link = el('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
}

const hasArtwork = () => studio.strokes > 0 || studio.bg !== 'paper';

$('#saveBtn').addEventListener('click', () => {
  if (!hasArtwork()) {
    $('#canvasError').textContent = '저장할 그림이 없어요. 먼저 캔버스에 그려 주세요.';
    return;
  }
  downloadCanvas(exportCanvas(W, H), `${$('#workTitle').value.trim() || '나의-명화'}.png`);
});

/* --- 3단계: 완성 → 특별전 전시 + 선물 포장 --- */
const VISITOR_KEY = 'musee-de-minuit-visitor-works';
let visitorWorks = [];
try { visitorWorks = JSON.parse(localStorage.getItem(VISITOR_KEY)) || []; } catch { visitorWorks = []; }

function saveVisitorWorks() {
  while (visitorWorks.length) {
    try { localStorage.setItem(VISITOR_KEY, JSON.stringify(visitorWorks)); return; } catch { visitorWorks.pop(); }
  }
  try { localStorage.removeItem(VISITOR_KEY); } catch { /* 무시 */ }
}

const exhibitRules = [
  { id: 'workTitle', empty: '작품 제목을 지어 주세요.' },
  { id: 'workArtist', empty: '작가 이름을 입력해 주세요.' },
];

function checkExhibitField({ id, empty }) {
  const input = $(`#${id}`);
  const msg = input.value.trim() ? '' : empty;
  $(`#${id}Error`).textContent = msg;
  input.classList.toggle('form__input--invalid', msg !== '');
  input.setAttribute('aria-invalid', String(msg !== ''));
  return msg === '';
}
exhibitRules.forEach((rule) => {
  $(`#${rule.id}`).addEventListener('input', () => {
    if ($(`#${rule.id}`).getAttribute('aria-invalid') === 'true') checkExhibitField(rule);
  });
});

$('#exhibitForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const ok = exhibitRules.map(checkExhibitField);
  const canvasOk = hasArtwork();
  $('#canvasError').textContent = canvasOk ? '' : '캔버스가 비어 있어요. 배경을 고르거나 그림을 먼저 그려 주세요.';
  if (!ok.every(Boolean) || !canvasOk) {
    const firstBad = exhibitRules.find((_, i) => !ok[i]);
    if (firstBad) $(`#${firstBad.id}`).focus();
    return;
  }

  const now = new Date();
  const muse = studio.muse;
  const image = exportCanvas(800, 600).toDataURL('image/jpeg', 0.85);
  const name = $('#workArtist').value.trim();
  const work = {
    id: `visitor-${now.getTime()}`,
    visitor: true,
    source: "Visitors' Salon · 한밤의 미술관",
    title: $('#workTitle').value.trim(),
    artist: name,
    artistDisplay: `${name}\n한밤의 미술관 관람객 작가`,
    date: `${now.getFullYear()}. ${now.getMonth() + 1}. ${now.getDate()}.`,
    medium: '디지털 캔버스에 드로잉',
    dimensions: '1200 × 900 px',
    place: '한밤의 아틀리에',
    note: muse ? `「${muse.title}」(${muse.artist})에서 영감을 받아 그린 작품입니다.` : '',
    museTitle: muse ? `${muse.title} — ${muse.artist}` : '나만의 상상',
    to: $('#giftTo').value.trim() || '나에게',
    message: $('#giftMsg').value.trim(),
    serial: `MM-${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`,
    thumb: image,
    image,
    large: image,
  };

  visitorWorks.unshift(work);
  visitorWorks = visitorWorks.slice(0, 8);
  saveVisitorWorks();
  renderVisitorWall(true);
  openGift(work);
});

function renderVisitorWall(highlightFirst = false) {
  const wall = $('#visitorWall');
  wall.innerHTML = '';
  $('#visitorEmpty').hidden = visitorWorks.length > 0;

  visitorWorks.forEach((work, i) => {
    const li = el('li', highlightFirst && i === 0 ? 'art art--new' : 'art');
    const open = el('button', 'art__open');
    open.type = 'button';
    open.setAttribute('aria-label', `「${work.title}」 크게 보기`);
    const frame = el('div', 'art__frame');
    const mat = el('div', 'art__mat');
    const canvas = el('div', 'art__canvas');
    const img = el('img', 'art__img');
    img.src = work.image;
    img.alt = `${work.artist} 작가가 그린 「${work.title}」`;
    canvas.append(img);
    mat.append(canvas);
    frame.append(mat);
    open.append(frame);
    open.addEventListener('click', () => openLightbox(visitorWorks, i));

    const plaque = el('div', 'art__plaque art__plaque--visitor');
    const actions = el('div', 'art__links');
    const regift = el('button', 'art__remove', '🎁 다시 열어보기');
    regift.type = 'button';
    regift.addEventListener('click', () => openGift(work, true));
    const remove = el('button', 'art__remove', '전시 내리기');
    remove.type = 'button';
    remove.addEventListener('click', () => {
      visitorWorks = visitorWorks.filter((w) => w.id !== work.id);
      saveVisitorWorks();
      renderVisitorWall();
    });
    actions.append(regift, remove);
    plaque.append(
      el('h4', 'art__title', work.title),
      el('p', 'art__meta', `${work.artist} · ${work.date}`),
      actions
    );
    li.append(open, plaque);
    wall.append(li);
  });
}

/* --- 선물 포장 연출 (U4 setTimeout 단계별 진행) --- */
const gift = $('#gift');
const giftBox = $('#giftBox');
const giftStatus = $('#giftStatus');
const present = $('#present');
let giftTimers = [];
let giftWork = null;

function openGift(work, quick = false) {
  giftWork = work;
  giftTimers.forEach(clearTimeout);
  giftTimers = [];
  gift.hidden = false;
  document.body.style.overflow = 'hidden';
  present.hidden = true;
  giftBox.hidden = false;
  giftBox.disabled = true;
  giftBox.className = 'giftbox';
  $('#giftTag').textContent = `To. ${work.to || '나에게'}`;
  $('#giftPeek').style.backgroundImage = `url("${work.image}")`;
  fillCertificate(work);

  const steps = quick
    ? [[0, 'giftbox--drop giftbox--wrapped giftbox--tied', '🎁 상자를 눌러 열어 보세요!']]
    : [
      [0, 'giftbox--drop', '🖼 작품을 액자에 넣고 있어요…'],
      [1100, 'giftbox--drop giftbox--wrapped', '📜 와인빛 포장지로 감싸는 중…'],
      [2200, 'giftbox--drop giftbox--wrapped giftbox--tied', '🎀 금빛 리본을 묶는 중…'],
      [3200, 'giftbox--drop giftbox--wrapped giftbox--tied giftbox--ready', '🎁 선물이 도착했어요! 상자를 눌러 열어 보세요'],
    ];
  steps.forEach(([delay, cls, text], i) => {
    giftTimers.push(setTimeout(() => {
      giftBox.className = `giftbox ${cls}`;
      giftStatus.textContent = text;
      if (i === steps.length - 1) {
        giftBox.disabled = false;
        giftBox.focus();
      }
    }, delay));
  });
}

giftBox.addEventListener('click', () => {
  giftBox.classList.add('giftbox--open');
  giftBox.disabled = true;
  giftStatus.textContent = `✨ ${giftWork.to === '나에게' ? '나에게' : `${giftWork.to}님에게`} 보내는 단 하나의 명화`;
  burstConfetti();
  giftTimers.push(setTimeout(() => {
    giftBox.hidden = true;
    present.hidden = false;
    $('#saveCert').focus();
  }, 900));
});

function fillCertificate(work) {
  $('#presentImg').src = work.image;
  $('#presentImg').alt = `${work.artist} 작가가 그린 「${work.title}」`;
  $('#certTitle').textContent = `「${work.title}」`;
  $('#certArtist').textContent = work.artist;
  $('#certTo').textContent = work.to || '나에게';
  $('#certDate').textContent = work.date;
  $('#certMuse').textContent = work.museTitle || '나만의 상상';
  $('#certMsg').textContent = work.message ? `“${work.message}”` : '';
  $('#certMsg').hidden = !work.message;
  $('#certNo').textContent = `No. ${work.serial || work.id}`;
}

function closeGift() {
  giftTimers.forEach(clearTimeout);
  gift.hidden = true;
  document.body.style.overflow = '';
  stopConfetti();
  $('#visitorWall').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
$('#giftClose').addEventListener('click', closeGift);
$('#giftX').addEventListener('click', closeGift);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !gift.hidden) closeGift();
});

$('#savePic').addEventListener('click', () => {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    c.getContext('2d').drawImage(img, 0, 0);
    downloadCanvas(c, `${giftWork.title}.png`);
  };
  img.src = giftWork.image;
});

// 소장 증명서를 한 장의 이미지로 그려서 저장
$('#saveCert').addEventListener('click', async () => {
  const work = giftWork;
  // 증명서에 쓸 글자의 명조체 조각을 미리 불러오기 (한글 웹폰트는 글자 단위로 나뉘어 있음)
  const allText = `작품 소장 증명서 작품명 작가 받는 분 제작일 영감 ${work.title}${work.artist}${work.to}${work.museTitle}${work.message}`;
  try {
    await Promise.all([
      document.fonts.load('900 72px "Noto Serif KR"', allText),
      document.fonts.load('700 32px "Noto Serif KR"', allText),
      document.fonts.load('500 26px "Noto Serif KR"', allText),
      document.fonts.load('italic 500 30px "Playfair Display"', 'Musée de Minuit Certificate'),
    ]);
  } catch { /* 폰트를 못 불러와도 기본 글꼴로 저장 */ }
  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 1560;
  const g = c.getContext('2d');
  const serif = '"Noto Serif KR", "Playfair Display", serif';
  const display = '"Playfair Display", "Noto Serif KR", serif';

  g.fillStyle = '#f6efe0';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#b8913f';
  g.lineWidth = 10;
  g.strokeRect(40, 40, c.width - 80, c.height - 80);
  g.lineWidth = 2;
  g.strokeRect(62, 62, c.width - 124, c.height - 124);

  g.textAlign = 'center';
  g.fillStyle = '#8c6a2c';
  g.font = `italic 500 30px ${display}`;
  g.fillText('Musée de Minuit · Certificate of Acquisition', 600, 150);
  g.fillStyle = '#2a1d16';
  g.font = `900 72px ${serif}`;
  g.fillText('작품 소장 증명서', 600, 250);

  const art = await new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.src = work.image;
  });
  const fx = 180, fy = 310, fw = 840, fh = 630;
  const grad = g.createLinearGradient(fx, fy, fx + fw, fy + fh);
  grad.addColorStop(0, '#8c6a2c'); grad.addColorStop(0.5, '#f3dca0'); grad.addColorStop(1, '#8c6a2c');
  g.fillStyle = grad;
  g.fillRect(fx - 26, fy - 26, fw + 52, fh + 52);
  g.fillStyle = '#efe6d2';
  g.fillRect(fx - 12, fy - 12, fw + 24, fh + 24);
  g.drawImage(art, fx, fy, fw, fh);

  const rows = [
    ['작품명', `「${work.title}」`],
    ['작가', work.artist],
    ['받는 분', work.to || '나에게'],
    ['제작일', work.date],
    ['영감', work.museTitle || '나만의 상상'],
  ];
  g.textAlign = 'left';
  rows.forEach(([k, v], i) => {
    const y = 1050 + i * 62;
    g.fillStyle = '#8a7760';
    g.font = `500 26px ${serif}`;
    g.fillText(k, 190, y);
    g.fillStyle = '#2a1d16';
    g.font = `700 32px ${serif}`;
    g.fillText(v.length > 34 ? `${v.slice(0, 33)}…` : v, 340, y);
  });
  if (work.message) {
    g.textAlign = 'center';
    g.fillStyle = '#6d4f1c';
    g.font = `italic 700 32px ${serif}`;
    g.fillText(`“${work.message}”`, 600, 1395);
  }
  // 봉인 도장
  g.fillStyle = '#9e1f2e';
  g.beginPath();
  g.arc(980, 1400, 62, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f3dca0';
  g.textAlign = 'center';
  g.font = `900 60px ${display}`;
  g.fillText('M', 980, 1422);
  g.fillStyle = '#8a7760';
  g.font = `500 22px ${display}`;
  g.fillText(`No. ${work.serial || work.id}`, 600, 1470);

  downloadCanvas(c, `소장증명서_${work.title}.png`);
});

/* --- 색종이 (requestAnimationFrame) --- */
const confettiCanvas = $('#confetti');
const cctx = confettiCanvas.getContext('2d');
let confettiPieces = [];
let confettiFrame = null;

function burstConfetti() {
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
  const colors = ['#f3dca0', '#d6b46f', '#b3263a', '#ffffff', '#e7b7c8', '#7fa7c9'];
  confettiPieces = Array.from({ length: 160 }, () => ({
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
    vx: (Math.random() - 0.5) * 18,
    vy: -Math.random() * 18 - 4,
    size: 6 + Math.random() * 8,
    rot: Math.random() * 6,
    spin: (Math.random() - 0.5) * 0.3,
    color: colors[Math.floor(Math.random() * colors.length)],
    life: 0,
  }));
  cancelAnimationFrame(confettiFrame);
  const step = () => {
    cctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    confettiPieces.forEach((p) => {
      p.vy += 0.35;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.spin;
      p.life++;
      cctx.save();
      cctx.translate(p.x, p.y);
      cctx.rotate(p.rot);
      cctx.fillStyle = p.color;
      cctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      cctx.restore();
    });
    confettiPieces = confettiPieces.filter((p) => p.y < confettiCanvas.height + 40 && p.life < 400);
    if (confettiPieces.length) confettiFrame = requestAnimationFrame(step);
  };
  step();
}

function stopConfetti() {
  cancelAnimationFrame(confettiFrame);
  confettiPieces = [];
  cctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
}

// 라이트박스에서 "따라 그리기" → 아틀리에로 이동
$('#lbDraw').addEventListener('click', () => {
  const art = lb.list[lb.index];
  closeLightbox();
  selectMuse(art);
  $('#atelier').scrollIntoView({ behavior: 'smooth' });
});

/* ---------- 10. 스크롤 연출 ---------- */
// 화면에 들어오면 서서히 나타나기
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('reveal--visible');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.15 });
$$('.reveal').forEach((node) => revealObserver.observe(node));

// 현재 보고 있는 섹션의 메뉴 강조
const navLinks = $$('.nav__link');
const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    navLinks.forEach((link) => {
      link.classList.toggle('nav__link--active', link.getAttribute('href') === `#${entry.target.id}`);
    });
  });
}, { rootMargin: '-45% 0px -50% 0px' });
$$('main section[id]').forEach((section) => sectionObserver.observe(section));

/* ---------- 11. 시작 ---------- */
renderBackgrounds();
renderStamps();
setBackground('paper');
renderPalette(NIGHT_PALETTE);
renderVisitorWall();
renderMine();
loadHall();
loadGallery('Claude Monet', '인상주의 홀');
