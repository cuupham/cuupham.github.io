import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { artSize, boxOrigin, giftArt, lidFrame, posterArt, supportHandOrigin } from '../../src/features/welcome/gift/layout.js';

const [body, box, supportHand, lid, arm] = await Promise.all(
  [giftArt.body, giftArt.box, giftArt.supportHand, giftArt.lid, giftArt.arm].map(url => loadImage(fileURLToPath(url))),
);
const { width, height } = artSize;
const canvas = createCanvas(width, height);
const context = canvas.getContext('2d');
context.drawImage(body, 0, 0);
context.drawImage(box, boxOrigin.x, boxOrigin.y);
context.drawImage(supportHand, supportHandOrigin.x, supportHandOrigin.y);
context.drawImage(lid, lidFrame.x, lidFrame.y, lidFrame.width, lidFrame.height);
context.drawImage(arm, 0, 0);
await writeFile(posterArt, await canvas.encode('webp', 92));
