import { ButtonDirections, KeyboardDirections, SwipeDirections } from '../features/snake/direction-inputs.js?v=6edff04698c5';
import { SnakeGame } from '../features/snake/snake-game.js?v=5e976d5cd0ca';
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
