import { WelcomeGate } from '../features/welcome/welcome-gate.js';
import { WelcomeScene } from '../features/welcome/welcome-scene.js';

const welcome = document.querySelector('#welcome');
const library = document.querySelector('#library');
const scene = new WelcomeScene(welcome.querySelector('.welcome-scene'));
const gate = new WelcomeGate(welcome, library, scene);

gate.show();
window.addEventListener('pageshow', event => {
  if (event.persisted) gate.show();
});
