import { ButtonDirections, KeyboardDirections } from '../features/snake/direction-inputs.js';
import { SnakeGame } from '../features/snake/snake-game.js';

const game = document.querySelector('.game');
const inputs = [new KeyboardDirections(game), new ButtonDirections(game.querySelectorAll('[data-direction]'))];

new SnakeGame(game, inputs);
