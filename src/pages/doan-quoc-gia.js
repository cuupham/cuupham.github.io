import { initClueQuiz } from '../features/quiz/clue-quiz.js?v=b0816b6b02f6';

const countries = [
  { iso: 'vn', name: 'Việt Nam', clues: ['Thủ đô Hà Nội.', 'Có vịnh Hạ Long.', 'Phở là món ăn quen thuộc.'] },
  { iso: 'jp', name: 'Nhật Bản', clues: ['Thủ đô Tokyo.', 'Có núi Phú Sĩ.', 'Nổi tiếng với món sushi.'] },
  { iso: 'kr', name: 'Hàn Quốc', clues: ['Thủ đô Seoul.', 'Có cung điện Gyeongbokgung.', 'Kim chi là món ăn quen thuộc.'] },
  { iso: 'cn', name: 'Trung Quốc', clues: ['Thủ đô Bắc Kinh.', 'Có Vạn Lý Trường Thành.', 'Gấu trúc lớn sống trong các rừng tre ở đây.'] },
  { iso: 'th', name: 'Thái Lan', clues: ['Thủ đô Bangkok.', 'Có chùa Wat Arun bên sông Chao Phraya.', 'Nổi tiếng với món pad Thái.'] },
  { iso: 'kh', name: 'Campuchia', clues: ['Thủ đô Phnom Penh.', 'Có quần thể đền Angkor.', 'Tiếng Khmer là ngôn ngữ chính thức.'] },
  { iso: 'la', name: 'Lào', clues: ['Thủ đô Viêng Chăn.', 'Có cố đô Luang Prabang.', 'Không giáp biển.'] },
  { iso: 'in', name: 'Ấn Độ', clues: ['Thủ đô New Delhi.', 'Có lăng Taj Mahal.', 'Sông Hằng chảy qua miền bắc.'] },
  { iso: 'eg', name: 'Ai Cập', clues: ['Thủ đô Cairo.', 'Có các kim tự tháp Giza.', 'Sông Nile chảy ra Địa Trung Hải tại đây.'] },
  { iso: 'fr', name: 'Pháp', clues: ['Thủ đô Paris.', 'Có tháp Eiffel.', 'Tiếng Pháp là ngôn ngữ chính thức.'] },
  { iso: 'it', name: 'Ý', clues: ['Thủ đô Rome.', 'Có đấu trường Colosseum.', 'Bán đảo chính có hình dáng giống chiếc ủng.'] },
  { iso: 'es', flagFormat: 'png', name: 'Tây Ban Nha', clues: ['Thủ đô Madrid.', 'Có cung điện Alhambra ở Granada.', 'Nổi tiếng với điệu flamenco.'] },
  { iso: 'de', name: 'Đức', clues: ['Thủ đô Berlin.', 'Có cổng Brandenburg.', 'Lễ hội Oktoberfest nổi tiếng diễn ra ở München.'] },
  { iso: 'gr', name: 'Hy Lạp', clues: ['Thủ đô Athens.', 'Có đền Parthenon.', 'Là quê hương của Thế vận hội cổ đại.'] },
  { iso: 'gb', name: 'Vương quốc Anh', clues: ['Thủ đô Luân Đôn.', 'Có tháp đồng hồ với chuông Big Ben.', 'Có di tích đá Stonehenge.'] },
  { iso: 'us', name: 'Hoa Kỳ', clues: ['Thủ đô Washington, D.C.', 'Có tượng Nữ thần Tự do.', 'Quốc kỳ có 50 ngôi sao.'] },
  { iso: 'ca', name: 'Canada', clues: ['Thủ đô Ottawa.', 'Quốc kỳ có hình lá phong.', 'Có thành phố Montréal.'] },
  { iso: 'mx', flagFormat: 'png', name: 'Mexico', clues: ['Quốc kỳ có hình đại bàng ngậm rắn.', 'Có di tích Chichén Itzá của người Maya.', 'Nổi tiếng với món taco.'] },
  { iso: 'br', name: 'Brazil', clues: ['Thủ đô Brasília.', 'Có tượng Chúa Cứu Thế ở Rio de Janeiro.', 'Tiếng Bồ Đào Nha là ngôn ngữ chính thức.'] },
  { iso: 'ar', name: 'Argentina', clues: ['Thủ đô Buenos Aires.', 'Nổi tiếng với điệu tango.', 'Có đỉnh Aconcagua thuộc dãy Andes.'] },
  { iso: 'au', name: 'Úc', clues: ['Thủ đô Canberra.', 'Có Nhà hát Opera Sydney.', 'Chuột túi là một biểu tượng của đất nước.'] },
  { iso: 'nz', name: 'New Zealand', clues: ['Thủ đô Wellington.', 'Chim kiwi là một biểu tượng của đất nước.', 'Gồm hai đảo chính là đảo Bắc và đảo Nam.'] },
];

initClueQuiz({
  questions: countries,
  subject: 'quốc gia',
  // Some clues describe the flag. Only show it after the answer is final.
  feedbackImage: country => `/assets/images/games/doan-quoc-gia/flags/${country.iso}.${country.flagFormat ?? 'svg'}`,
});

function setupCountryGuide() {
  const game = document.querySelector('[data-game-id="doan-quoc-gia"]');
  const guide = game.querySelector('#game-guide');
  const link = game.querySelector('.game-guide-link');
  const dialog = document.createElement('dialog');
  if (!guide || !link || typeof dialog.showModal !== 'function') return;

  // Keep the deck in place when the actual instructions move to the top layer.
  const space = document.createElement('div');
  space.hidden = true;
  space.setAttribute('aria-hidden', 'true');
  guide.before(space);
  dialog.className = 'country-guide-dialog';
  dialog.setAttribute('aria-labelledby', 'game-guide-heading');
  dialog.setAttribute('autofocus', '');
  dialog.innerHTML = '<form method="dialog"><button class="button">Đóng</button></form>';
  const close = dialog.querySelector('button');
  // Modal keystrokes must not bubble to the game's 1–4 answer shortcuts.
  document.body.append(dialog);

  function containBackdrop(event) {
    // Backdrop events target the dialog, but the browser can still pan the page.
    // Leave scrolling inside the dialog and browser zoom gestures untouched.
    if (event.target !== dialog || event.ctrlKey || event.metaKey || event.touches?.length > 1) return;
    const { clientX, clientY } = event.touches?.[0] ?? event;
    const { left, top, right, bottom } = dialog.getBoundingClientRect();
    if (clientX < left || clientX > right || clientY < top || clientY > bottom) event.preventDefault();
  }
  dialog.addEventListener('touchmove', containBackdrop, { passive: false });

  function restoreGuide() {
    if (dialog.open) return;
    document.removeEventListener('wheel', containBackdrop, true);
    space.after(guide);
    space.hidden = true;
  }

  dialog.addEventListener('close', restoreGuide);
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
    if (dialog.contains(guide)) restoreGuide();
    const rect = guide.getBoundingClientRect();
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop ?? 0;
    const left = viewport?.offsetLeft ?? 0;
    const bottom = top + (viewport?.height ?? innerHeight);
    const right = left + (viewport?.width ?? innerWidth);
    const header = document.fullscreenElement ? 0 : document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
    if (rect.width > 0 && rect.height > 0 &&
        rect.top >= Math.max(top, header) && rect.bottom <= bottom + .5 &&
        rect.left >= left && rect.right <= right + .5) {
      event.preventDefault();
      guide.focus({ preventScroll: true });
      return;
    }
    const style = getComputedStyle(guide);
    space.style.blockSize = rect.height + 'px';
    space.style.marginBlock = style.marginBlock;
    space.hidden = false;
    dialog.prepend(guide);
    // Native close returns to the focused opener, including on touch browsers
    // that do not normally focus a link when it is tapped.
    link.focus({ preventScroll: true });
    try {
      dialog.showModal();
    } catch {
      restoreGuide(); // Allow the original fragment link if the dialog cannot open.
      return;
    }
    event.preventDefault();
    // A listener on the dialog alone does not make backdrop wheels cancelable.
    document.addEventListener('wheel', containBackdrop, { capture: true, passive: false });
    if (dialog.scrollHeight > dialog.clientHeight + 1) {
      guide.focus({ preventScroll: true });
      dialog.scrollTop = 0;
    } else {
      close.focus({ preventScroll: true });
    }
  });
}

document.addEventListener('DOMContentLoaded', setupCountryGuide, { once: true });
