import { WelcomeGate } from '../features/welcome/welcome-gate.js';
import { WelcomeScene } from '../features/welcome/welcome-scene.js';
import { watchLocalLisa } from '../features/welcome/gift/lisa-player.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

const welcome = document.querySelector('#welcome');
const library = document.querySelector('#library');
const scene = new WelcomeScene(welcome.querySelector('.welcome-scene'));
const gate = new WelcomeGate(welcome, library, scene);
const about = document.querySelector('#ve');
const replay = document.querySelector('#welcome-replay');

function showAbout() {
  if (location.hash !== '#ve') return false;
  gate.dismiss();
  about.scrollIntoView();
  return true;
}

if (!showAbout()) {
  if (gate.seen) gate.dismiss();
  else gate.show();
}

replay.hidden = false;
replay.addEventListener('click', () => {
  if (location.hash === '#ve') {
    const url = new URL(location.href);
    url.hash = '';
    history.replaceState(history.state, '', url);
  }
  gate.replay();
});
window.addEventListener('hashchange', showAbout);

initThemeToggle();
initReveal();
watchLocalLisa();
window.addEventListener('pageshow', event => {
  if (event.persisted && !welcome.hidden && !showAbout() && gate.seen) gate.dismiss();
});
