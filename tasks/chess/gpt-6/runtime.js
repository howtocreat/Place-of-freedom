'use strict';

function createSearchJob(core, engine, position, options, onProgress, forceSlices = false) {
  const fen = core.toFen(position);
  const history = { lo: position.repLo.slice(), hi: position.repHi.slice() };
  let worker, url, timer, iterator, cancelled = false;
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });

  function releaseWorker() {
    if (worker) worker.terminate();
    if (url) URL.revokeObjectURL(url);
    worker = url = null;
  }

  function sliced() {
    if (cancelled || iterator) return;
    releaseWorker();
    iterator = engine.search(core.fromFen(fen, history), options);
    function pump() {
      if (cancelled) return;
      const frameEnd = performance.now() + 11;
      try {
        do {
          const next = iterator.next();
          if (next.done) {
            resolve({ result: next.value, transport: 'slices' });
            return;
          }
          if (next.value.type === 'depth') onProgress(next.value);
        } while (performance.now() < frameEnd);
        timer = setTimeout(pump, 0);
      } catch (error) {
        reject(error);
      }
    }
    timer = setTimeout(pump, 0);
  }

  if (forceSlices) {
    sliced();
  } else {
    try {
      const dispatch = function () {
        self.onmessage = function ({ data }) {
          try {
            const core = createChessCore(createChessHash, createChessNotation);
            const engine = createChessEngine(core, createChessBook(core));
            const search = engine.search(core.fromFen(data.fen, data.history), data.options);
            for (let next = search.next(); ; next = search.next()) {
              if (next.done) {
                self.postMessage({ type: 'done', result: next.value });
                break;
              }
              if (next.value.type === 'depth') self.postMessage(next.value);
            }
          } catch {
            self.postMessage({ type: 'fallback' });
          }
        };
      };
      const source = [createChessHash, createChessNotation, createChessCore, createChessBook, createChessEngine]
        .map(fn => fn.toString()).join('\n');
      url = URL.createObjectURL(new Blob(["'use strict';\n", source, '\n(', dispatch.toString(), ')();'], { type: 'text/javascript' }));
      worker = new Worker(url);
      worker.onmessage = ({ data }) => {
        if (cancelled || iterator) return;
        if (data.type === 'depth') onProgress(data);
        else if (data.type === 'done') {
          releaseWorker();
          resolve({ result: data.result, transport: 'worker' });
        } else if (data.type === 'fallback') sliced();
      };
      worker.onerror = event => {
        event.preventDefault();
        sliced();
      };
      worker.onmessageerror = sliced;
      worker.postMessage({ fen, history, options });
    } catch {
      sliced();
    }
  }

  return {
    promise,
    cancel() {
      cancelled = true;
      clearTimeout(timer);
      releaseWorker();
      if (iterator) iterator.return();
      resolve(null);
    }
  };
}
