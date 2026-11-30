// Watch the poster used by the welcome gate; the incomplete Rive rig is disabled.
const lisaFile = new URL('../../../../assets/rig-lab/lisa-idle.webp', import.meta.url);

function assetVersion(response) {
  return [
    response.status,
    response.headers.get('etag'),
    response.headers.get('last-modified'),
    response.headers.get('content-length'),
  ].join(':');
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
      const current = lastVersion;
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
