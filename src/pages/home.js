import { STORY_OVERVIEW } from '../../data/story-overview.js';
import { ARTICLES } from '../../data/articles.js';
import { WelcomeGate } from '../features/welcome/welcome-gate.js';
import { WelcomeScene } from '../features/welcome/welcome-scene.js';
import { watchLocalLisa } from '../features/welcome/gift/lisa-player.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

const { storyCount, chapterTotal } = STORY_OVERVIEW;
const storyChip = document.querySelector('.gateway-card[href="/truyen/"] .stat-chip');
if (storyChip) storyChip.textContent = `${storyCount} truyện · ${chapterTotal} chương`;

const articleChip = document.querySelector('.gateway-card[href="/bai-viet/"] .stat-chip');
if (articleChip) articleChip.textContent = `${ARTICLES.length} bài viết`;

const aboutParagraph = document.querySelector('#ve p');
if (aboutParagraph) {
  for (const node of aboutParagraph.childNodes) {
    if (node.nodeType !== Node.TEXT_NODE) continue;
    node.data = node.data.replace(/\d+ truyện với \d+ chương để đọc/, `${storyCount} truyện với ${chapterTotal} chương để đọc`);
  }
}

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
