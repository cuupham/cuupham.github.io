const { expect } = require('@playwright/test');

const objectArt = /\/assets\/images\/games\/game-objects\/([a-z-]+)\.svg(?:\?.*)?$/;
const sources = ['apple', 'star', 'flower', 'butterfly', 'strawberry'];

async function observeArt(page, rejectAppleCopy = false) {
  const requests = [];
  page.on('request', request => {
    const type = objectArt.exec(request.url())?.[1];
    if (type) requests.push(type);
  });
  await page.addInitScript(({ pattern, rejectAppleCopy }) => {
    const asset = new RegExp(pattern);
    const decode = HTMLImageElement.prototype.decode;
    const state = { calls: [], decoded: [], rejected: [] };
    window.countArtState = state;
    HTMLImageElement.prototype.decode = function () {
      const type = asset.exec(this.src)?.[1];
      if (!type) return decode.call(this);
      const second = rejectAppleCopy && type === 'apple' && state.calls.filter(source => source === type).length === 1;
      state.calls.push(type);
      return decode.call(this).then(() => {
        // Reject one detached copy after a successful real download and decode.
        if (second) throw new DOMException('Test decode rejection', 'EncodingError');
        state.decoded.push(type);
      }).catch(error => {
        state.rejected.push(type);
        throw error;
      });
    };
  }, { pattern: objectArt.source, rejectAppleCopy });
  return requests;
}

const artState = page => page.evaluate(() => window.countArtState);
async function expectWarm(page, type) {
  await expect.poll(async () => (await artState(page)).decoded.filter(asset => asset === type).length).toBe(16);
}

module.exports = { objectArt, sources, observeArt, artState, expectWarm };
