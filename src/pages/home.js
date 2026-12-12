import { STORY_OVERVIEW } from '../../data/story-overview.js?v=23cdda915e65';
import { ARTICLE_META } from '../../data/article-meta.js';
import { LISTED_GAMES } from '../../data/games.js?v=031953be9668';
import { gameRecord } from '../features/catalog/game-card.js?v=cca5af41efef';
import { getProgress } from '../features/novel/progress.js';
import { loadStoryInfo, nhanChuong, nhanTap, timTap, urlDocChuong } from '../features/novel/story-data.js';
import { WelcomeGate } from '../features/welcome/welcome-gate.js';
import { WelcomeScene } from '../features/welcome/welcome-scene.js';
import { watchLocalLisa } from '../features/welcome/gift/lisa-player.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

const { storyCount, chapterTotal } = STORY_OVERVIEW;
const gameCount = LISTED_GAMES.length;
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

function showLibraryDeepLink() {
  const target = location.hash === '#ve' ? about : location.hash === '#library' ? library : null;
  if (!target) return false;
  gate.dismiss();
  target.scrollIntoView();
  return true;
}

// The greeting is per visit; entry never writes a seen flag.
if (!showLibraryDeepLink()) gate.show();

window.addEventListener('hashchange', showLibraryDeepLink);

initThemeToggle();
initReveal();
watchLocalLisa();
window.addEventListener('pageshow', event => {
  if (event.persisted && !showLibraryDeepLink()) gate.show();
});

// Resume (L1-P2-15, R1): link the most recent valid destination — the last
// chapter with saved progress, or the last-played game. A saved chapter
// counts only if it still exists in the story (same check as the story
// detail resume banner); an invalid save falls through to the next most
// recent candidate instead of linking nowhere.
const resumeSection = document.querySelector('#resume-banner');
const resumeText = document.querySelector('#resume-text');
const resumeLink = document.querySelector('#resume-tiep');
let resumeRefresh = 0;

async function showResume() {
  const refresh = ++resumeRefresh;
  try {
    const candidates = [];
    for (const story of STORY_OVERVIEW.storyList) {
      const saved = getProgress(story.id);
      if (!saved) continue;
      const time = Date.parse(saved.updatedAt);
      if (!Number.isFinite(time)) continue;
      candidates.push({ time, kind: 'story', story, tap: saved.tap, chuong: saved.chuong });
    }
    for (const game of LISTED_GAMES) {
      const lastPlayed = gameRecord(game.id).lastPlayed;
      if (lastPlayed > 0) candidates.push({ time: lastPlayed, kind: 'game', game });
    }
    candidates.sort((a, b) => b.time - a.time);
    for (const candidate of candidates) {
      if (candidate.kind === 'game') {
        resumeText.textContent = `Bạn vừa chơi “${candidate.game.title}”.`;
        resumeLink.href = candidate.game.href;
        resumeLink.textContent = 'Chơi tiếp';
        resumeSection.hidden = false;
        return;
      }
      const info = await loadStoryInfo(candidate.story.id);
      if (refresh !== resumeRefresh) return;
      if (!info || !timTap(info, candidate.tap)?.cacChuong.some(chuong => chuong.id === candidate.chuong)) continue;
      const tapLabel = nhanTap(candidate.tap);
      const chuongLabel = nhanChuong(candidate.chuong);
      resumeText.textContent = `Bạn đang đọc dở “${candidate.story.title}” — ${tapLabel} · ${chuongLabel}.`;
      resumeLink.href = urlDocChuong(candidate.story.id, candidate.tap, candidate.chuong);
      resumeLink.textContent = `Đọc tiếp ${tapLabel} · ${chuongLabel}`;
      resumeSection.hidden = false;
      return;
    }
  } catch {
    // Failing to restore the shortcut must not block the main gateways.
  }
  if (refresh === resumeRefresh) {
    resumeSection.hidden = true;
    resumeLink.removeAttribute('href');
  }
}

void showResume();
window.addEventListener('pageshow', event => {
  if (event.persisted) void showResume();
});
