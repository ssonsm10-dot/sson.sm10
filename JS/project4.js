/* PROJECT 04 — 선물 전달 인터랙션
   뚜껑을 누르면 포장되고(closed), 버튼을 누르면 전달된다(sent).
   움직임은 css/project4.css 가 data-state 값에 따라 처리한다. */
(function () {
  'use strict';

  var demo = document.querySelector('[data-gift-demo]');
  if (!demo) return;

  var supported = window.CSS && CSS.supports && CSS.supports('container-type: inline-size');
  if (!supported) return; // 기존 이미지가 그대로 보인다

  var screen = demo.querySelector('.gd-screen');
  var lid = demo.querySelector('.gd-lid');
  var send = demo.querySelector('.gd-send');
  var replay = demo.querySelector('.gd-replay');
  var status = demo.querySelector('.gd-status');
  if (!screen || !lid || !send || !replay) return;

  demo.classList.add('is-ready');

  function setState(next, message) {
    screen.setAttribute('data-state', next);
    lid.disabled = next !== 'open';
    send.disabled = next !== 'closed';
    replay.disabled = next !== 'sent';
    if (status && message) status.textContent = message;
  }

  lid.addEventListener('click', function () {
    if (screen.getAttribute('data-state') !== 'open') return;
    setState('closed', '선물을 포장했습니다. 선물 전달하기 버튼을 누를 수 있습니다.');
  });

  send.addEventListener('click', function () {
    if (screen.getAttribute('data-state') !== 'closed') return;
    setState('sent', '선물을 보냈습니다.');
  });

  replay.addEventListener('click', function () {
    // 되돌아가는 동안에는 움직임을 끄고, 다음 프레임에 다시 켠다
    screen.classList.add('is-resetting');
    setState('open', '처음 화면으로 돌아왔습니다.');
    void screen.offsetWidth;
    requestAnimationFrame(function () {
      screen.classList.remove('is-resetting');
      lid.focus({ preventScroll: true });
    });
  });

  setState('open');
})();
