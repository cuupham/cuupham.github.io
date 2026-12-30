export function sameToken(a, b) {
  return Boolean(a && b && a.runId === b.runId && a.stageId === b.stageId
    && a.revision === b.revision && a.transitionId === b.transitionId);
}

export function createShuffleController({ workerUrl, buildShuffle, onCommit }) {
  let worker;
  let workerJob = null;

  function finishShuffle(token, result) {
    if (!sameToken(workerJob?.token, token)) return;
    workerJob = null;
    onCommit(token, result);
  }

  function fallbackShuffle(request) {
    // Keep Cancel responsive before the bounded synchronous fallback begins.
    setTimeout(() => {
      if (!sameToken(workerJob?.token, request.token)) return;
      let result;
      try { result = buildShuffle(request); } catch {}
      finishShuffle(request.token, result);
    }, 0);
  }

  function start(request) {
    if (!request || sameToken(workerJob?.token, request.token)) return;
    workerJob = request;
    try {
      if (!worker) {
        const instance = new Worker(workerUrl, { type: 'module' });
        worker = instance;
        const recover = () => {
          if (worker !== instance) return;
          instance.terminate();
          worker = null;
          if (workerJob) fallbackShuffle(workerJob);
        };
        instance.addEventListener('message', ({ data }) => {
          if (worker === instance) finishShuffle(data?.token, data?.result);
        });
        instance.addEventListener('error', recover);
        instance.addEventListener('messageerror', recover);
      }
      worker.postMessage(request);
    } catch {
      worker?.terminate();
      worker = null;
      // Some browsers reject module workers before the load event.
      fallbackShuffle(request);
    }
  }

  function cancelIfMatches(token) {
    if (sameToken(workerJob?.token, token)) workerJob = null;
  }

  function syncFromState(nextRequest, prevRequest) {
    if (nextRequest == null) cancelIfMatches(prevRequest?.token);
    if (nextRequest && nextRequest !== prevRequest) start(nextRequest);
  }

  return { start, cancelIfMatches, syncFromState };
}
