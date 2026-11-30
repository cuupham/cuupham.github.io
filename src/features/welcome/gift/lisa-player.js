const lisaFile = new URL('../../../../assets/rig-lab/characters.riv', import.meta.url);
const runtimeSource = 'https://cdn.jsdelivr.net/npm/@rive-app/canvas-lite@2.40.1/rive.js';
// Cấu hình Rive của Lisa — một chỗ duy nhất biết tên artboard/state machine/thuộc tính.
const LISA_CONFIG = {
  artboard: 'Lisa',
  stateMachine: 'Rig',
  activeProperty: 'active',
  progressProperty: 'revealProgress',
};
let runtimePromise;
let loadedVersion;

function assetVersion(response) {
  return [
    response.status,
    response.headers.get('etag'),
    response.headers.get('last-modified'),
    response.headers.get('content-length'),
  ].join(':');
}

function loadRuntime() {
  runtimePromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = runtimeSource;
    script.onload = () => window.rive?.Rive ? resolve(window.rive) : reject(new Error('Rive runtime unavailable'));
    script.onerror = () => {
      script.remove();
      reject(new Error('Rive runtime failed to load'));
    };
    document.head.append(script);
  }).catch(error => {
    runtimePromise = undefined;
    throw error;
  });
  return runtimePromise;
}

export async function mountLisa(canvas, signal) {
  const [runtime, buffer] = await Promise.all([
    loadRuntime(),
    fetch(lisaFile, { signal, cache: 'no-cache' }).then(response => {
      if (!response.ok) throw new Error(`Lisa asset unavailable (${response.status})`);
      loadedVersion = assetVersion(response);
      return response.arrayBuffer();
    }),
  ]);
  if (signal.aborted) throw signal.reason;
  return new Promise((resolve, reject) => {
    const resize = new ResizeObserver(() => animation.resizeDrawingSurfaceToCanvas());
    const abort = () => fail(signal.reason);
    function fail(error) {
      resize.disconnect();
      animation.cleanup();
      signal.removeEventListener('abort', abort);
      reject(error);
    }
    const animation = new runtime.Rive({
      buffer,
      canvas,
      artboard: LISA_CONFIG.artboard,
      stateMachines: LISA_CONFIG.stateMachine,
      autoplay: true,
      autoBind: true,
      onLoad: () => {
        const model = animation.viewModelInstance;
        const active = model?.boolean(LISA_CONFIG.activeProperty);
        const revealProgress = model?.number(LISA_CONFIG.progressProperty);
        if (!active || !revealProgress) {
          fail(new Error('Lisa playback properties are unavailable'));
          return;
        }
        canvas.hidden = false;
        animation.resizeDrawingSurfaceToCanvas();
        resize.observe(canvas);
        resolve({ animation, active, revealProgress });
      },
      onLoadError: () => fail(new Error('Lisa file failed to load')),
    });
    signal.addEventListener('abort', abort, { once: true });
  });
}

export function watchLocalLisa() {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return;
  const localPollInterval = 3000;
  let lastVersion;
  let timer;
  let visitController;

  async function check(signal) {
    try {
      const response = await fetch(lisaFile, { method: 'HEAD', cache: 'no-store', signal });
      if (signal.aborted) return;
      const version = assetVersion(response);
      const current = loadedVersion ?? lastVersion;
      if (response.ok && current && version !== current) {
        location.reload();
        return;
      }
      lastVersion = version;
    } catch {
      // Keep the current art visible if the development server drops out.
    }
    if (!signal.aborted) timer = setTimeout(check, localPollInterval, signal);
  }

  function start() {
    visitController = new AbortController();
    check(visitController.signal);
  }

  window.addEventListener('pagehide', () => {
    visitController.abort();
    clearTimeout(timer);
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) start();
  });
  start();
}
