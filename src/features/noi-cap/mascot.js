// Presentation-only reaction. Never changes the board, points, input lock or timer.
const STREAK_WINDOW_MS = 4000;

export function createMascotFeedback(element) {
  let lastMatchAt = null;
  let serial = 0;

  return {
    match(now) {
      const consecutive = lastMatchAt !== null && now - lastMatchAt <= STREAK_WINDOW_MS;
      lastMatchAt = now;
      delete element.dataset.cheer;
      if (consecutive) element.dataset.cheer = String(++serial % 2);
    },
    reset() {
      lastMatchAt = null;
      delete element.dataset.cheer;
    },
  };
}
