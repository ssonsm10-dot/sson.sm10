/* 프로젝트 상세 페이지 공통 움직임 (메인화면과 같은 방식)
   스크롤 위치를 0~1 값으로 바꿔 CSS 변수(--p, --r)에 넣어 주면, css/detail.css가 그 값으로 모양을 바꿉니다. */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  if (reduce) return;

  /* 1) 부드러운 스크롤 (불러오지 못하면 평소 스크롤 그대로) */
  var s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/lenis@1.3.23/dist/lenis.min.js';
  s.onload = function () {
    if (!window.Lenis) return;
    var lenis = new window.Lenis({ duration: 1.1 });
    (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(performance.now());
  };
  document.head.appendChild(s);

  /* 2) 스크롤에 맞춰 나타날 요소 표시 */
  var fade = $$('.section-head, .detail-copy > p, .summary-card, .map-row, .feature-body, .flow-track, .detail-copy > .flow, .detail-figure .detail-caption, .feature-figure .detail-caption, .subsection-head, .subsection > p, .subsection > .flow, .compare-table-wrap, .stake-card, .stake-map');
  fade.forEach(function (el) { el.classList.add('sc'); });
  var imgs = $$('.detail-main-image, .feature-image, .detail-gallery-image, .challenge-market-image');
  imgs.forEach(function (el) { el.classList.add('rv-img'); });
  var header = document.querySelector('.detail-header');
  var nextPanel = document.querySelector('.next-project > .detail-container');

  /* 3) 스크롤할 때마다 값 계산 */
  var ticking = false;
  function update() {
    ticking = false;
    var vh = window.innerHeight, doc = document.documentElement;
    if (header) header.style.setProperty('--read-p', clamp(window.scrollY / Math.max(1, doc.scrollHeight - vh)).toFixed(4));
    fade.forEach(function (el) {
      var top = el.getBoundingClientRect().top - (parseFloat(el.dataset.shift) || 0);
      var p = clamp((vh * 0.96 - top) / (vh * 0.28));
      el.dataset.shift = ((1 - p) * 26).toFixed(1);                 // 이동시킨 만큼을 빼고 재서 값이 흔들리지 않게 함
      el.style.setProperty('--p', p.toFixed(3));
    });
    imgs.forEach(function (el) {
      var r = el.getBoundingClientRect();
      el.style.setProperty('--r', clamp((vh * 0.98 - r.top) / Math.min(r.height, vh * 0.7)).toFixed(3));
    });
    if (nextPanel) {
      var nr = nextPanel.getBoundingClientRect();
      nextPanel.style.setProperty('--p', clamp((vh - nr.top) / (vh * 0.32)).toFixed(3));
    }
  }
  function request() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request);
  window.addEventListener('load', request);
  update();
})();
