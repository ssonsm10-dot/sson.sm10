/* TickAware 화면 프로토타입
   플로우: 시작 → 사진(1/5) → 다녀온 곳(2/5) → 날짜(3/5) → 야외 활동(4/5) → 증상(5/5) → 분석 → 결과 → 상세
   예시로 채운 부분: 사진 판단 결과와 히트맵, 의원 목록과 지도, 판정 기준 점수.
   실제 분석 모델과 지도 API를 연결할 자리는 "TODO"로 표시해 두었습니다. */
(function () {
  'use strict';

  // ---------- 데이터 ----------
  var REGIONS = ['경기 가평군', '경기 양평군', '경기 포천시', '강원 춘천시', '강원 홍천군', '강원 평창군', '충북 제천시', '충북 단양군',
    '충남 공주시', '충남 태안군', '전북 남원시', '전북 무주군', '전남 구례군', '전남 순천시', '전남 해남군', '경북 안동시', '경북 영주시',
    '경남 합천군', '경남 거창군', '경남 하동군', '제주 제주시', '제주 서귀포시', '서울 관악구', '부산 기장군', '인천 강화군', '울산 울주군'];
  var ACTIVITIES = ['등산', '캠핑', '농작업', '풀밭 활동', '산책', '기타'];
  var CONTACTS = ['예', '아니요', '잘 모르겠어요'];
  var SYMPTOMS = ['발열', '오한', '두통', '근육통', '발진', '림프절 부음', '심한 피로', '메스꺼움·구토'];
  var CLINICS = [ // 예시 데이터
    { name: '예시내과의원', dept: '내과', dist: '350m', addr: '예시로 12, 2층', hours: '09:00~18:00' },
    { name: '예시가정의학과의원', dept: '가정의학과', dist: '650m', addr: '예시로 48, 1층', hours: '09:00~19:00' },
    { name: '예시의원', dept: '의원', dist: '900m', addr: '예시길 7', hours: '09:30~18:30' }
  ];
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  var ICONS = {
    camera: '<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.3l1.2-2h6l1.2 2h1.3A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z"/><circle cx="12" cy="12.5" r="3.2"/>',
    pin: '<path d="M12 21s6.5-5.7 6.5-10.700a6.5 6.5 0 0 0-13 0C5.5 15.3 12 21 12 21z"/><circle cx="12" cy="10.3" r="2.3"/>',
    result: '<rect x="5" y="3.5" width="14" height="17" rx="3"/><path d="M9 12.200l2.2 2.200L15.2 10"/>',
    list: '<rect x="5" y="3.5" width="14" height="17" rx="3"/><path d="M9 9h6M9 12.500h6M9 16h4"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>',
    calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10h16M8.5 3.500v4M15.5 3.500v4"/>',
    left: '<path d="M14.5 5.500L8 12l6.5 6.5"/>',
    right: '<path d="M9.5 5.500L16 12l-6.5 6.5"/>',
    check: '<path d="M5 12.500l4.5 4.500L19 7.5"/>',
    chart: '<path d="M4.5 19.5h15"/><path d="M5 14.5l4-4 3.5 3 6-7"/>'
  };

  // ---------- 상태 ----------
  function blank() {
    return { photo: null, region: null, dateMode: 'single', dateStart: null, dateEnd: null,
      activities: [], contact: null, symptoms: [], noSymptom: false, onset: '', forced: null, after: null };
  }
  var state = blank();
  // flow.html이 화면을 작게 끼워 넣어 보여줄 때 붙이는 표시 (index.html?embed=1#화면이름)
  var EMBED = /[?&]embed=1/.test(location.search);
  if (EMBED) document.documentElement.classList.add('embed');
  if (/[?&]bar=1/.test(location.search)) document.documentElement.classList.add('bar');
  var stack = ['start'];
  var hooks = {};
  var calView = null;

  // ---------- 도우미 ----------
  var $ = function (id) { return document.getElementById(id); };
  function icon(name) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>'; }
  function today() { var t = new Date(); t.setHours(0, 0, 0, 0); return t; }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function diffDays(a, b) { return Math.round((a - b) / 86400000); }
  function sameDay(a, b) { return a && b && a.getTime() === b.getTime(); }
  function md(d) { return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
  function mdw(d) { return md(d) + ' (' + WEEK[d.getDay()] + ')'; }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function parseYmd(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function toggle(arr, v) { var i = arr.indexOf(v); if (i > -1) arr.splice(i, 1); else arr.push(v); }
  function shortRegion() { return state.region ? state.region.split(' ').pop() : ''; }
  function dateText() {
    if (!state.dateStart) return '';
    if (state.dateEnd && !sameDay(state.dateStart, state.dateEnd)) return md(state.dateStart) + ' ~ ' + md(state.dateEnd);
    return mdw(state.dateStart);
  }

  var toastTimer;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  // ---------- 화면 틀: 상단 바와 진행 막대 넣기 ----------
  document.querySelectorAll('[data-icon]').forEach(function (n) { n.innerHTML = icon(n.dataset.icon); });
  document.querySelectorAll('.screen[data-title]').forEach(function (s) {
    var head = document.createElement('header');
    head.className = 'head';
    head.innerHTML = '<button type="button" data-back aria-label="뒤로">' + icon('left') + '</button>' +
      '<strong>' + s.dataset.title + '</strong><img src="logo.png" alt="TickAware">';
    s.insertBefore(head, s.firstChild);
    if (s.dataset.step) {
      var bar = document.createElement('div');
      bar.className = 'progress';
      bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', '5단계 중 ' + s.dataset.step + '단계');
      for (var i = 1; i <= 5; i++) bar.innerHTML += '<i' + (i <= +s.dataset.step ? ' class="on"' : '') + '></i>';
      s.insertBefore(bar, head.nextSibling);
    }
  });

  // ---------- 화면 전환 ----------
  function show(name) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('is-active', s.id === 'screen-' + name); });
    if (hooks[name]) hooks[name]();
    var body = $('screen-' + name).querySelector('.body:not([hidden])');
    if (body) body.scrollTop = 0;
    document.querySelectorAll('#demo-screens button').forEach(function (b) { b.classList.toggle('on', b.dataset.name === name); });
  }
  function go(name) { stack.push(name); show(name); }
  function back() {
    if (stack.length < 2) return;
    stack.pop();
    var top = stack[stack.length - 1];
    if (top === 'detail-record' || top === 'result') state.after = null;
    show(top);
  }
  function home() { state = blank(); stack = ['start']; calView = null; show('start'); }

  // 단계에서 "다음"을 눌렀을 때: 평소에는 다음 단계로, 고치는 중이면 원래 화면으로
  function advance(next) {
    if (state.after === 'record') {
      state.after = null;
      while (stack.length > 1 && stack[stack.length - 1] !== 'detail-record') stack.pop();
      show('detail-record');
    } else if (state.after === 'analyze') {
      state.after = null;
      stack = ['start'];
      go('analyzing');
    } else {
      go(next);
    }
  }
  function nextLabel(base) { return state.after === 'record' ? '수정 완료' : state.after === 'analyze' ? '결과 다시 보기' : base; }
  function edit(name) { state.after = 'record'; go(name); }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-go],[data-back],[data-sheet],[data-close],[data-edit]');
    if (!t) return;
    if (t.dataset.go) go(t.dataset.go);
    else if (t.hasAttribute('data-back')) back();
    else if (t.dataset.sheet) openSheet(t.dataset.sheet);
    else if (t.hasAttribute('data-close')) closeSheets();
    else if (t.dataset.edit) edit(t.dataset.edit);
  });

  // ---------- 시트 ----------
  var lastFocus = null;
  function openSheet(id) {
    lastFocus = document.activeElement;
    $('scrim').hidden = false;
    $(id).hidden = false;
    $(id).setAttribute('tabindex', '-1');
    $(id).focus();
  }
  function closeSheets() {
    $('scrim').hidden = true;
    document.querySelectorAll('.sheet').forEach(function (s) { s.hidden = true; });
    if (lastFocus) lastFocus.focus();
  }
  $('scrim').addEventListener('click', closeSheets);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheets(); });

  // ---------- 1. 사진 ----------
  function samplePhoto() {
    return {
      url: 'sample-photo.jpg',
      heat: 'sample-heatmap.jpg',
      quality: { ok: true, items: [{ t: '밝기가 적당해요' }, { t: '선명하게 찍혔어요' }] }
    };
  }
  function openSamplePhoto(e) {
    e.preventDefault();
    state.photo = samplePhoto();
    go('photo-check');
  }
  $('photo-camera').addEventListener('click', openSamplePhoto);
  $('photo-album').addEventListener('click', openSamplePhoto);
  $('photo-skip').addEventListener('click', function () { state.photo = null; advance('region'); });

  // 사진 품질 확인: 밝기, 선명도, 크기. 기준값은 임시이며 실제 사진으로 조정이 필요합니다.
  function checkQuality(img) {
    var items = [];
    try {
      var w = 240, h = Math.max(1, Math.round(img.naturalHeight * w / img.naturalWidth));
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, w, h);
      var px = ctx.getImageData(0, 0, w, h).data, lum = new Float32Array(w * h), sum = 0, i;
      for (i = 0; i < w * h; i++) { lum[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]; sum += lum[i]; }
      var mean = sum / (w * h), lapSum = 0, lapSq = 0, n = 0;
      for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) {
        i = y * w + x;
        var l = 4 * lum[i] - lum[i - 1] - lum[i + 1] - lum[i - w] - lum[i + w];
        lapSum += l; lapSq += l * l; n++;
      }
      var sharp = lapSq / n - Math.pow(lapSum / n, 2);
      if (mean < 55) items.push({ t: '사진이 어두워요', bad: true });
      else if (mean > 235) items.push({ t: '사진이 너무 밝아요', bad: true });
      else items.push({ t: '밝기가 적당해요' });
      items.push(sharp < 25 ? { t: '사진이 흐려요', bad: true } : { t: '선명하게 찍혔어요' });
      if (Math.min(img.naturalWidth, img.naturalHeight) < 300) items.push({ t: '사진이 너무 작아요', bad: true });
    } catch (err) {
      items = [{ t: '사진을 불러왔어요' }];
    }
    return { ok: !items.some(function (it) { return it.bad; }), items: items };
  }

  function renderCheck() {
    var q = state.photo.quality, foot = $('check-foot');
    if (!q) {
      $('check-title').textContent = '사진을 확인하고 있어요';
      $('check-desc').textContent = '잠시만 기다려주세요.';
      $('check-list').innerHTML = ''; foot.innerHTML = '';
      return;
    }
    $('check-title').textContent = q.ok ? '잘 찍혔어요' : '다시 찍는 게 좋겠어요';
    $('check-desc').textContent = q.ok ? '딱지가 가운데에 있는지 한 번 더 확인해주세요.' : '이대로는 딱지 모양을 확인하기 어려워요.';
    $('check-list').innerHTML = q.items.map(function (it) { return '<li' + (it.bad ? ' class="bad"' : '') + '>' + it.t + '</li>'; }).join('');
    foot.innerHTML = q.ok
      ? '<button type="button" class="cta" id="check-use">' + nextLabel('이 사진으로 계속하기') + '</button><button type="button" class="cta sub" data-back>다시 찍기</button>'
      : '<button type="button" class="cta" data-back>다시 찍기</button><button type="button" class="text-link" id="check-use">이 사진으로 계속하기</button>';
    $('check-use').addEventListener('click', function () { advance('region'); });
  }
  hooks['photo-check'] = function () {
    if (!state.photo) { stack.pop(); show('photo-guide'); return; }
    var img = $('check-img');
    if (state.photo.quality) { img.src = state.photo.url; renderCheck(); return; }
    renderCheck();
    img.onload = function () { state.photo.quality = checkQuality(img); renderCheck(); };
    img.onerror = function () { state.photo = null; stack.pop(); show('photo-guide'); toast('사진을 열 수 없어요. 다른 사진을 골라주세요'); };
    img.src = state.photo.url;
  };

  // ---------- 2. 다녀온 곳 ----------
  function renderRegions() {
    var q = $('region-input').value.trim(), ul = $('region-list'), list;
    if (q) list = REGIONS.filter(function (r) { return r.indexOf(q) > -1; });
    else list = REGIONS.slice(0, 5);
    var picked = state.region && state.region !== 'none' ? state.region : null;
    if (picked && list.indexOf(picked) === -1 && !q) list = [picked].concat(list.slice(0, 4));
    ul.innerHTML = '';
    list.forEach(function (r) { ul.appendChild(regionRow(r, r)); });
    if (q && !list.length) ul.appendChild(regionRow(q, '"' + q + '" 그대로 입력하기'));
    $('region-none').setAttribute('aria-pressed', String(state.region === 'none'));
    $('region-next').disabled = !state.region;
    $('region-next').textContent = nextLabel('다음');
  }
  function regionRow(value, label) {
    var li = document.createElement('li'), on = state.region === value;
    li.innerHTML = '<button type="button" aria-pressed="' + on + '"><span class="grow">' + esc(label) + '</span>' +
      (on ? '<span class="end" data-icon>' + icon('check') + '</span>' : '') + '</button>';
    li.firstChild.addEventListener('click', function () { state.region = on ? null : value; renderRegions(); });
    return li;
  }
  $('region-input').addEventListener('input', renderRegions);
  $('region-none').addEventListener('click', function () { state.region = state.region === 'none' ? null : 'none'; renderRegions(); });
  $('region-next').addEventListener('click', function () { advance(state.region === 'none' ? 'symptom' : 'date'); });
  hooks.region = renderRegions;

  // ---------- 3. 다녀온 날짜 ----------
  function renderCal() {
    var t = today();
    if (!calView) calView = new Date((state.dateStart || t).getFullYear(), (state.dateStart || t).getMonth(), 1);
    var y = calView.getFullYear(), m = calView.getMonth(), grid = $('cal-grid');
    $('cal-month').textContent = y + '년 ' + (m + 1) + '월';
    $('cal-next').disabled = y === t.getFullYear() && m === t.getMonth();
    $('cal-prev').disabled = diffDays(t, new Date(y, m, 1)) > 150;
    grid.innerHTML = '';
    var first = new Date(y, m, 1).getDay(), last = new Date(y, m + 1, 0).getDate(), i;
    for (i = 0; i < first; i++) grid.appendChild(document.createElement('span'));
    var s = state.dateStart, e = state.dateEnd, ranged = s && e && !sameDay(s, e);
    for (i = 1; i <= last; i++) (function (d) {
      var b = document.createElement('button'), cls = [];
      b.type = 'button'; b.textContent = d.getDate();
      b.setAttribute('aria-label', mdw(d));
      if (d > t) b.disabled = true;
      if (sameDay(d, t)) cls.push('today');
      if (sameDay(d, s) || sameDay(d, e)) { cls.push('sel'); b.setAttribute('aria-pressed', 'true'); }
      if (ranged) {
        if (sameDay(d, s)) cls.push('from');
        else if (sameDay(d, e)) cls.push('to');
        else if (d > s && d < e) cls.push('in');
      }
      b.className = cls.join(' ');
      b.addEventListener('click', function () { pickDate(d); });
      grid.appendChild(b);
    })(new Date(y, m, i));

    document.querySelectorAll('#date-mode button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.mode === state.dateMode)); });
    var done = s && (state.dateMode === 'single' || e), where = shortRegion();
    $('date-desc').textContent = done ? (where ? where + '에 ' : '') + dateText() + (ranged ? ' 동안 다녀왔어요.' : '에 다녀왔어요.')
      : state.dateMode === 'range' ? (s ? '돌아온 날짜를 눌러주세요.' : '출발한 날짜를 눌러주세요.') : '다녀온 날짜를 눌러주세요.';
    $('date-next').disabled = !done;
    $('date-next').textContent = done ? nextLabel('다음') : '날짜를 골라주세요';
  }
  function pickDate(d) {
    if (state.dateMode === 'single') { state.dateStart = d; state.dateEnd = d; }
    else if (!state.dateStart || state.dateEnd || d < state.dateStart) { state.dateStart = d; state.dateEnd = null; }
    else state.dateEnd = d;
    renderCal();
  }
  $('date-mode').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.dataset.mode === state.dateMode) return;
    state.dateMode = b.dataset.mode;
    if (state.dateMode === 'single' && state.dateStart) state.dateEnd = state.dateStart;
    if (state.dateMode === 'range' && sameDay(state.dateStart, state.dateEnd)) state.dateEnd = null;
    renderCal();
  });
  $('cal-prev').addEventListener('click', function () { calView = new Date(calView.getFullYear(), calView.getMonth() - 1, 1); renderCal(); });
  $('cal-next').addEventListener('click', function () { calView = new Date(calView.getFullYear(), calView.getMonth() + 1, 1); renderCal(); });
  $('date-next').addEventListener('click', function () { advance('activity'); });
  hooks.date = function () { calView = null; renderCal(); };

  // ---------- 4. 야외 활동 ----------
  function renderActivity() {
    var box = $('activity-list'), pills = $('contact-list');
    box.innerHTML = ''; pills.innerHTML = '';
    ACTIVITIES.forEach(function (a) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'opt'; b.textContent = a;
      b.setAttribute('aria-pressed', String(state.activities.indexOf(a) > -1));
      b.addEventListener('click', function () { toggle(state.activities, a); renderActivity(); });
      box.appendChild(b);
    });
    CONTACTS.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = c;
      b.setAttribute('aria-pressed', String(state.contact === c));
      b.addEventListener('click', function () { state.contact = c; renderActivity(); });
      pills.appendChild(b);
    });
    $('activity-next').disabled = !(state.activities.length && state.contact);
    $('activity-next').textContent = nextLabel('다음');
  }
  $('activity-next').addEventListener('click', function () { advance('symptom'); });
  hooks.activity = renderActivity;

  // ---------- 5. 증상 ----------
  function renderSymptom() {
    var box = $('symptom-list');
    box.innerHTML = '';
    SYMPTOMS.forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = s;
      b.setAttribute('aria-pressed', String(state.symptoms.indexOf(s) > -1));
      b.addEventListener('click', function () { toggle(state.symptoms, s); state.noSymptom = false; renderSymptom(); });
      box.appendChild(b);
    });
    $('symptom-none').setAttribute('aria-pressed', String(state.noSymptom));
    $('onset-box').hidden = !state.symptoms.length;
    $('onset-input').max = ymd(today());
    $('onset-input').value = state.onset;
    $('symptom-next').disabled = !(state.symptoms.length || state.noSymptom);
    $('symptom-next').textContent = nextLabel('결과 보기');
  }
  $('symptom-none').addEventListener('click', function () {
    state.noSymptom = !state.noSymptom;
    if (state.noSymptom) { state.symptoms = []; state.onset = ''; }
    renderSymptom();
  });
  $('onset-input').addEventListener('change', function (e) { state.onset = e.target.value; });
  $('symptom-next').addEventListener('click', function () { if (state.after) advance(); else go('analyzing'); });
  hooks.symptom = renderSymptom;

  // ---------- 6. 분석 ----------
  var analyzeTimers = [];
  hooks.analyzing = function () {
    var items = $('analyzing-list').children, i;
    analyzeTimers.forEach(clearTimeout); analyzeTimers = [];
    for (i = 0; i < items.length; i++) items[i].className = '';
    if (EMBED) { items[0].className = 'done'; return; } // 유저 플로우 안에서는 멈춘 화면으로 보여줌
    for (i = 0; i < items.length; i++) (function (k) {
      analyzeTimers.push(setTimeout(function () { items[k].className = 'done'; }, 700 * (k + 1)));
    })(i);
    analyzeTimers.push(setTimeout(function () {
      if (stack[stack.length - 1] !== 'analyzing') return;
      stack.pop(); go('result');
    }, 700 * items.length + 500));
  };

  /* 판정
     TODO: 사진 판단(가피 형태 확률)은 분석 모델을 연결해 받아와야 합니다. 지금은 품질이 괜찮은 사진이면
     "가피와 비슷하다"고 가정하고, 아래 문진 점수만 실제로 계산합니다. 점수와 기준(4점)은 예시 값입니다. */
  function compute() {
    var t = today(), s = state;
    var hasVisit = !!(s.region && s.region !== 'none' && s.dateStart);
    var end = s.dateEnd || s.dateStart, ref = s.onset ? parseYmd(s.onset) : t;
    var inWindow = hasVisit && diffDays(ref, s.dateStart) >= 6 && diffDays(ref, end) <= 21; // 물린 뒤 1~3주
    var season = hasVisit && [8, 9, 10].indexOf(s.dateStart.getMonth()) > -1;              // 9~11월
    var fever = s.symptoms.indexOf('발열') > -1;
    var score = (inWindow ? 2 : 0) + (season ? 1 : 0) + (hasVisit && s.activities.length ? 1 : 0) +
      (hasVisit && s.contact === '예' ? 1 : 0) + (s.symptoms.length ? 1 : 0) + (fever && s.symptoms.length >= 2 ? 1 : 0);
    var epiHigh = score >= 4;
    var photo = !s.photo ? 'none' : (s.photo.quality && !s.photo.quality.ok) ? 'poor' : 'ok';
    var type = s.forced || (photo === 'ok' ? (epiHigh ? 'high' : 'low') : 'unsure');
    var similar = photo === 'ok' && (type === 'high' || (type === 'low' && !epiHigh));
    return { type: type, photo: photo, similar: similar, hasVisit: hasVisit, inWindow: inWindow, epiHigh: epiHigh, fever: fever,
      daysSince: hasVisit ? diffDays(t, end) : null, watchUntil: hasVisit ? addDays(end, 21) : null };
  }

  // ---------- 7. 결과 ----------
  function row(iconName, label, sub, attr, disabled) {
    return '<li><button type="button" ' + attr + (disabled ? ' disabled' : '') + '><span class="lead-ico" data-icon>' + icon(iconName) + '</span>' +
      '<span class="grow">' + label + (sub ? '<small>' + sub + '</small>' : '') + '</span>' +
      (disabled ? '' : '<span class="end" data-icon>' + icon('right') + '</span>') + '</button></li>';
  }
  hooks.result = function () {
    var r = compute(), s = state, t = today(), body = $('result-body'), foot = $('result-foot');
    var badge = { high: '가능성 높음', low: '가능성 낮음', unsure: '판별 불가' }[r.type];
    var title, desc;
    if (r.type === 'high') {
      title = '진드기에 물렸을 가능성이 높아요';
      desc = '가까운 병원에서 진료를 받아보세요. 진드기에 물렸을 수 있다고 꼭 말해주세요.';
    } else if (r.type === 'low') {
      title = '진드기에 물렸을 가능성은 낮아요';
      desc = r.watchUntil && r.watchUntil > t ? '그래도 ' + md(r.watchUntil) + '까지는 열이나 발진이 생기는지 지켜봐 주세요.' : '그래도 열이나 발진이 생기면 병원에 가주세요.';
    } else {
      title = '지금 정보로는 판단하기 어려워요';
      desc = (r.photo === 'none' ? '사진이 없어 딱지 모양을 확인하지 못했어요.' : r.photo === 'poor' ? '사진이 흐리거나 어두워 딱지 모양을 확인하지 못했어요.' : '딱지 모양이 뚜렷하지 않아 판단하지 못했어요.') +
        (r.epiHigh || r.fever ? ' 증상이 있으니 병원에서 진료를 받아보는 게 좋아요.' : '');
    }
    var why = [];
    why.push(['사진', r.photo === 'none' ? '사진이 없어요.' : r.photo === 'poor' ? '선명하지 않아 모양을 확인하기 어려워요.'
      : r.type === 'unsure' ? '딱지 모양이 뚜렷하지 않아요.' : r.similar ? '<b>딱지 모양이 가피와 비슷해요.</b>' : '딱지 모양이 가피와 달라 보여요.']);
    why.push(['다녀온 곳', !r.hasVisit ? '최근에 야외에 다녀온 적이 없어요.'
      : (r.inWindow ? '<b>' : '') + esc(shortRegion()) + '에 다녀온 지 ' + (r.daysSince === 0 ? '하루가 안 됐어요.' : r.daysSince + '일 지났어요.') + (r.inWindow ? '</b>' : '') +
        (r.inWindow ? ' 증상이 나타나는 시기(1~3주)에 해당해요.' : ' 증상이 흔히 나타나는 시기(1~3주)는 아니에요.')]);
    why.push(['증상', s.symptoms.length ? '<b>' + s.symptoms.join(', ') + '</b>' + (s.onset ? ' (' + md(parseYmd(s.onset)) + '부터)' : '') : '지금은 증상이 없어요.']);

    // UI 시연용 데이터. 판별 불가 화면에서는 확률 숨김.
    var demoPercent = { high: 87.34, low: 12.66 }[r.type];
    var probabilityHtml = Number.isFinite(demoPercent)
      ? '<div class="result-probability">' + '<span>가피 확률 (예시)</span>' +
        '<strong>' + demoPercent.toFixed(2) + '%</strong>' +
        '</div>'
      : '';

    body.innerHTML =
      // 확률 숫자가 없으면(판별 불가) 제목이 숫자 자리에 들어가 배지와 같은 줄에 놓임
      '<div class="result-summary">' +
        (probabilityHtml || '<h1 class="title">' + title.replace('정보로는 ', '정보로는<br>') + '</h1>') +
        '<span class="badge ' + r.type + '">' + badge + '</span>' +
      '</div>' +
      // 확률 숫자가 있을 때는 숫자가 주인공이라, 아래 문장은 작게 줄이고 결과 색을 입힘
      (probabilityHtml ? '<h1 class="title result-line ' + r.type + '">' + title + '</h1>' : '') +
      // 사진 분석
      '<div id="result-photo"></div>' +
      '<p class="desc">' + desc + '</p>' +
      '<ul class="reasons">' + why.map(function (w) { return '<li><span>' + w[0] + '</span><span>' + w[1] + '</span></li>'; }).join('') + '</ul>' +
      '<p class="hint">사진 판단은 예시예요. 분석 모델이 연결되면 실제 결과로 바뀌어요.</p>' +
      (r.type === 'high' ? '<p class="alert">열이 심하거나 의식이 흐려지면 바로 119에 전화하거나 응급실로 가세요.</p>' : '') +
      '<h2 class="section">자세히 보기</h2><ul class="rows">' +
      row('list', '입력한 내용', '', 'data-go="detail-record"') +
      (Number.isFinite(demoPercent) ? row('chart', '경과 보기', '', 'data-go="progress"') : '') +
      (r.type === 'high' ? '' : row('pin', '가까운 의원 찾기', '', 'data-go="clinic"')) + '</ul>';

    renderResultPhoto(s.photo, r);

    if (r.type === 'high') foot.innerHTML = '<button type="button" class="cta" data-go="clinic">가까운 의원 찾기</button><button type="button" class="text-link" id="result-home">처음으로 돌아가기</button>';
    else if (r.type === 'low') foot.innerHTML = '<button type="button" class="cta" id="result-home">처음으로 돌아가기</button>';
    else foot.innerHTML = '<button type="button" class="cta" id="result-retake">사진 다시 찍기</button><button type="button" class="text-link" id="result-home">처음으로 돌아가기</button>';
    $('result-home').addEventListener('click', home);
    if ($('result-retake')) $('result-retake').addEventListener('click', function () { state.after = 'analyze'; state.forced = null; go('photo-guide'); });
    document.querySelectorAll('#demo-results button').forEach(function (b) { b.classList.toggle('on', (b.dataset.type || null) === state.forced); });
  };

  // ---------- 8-1. 사진 분석 ----------
  function renderResultPhoto(photo, r) {
    var body = $('result-photo');
    if (!photo) return;

    var showHeat = r.type === 'high' && r.similar && !!photo.heat;

    body.innerHTML =
      '<div class="heat ' + (showHeat ? 'real' : 'off') + '">' +
        '<img src="' + esc(photo.url) + '" alt="선택한 사진">' +
        (showHeat
          ? '<img class="heat-img" src="' + esc(photo.heat) + '" alt="예시 분석 강조 영역">'
          : '') +
      '</div>' +
      (showHeat
        ? '<button type="button" class="text-link heat-toggle" aria-pressed="true">' +
            '표시 끄기' +
          '</button>'
        : '');

    if (showHeat) {
      var heat = body.querySelector('.heat');
      var toggle = body.querySelector('.heat-toggle');

      toggle.addEventListener('click', function () {
        var off = heat.classList.toggle('off');
        toggle.textContent = off ? '표시 켜기' : '표시 끄기';
        toggle.setAttribute('aria-pressed', String(!off));
      });
    }
  }

  // ---------- 8-2. 입력한 내용 ----------
  hooks['detail-record'] = function () {
    var s = state, visit = s.region && s.region !== 'none', rows = [];
    rows.push(['사진', s.photo ? '<img src="' + s.photo.url + '" alt="찍은 사진">' : '없음', 'photo-guide']);
    rows.push(['다녀온 곳', !s.region ? '입력 안 함' : visit ? esc(s.region) : '야외에 다녀온 적 없음', 'region']);
    if (visit) {
      rows.push(['다녀온 날짜', dateText() || '입력 안 함', 'date']);
      rows.push(['야외 활동', s.activities.length ? s.activities.join(', ') : '입력 안 함', 'activity']);
      rows.push(['풀·흙 접촉', s.contact || '입력 안 함', 'activity']);
    }
    rows.push(['증상', s.symptoms.length ? s.symptoms.join(', ') : s.noSymptom ? '없음' : '입력 안 함', 'symptom']);
    if (s.symptoms.length) rows.push(['증상 시작일', s.onset ? mdw(parseYmd(s.onset)) : '입력 안 함', 'symptom']);
    $('record-list').innerHTML = rows.map(function (r) {
      return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd><button type="button" data-edit="' + r[2] + '" aria-label="' + r[0] + ' 수정">수정</button></div>';
    }).join('');
  };

  // ---------- 8-3. 경과 보기 ----------
  /* 사진을 이틀 간격으로 4번 찍었다고 가정한 예시 화면입니다. 날짜, 확률, 설명은 모두 예시 값이고
     마지막 값만 결과 화면의 확률과 맞춰 두었습니다. '가능성 높음'은 단계별 예시 사진 4장을 쓰고,
     '가능성 낮음'은 같은 예시 사진을 옅게 바꿔 씁니다.
     TODO: 실제로는 저장된 사진 기록과 분석 모델 결과를 받아와야 합니다. */
  var PROGRESS = {
    high: { values: [41.2, 58.7, 73.1, 87.34], notes: ['붉은 기가 조금 보여요', '붉은 부위가 넓어졌어요', '가운데에 딱지가 생겼어요', '검은 딱지가 뚜렷해요'],
      // 날짜순 예시 사진. null 자리에는 사진 확인 화면에 쓰는 예시 사진이 들어감
      photos: ['progress-1.jpg', 'progress-2.jpg', null, 'progress-4.jpg'] },
    low: { values: [6.1, 8.4, 10.9, 12.66], notes: ['붉은 기가 조금 보여요', '크기는 그대로예요', '가운데가 조금 어두워졌어요', '딱지 모양이 뚜렷하지 않아요'] }
  };
  function progressChart(values, labels) {
    var W = 318, H = 190, L = 34, R = 2, T = 34, B = 30, n = values.length;
    var x = function (i) { return L + 20 + (W - L - R - 44) * i / (n - 1); };
    var y = function (v) { return T + (H - T - B) * (1 - v / 100); };
    var pts = values.map(function (v, i) { return x(i).toFixed(1) + ' ' + y(v).toFixed(1); });
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="가피 확률 변화: ' +
      values.map(function (v, i) { return labels[i] + ' ' + Math.round(v) + '%'; }).join(', ') + '">';
    [0, 50, 100].forEach(function (g) {
      svg += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(g) + '" y2="' + y(g) + '"/>' +
        '<text class="axis" x="' + (L - 8) + '" y="' + (y(g) + 3.5) + '" text-anchor="end">' + g + '%</text>';
    });
    svg += '<path class="area" d="M' + pts.join(' L') + ' L' + x(n - 1).toFixed(1) + ' ' + y(0) + ' L' + x(0).toFixed(1) + ' ' + y(0) + ' Z"/>' +
      '<path class="line" d="M' + pts.join(' L') + '"/>';
    values.forEach(function (v, i) {
      var last = i === n - 1;
      svg += '<circle class="dot' + (last ? ' now' : '') + '" cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="' + (last ? 6 : 4.5) + '"/>' +
        '<text class="val' + (last ? ' now' : '') + '" x="' + x(i).toFixed(1) + '" y="' + (y(v) - 13).toFixed(1) + '" text-anchor="middle">' + Math.round(v) + '%</text>' +
        '<text class="day' + (last ? ' now' : '') + '" x="' + x(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + labels[i] + '</text>';
    });
    return svg + '</svg>';
  }
  hooks.progress = function () {
    var r = compute(), d = PROGRESS[r.type] || PROGRESS.high, t = today(), n = d.values.length;
    var days = d.values.map(function (v, i) { return addDays(t, -2 * (n - 1 - i)); });
    var labels = days.map(function (day, i) { return i === n - 1 ? '오늘' : (day.getMonth() + 1) + '.' + day.getDate(); });
    var rise = Math.round(d.values[n - 1] - d.values[0]);
    var url = state.photo ? state.photo.url : samplePhoto().url;
    var list = '';
    for (var i = n - 1; i >= 0; i--) {
      var diff = i ? Math.round(d.values[i]) - Math.round(d.values[i - 1]) : null;
      var real = !!d.photos; // 단계별 사진이 있으면 그대로, 없으면 같은 사진을 옅게 바꿔 씀
      list += '<li><img' + (real ? '' : ' class="s' + i + '"') + ' src="' + esc(real && d.photos[i] ? d.photos[i] : url) + '" alt="">' +
        '<span class="grow"><b>' + md(days[i]) + (i === n - 1 ? ' · 오늘' : '') + '</b><small>' + d.notes[i] + '</small></span>' +
        '<span class="num"><b>' + Math.round(d.values[i]) + '%</b><small>' + (diff === null ? '첫 사진' : '+' + diff + '%p') + '</small></span></li>';
    }
    $('progress-body').innerHTML =
      '<h1 class="title">가피 확률이 ' + (2 * (n - 1)) + '일 동안<br>' + rise + '%p 올랐어요</h1>' +
      '<p class="desc">' + (r.type === 'low' ? '조금씩 오르고 있지만 아직 낮은 편이에요.' : '사진을 찍을 때마다 딱지가 가피와 더 비슷해지고 있어요.') + '</p>' +
      '<div class="trend"><p>가피 확률 (예시)</p>' + progressChart(d.values, labels) + '</div>' +
      '<h2 class="section">사진 기록 ' + n + '장</h2><ul class="shots">' + list + '</ul>' +
      '<p class="hint">사진과 확률은 예시예요. 분석 모델이 연결되면 실제 기록으로 바뀌어요.</p>';
  };
  $('progress-add').addEventListener('click', function () { state.after = 'analyze'; state.forced = null; go('photo-guide'); });

  // ---------- 8-4. 가까운 의원 ----------
  // TODO: 실제 위치 권한 요청과 지도·의원 검색 API 연결
  var located = false;
  function renderClinic() {
    $('clinic-ask').hidden = located; $('clinic-ask-foot').hidden = located; $('clinic-found').hidden = !located;
    if (!located) return;
    var ul = $('clinic-list');
    ul.innerHTML = '';
    CLINICS.forEach(function (c) {
      var li = document.createElement('li');
      li.innerHTML = '<button type="button"><span class="grow">' + c.name + '<small>' + c.dept + ', ' + c.dist + '</small></span><span class="end" data-icon>' + icon('right') + '</span></button>';
      li.firstChild.addEventListener('click', function () {
        $('clinic-name').textContent = c.name;
        $('clinic-sub').textContent = c.dept + ', 현재 위치에서 ' + c.dist;
        $('clinic-info').innerHTML = '<div><dt>주소</dt><dd>' + c.addr + '</dd></div><div><dt>진료 시간</dt><dd>' + c.hours + '</dd></div>';
        openSheet('clinic-sheet');
      });
      ul.appendChild(li);
    });
  }
  $('clinic-locate').addEventListener('click', function () { located = true; renderClinic(); });
  $('clinic-call').addEventListener('click', function () { toast('예시 화면이라 전화가 연결되지 않아요'); });
  $('clinic-route').addEventListener('click', function () { toast('예시 화면이라 길찾기가 열리지 않아요'); });
  hooks.clinic = renderClinic;

  // ---------- 확인용 패널 (실제 앱에는 없음) ----------
  var SCREENS = [['start', '시작'], ['photo-guide', '1. 사진 준비'], ['photo-check', '1. 사진 확인'], ['region', '2. 다녀온 곳'], ['date', '3. 다녀온 날짜'],
    ['activity', '4. 야외 활동'], ['symptom', '5. 증상'], ['analyzing', '분석 중'], ['result', '결과'],
    ['detail-record', '입력한 내용'], ['progress', '경과 보기'], ['clinic', '가까운 의원']];
  function fillSample() { // 비어 있는 항목만 예시 값으로 채움
    var s = state;
    if (!s.photo) s.photo = samplePhoto();
    if (!s.region) s.region = '경기 가평군';
    if (!s.dateStart) { s.dateStart = addDays(today(), -10); s.dateEnd = s.dateStart; }
    if (!s.activities.length) s.activities = ['등산', '풀밭 활동'];
    if (!s.contact) s.contact = '예';
    if (!s.symptoms.length && !s.noSymptom) { s.symptoms = ['발열', '두통']; s.onset = ymd(addDays(today(), -2)); }
  }
  SCREENS.forEach(function (sc, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = sc[1]; b.dataset.name = sc[0];
    b.addEventListener('click', function () {
      closeSheets(); state.after = null;
      if (i > 1) fillSample();
      var path = ['start'];
      if (i >= 9) path.push('result');
      if (i > 0) path.push(sc[0]);
      stack = path; show(sc[0]);
    });
    $('demo-screens').appendChild(b);
  });
  [[null, '입력한 대로'], ['high', '가능성 높음'], ['low', '가능성 낮음'], ['unsure', '판별 불가']].forEach(function (r) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = r[1]; if (r[0]) b.dataset.type = r[0];
    b.addEventListener('click', function () { closeSheets(); fillSample(); state.forced = r[0]; state.after = null; stack = ['start', 'result']; show('result'); });
    $('demo-results').appendChild(b);
  });
  $('demo-reset').addEventListener('click', function () { closeSheets(); located = false; home(); });

  // 유저 플로우 페이지(flow.html)에서 카드를 누르면 index.html#화면이름 으로 들어옵니다.
  function openFromHash() {
    var h = location.hash.slice(1), b;
    if (!h) return;
    if (h === 'detail-photo') h = 'result';
    if (h === 'progress-low') { document.querySelector('#demo-results button[data-type="low"]').click(); go('progress'); return; }
    if (h === 'info') { closeSheets(); state.after = null; stack = ['start']; show('start'); openSheet('info-sheet'); return; }
    if (h.indexOf('result-') === 0) { b = document.querySelector('#demo-results button[data-type="' + h.slice(7) + '"]'); if (b) b.click(); return; }
    if (h === 'clinic-sheet') {
      document.querySelector('#demo-screens button[data-name="clinic"]').click();
      located = true; renderClinic();
      $('clinic-list').querySelector('button').click();
      return;
    }
    b = document.querySelector('#demo-screens button[data-name="' + h + '"]');
    if (b) b.click();
  }
  window.addEventListener('hashchange', openFromHash);

  show('start');
  openFromHash();
})();
