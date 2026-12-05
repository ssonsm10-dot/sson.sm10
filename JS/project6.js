// Project 06 · 프로토타입의 "화면 둘러보기" 버튼
(() => {
  const frame = document.getElementById('pj6-proto-frame');
  const buttons = document.querySelectorAll('.pj6-proto-menu button');
  if (!frame || !buttons.length) return;
  const base = frame.getAttribute('src').split('#')[0];
  buttons.forEach(button => button.addEventListener('click', () => {
    buttons.forEach(b => b.classList.toggle('is-on', b === button));
    // 같은 화면을 다시 눌러도 이동하도록 주소를 한 번 비웠다가 넣습니다.
    frame.src = base + '#';
    requestAnimationFrame(() => { frame.src = base + '#' + button.dataset.screen; });
  }));
})();

// 전체 플로우: 그림의 비율에 맞춰 틀 높이를 정해 위아래 여백이 같게 합니다.
(() => {
  const frame = document.querySelector('.pj6-flow-frame iframe');
  if (!frame) return;
  const BAR = 65, PAD = 48, RATIO = 1160 / 2190; // flow.html의 상단 바 높이, 안쪽 여백, 판의 세로/가로 비율
  const fit = () => { frame.style.height = Math.round(BAR + PAD + (frame.clientWidth - PAD) * RATIO) + 'px'; };
  fit();
  window.addEventListener('resize', fit);
})();
