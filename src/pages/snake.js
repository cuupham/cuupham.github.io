import { ButtonDirections, KeyboardDirections, SwipeDirections } from '../features/snake/direction-inputs.js';
import { SnakeGame } from '../features/snake/snake-game.js';
import { initThemeToggle } from '../features/theme/theme-toggle.js';
import { initReveal } from '../features/reveal/reveal.js';

initThemeToggle();
initReveal();

const game = document.querySelector('.game');
const inputs = [
  new KeyboardDirections(game),
  new ButtonDirections(game.querySelectorAll('[data-direction]')),
  new SwipeDirections(game.querySelector('#board')),
];

new SnakeGame(game, inputs);
