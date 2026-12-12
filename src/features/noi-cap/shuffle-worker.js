import { buildShuffle } from './generator.js';

self.addEventListener('message', ({ data: request }) => {
  let result = null;
  try {
    result = buildShuffle(request);
  } catch {
    // Invalid/stale requests may not charge a shuffle or crash the UI.
  }
  self.postMessage({ token: request?.token, result });
});
