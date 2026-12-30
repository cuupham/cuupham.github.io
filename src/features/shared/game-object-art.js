import { assetUrl } from './assets.js';

// Stable IDs and Vietnamese names are shared by games that draw these objects.
// Each original SVG has the same 64 × 64 coordinate space.
const ART_BASE = assetUrl('assets/images/games/game-objects/');
const names = Object.freeze({
  apple: 'quả táo',
  butterfly: 'con bướm',
  car: 'chiếc xe',
  flower: 'bông hoa',
  heart: 'trái tim',
  moon: 'mặt trăng',
  star: 'ngôi sao',
  strawberry: 'quả dâu',
  sun: 'mặt trời',
});

export const GAME_OBJECTS = Object.freeze(Object.fromEntries(
  Object.entries(names).map(([id, name]) => [
    id, Object.freeze({ name, src: `${ART_BASE}${id}.svg` }),
  ]),
));

export function createGameObjectImage(alt = '') {
  const image = document.createElement('img');
  image.alt = alt;
  image.width = image.height = 64;
  image.draggable = false;
  return image;
}

export function warmGameObjectArt(objects) {
  for (const { src } of objects) createGameObjectImage().src = src;
}
