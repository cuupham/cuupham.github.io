import { ButtonDirections, KeyboardDirections, SwipeDirections } from '../features/snake/direction-inputs.js';
import { SnakeGame } from '../features/snake/snake-game.js?v=cc000303330f';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const gameEl = document.querySelector('.game');
const inputs = [
  new KeyboardDirections(gameEl),
  new ButtonDirections(gameEl.querySelectorAll('[data-direction]')),
  new SwipeDirections(gameEl.querySelector('#board')),
];

new SnakeGame(gameEl, inputs);
