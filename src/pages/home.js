import { STORY_OVERVIEW } from '../../data/story-overview.js';
import { ARTICLE_META } from '../../data/article-meta.js';
import { WelcomeGate } from '../features/welcome/welcome-gate.js';
import { WelcomeScene } from '../features/welcome/welcome-scene.js';
import { watchLocalLisa } from '../features/welcome/gift/lisa-player.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

const { storyCount, chapterTotal, gameCount } = STORY_OVERVIEW;
const storyChip = document.querySelector('.gateway-card[href="/truyen/"] .stat-chip');
if (storyChip) storyChip.textContent = `${storyCount} truyện · ${chapterTotal} chương`;

const gamesGateway = document.querySelector('.gateway-card[href="/games/"]');
const gamesChip = gamesGateway?.querySelector('.stat-chip');
if (gamesChip) gamesChip.textContent = `${gameCount} trò chơi`;

const gamesDescription = gamesGateway?.querySelector('.gateway-desc');
if (gamesDescription) {
  gamesDescription.textContent = gamesDescription.textContent.replace(/\d+ trò chơi nhỏ/, `${gameCount} trò chơi nhỏ`);
}

const articleChip = document.querySelector('.gateway-card[href="/bai-viet/"] .stat-chip');
if (articleChip) articleChip.textContent = `${ARTICLE_META.length} bài viết`;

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
