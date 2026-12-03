import { STORY_OVERVIEW } from '../../data/story-overview.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

const overviewCard = document.querySelector('[data-story-overview]');
if (overviewCard) {
  overviewCard.querySelector('.article-card-title').textContent = STORY_OVERVIEW.title;
  overviewCard.querySelector('.article-card-excerpt').textContent = STORY_OVERVIEW.excerpt;
}

initThemeToggle();
initReveal();
