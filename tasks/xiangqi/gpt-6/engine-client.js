"use strict";

function requestXiangqiMove(request, options = {}) {
  let worker = null, timer = null, startup = null, iterator = null, url = null, finished = false;
  let resolveResult, rejectResult;
  const promise = new Promise((resolve, reject) => {
    resolveResult = resolve;
    rejectResult = reject;
  });

  function cleanup() {
    clearTimeout(timer);
    clearTimeout(startup);
    worker?.terminate();
    if (url) URL.revokeObjectURL(url);
    worker = null;
    url = null;
  }
  function settle(result, error) {
    if (finished) return;
    finished = true;
    cleanup();
    if (error) rejectResult(error); else resolveResult(result);
  }

  function runSlice() {
    if (finished) return;
    const began = performance.now();
    try {
      iterator ||= globalThis.XiangqiSearch.search(request);
      do {
        const next = iterator.next();
        if (next.done) {
          settle({ ...next.value, transport: "slice" });
          return;
        }
      } while (performance.now() - began < 12);
      options.onSlice?.(performance.now() - began);
      timer = setTimeout(runSlice, 0);
    } catch (error) {
      settle(null, error);
    }
  }

  function fallback() {
    cleanup();
    if (!finished) timer = setTimeout(runSlice, 0);
  }

  if (options.forceSlice) {
    fallback();
  } else {
    try {
      const source = [
        '"use strict";',
        "const P = (" + createXiangqiPosition.toString() + ")();",
        "const F = (" + createXiangqiFormats.toString() + ")(P);",
        "const R = (" + createXiangqiRules.toString() + ")(P, F);",
        "const S = (" + createXiangqiSearch.toString() + ")(R);",
        'self.postMessage({ ready: true });',
        'self.onmessage = ({ data }) => {',
        '  try {',
        '    const it = S.search(data);',
        '    let next;',
        '    do { next = it.next(); } while (!next.done);',
        '    self.postMessage({ result: next.value });',
        '  } catch (error) { self.postMessage({ error: error.message }); }',
        '};'
      ].join("\n");
      url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
      worker = new Worker(url);
      worker.onmessage = ({ data }) => {
        if (data.ready) {
          clearTimeout(startup);
          worker?.postMessage(request);
        } else if (data.result) {
          settle({ ...data.result, transport: "worker" });
        } else {
          fallback();
        }
      };
      worker.onerror = event => { event.preventDefault(); fallback(); };
      startup = setTimeout(fallback, 1000);
    } catch {
      fallback();
    }
  }
  return { promise, cancel: () => settle(null) };
}

globalThis.requestXiangqiMove = requestXiangqiMove;
