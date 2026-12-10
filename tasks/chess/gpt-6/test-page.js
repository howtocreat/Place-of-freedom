'use strict';

(() => {
  const core = ChessCore;
  const engine = createChessEngine(core, createChessBook(core));
  const $ = id => document.getElementById(id);

  function result(list, text, pass) {
    const item = document.createElement('li');
    if (pass !== undefined) item.dataset.result = pass ? 'pass' : 'fail';
    item.textContent = text;
    list.append(item);
  }

  async function run() {
    $('rerun').disabled = true;
    $('test-summary').textContent = '正在测试…';
    delete $('test-summary').dataset.passed;
    $('test-results').replaceChildren();
    await new Promise(resolve => setTimeout(resolve, 20));
    const tests = chessTests(core, engine);
    let passed = 0;
    for (const test of tests) {
      try {
        test.run();
        result($('test-results'), '通过 · ' + test.name, true);
        passed++;
      } catch (error) {
        result($('test-results'), '失败 · ' + test.name + ' · ' + error.message, false);
      }
    }
    $('test-summary').textContent = passed + ' / ' + tests.length + ' 项通过';
    $('test-summary').dataset.passed = passed;
    $('rerun').disabled = false;
  }

  $('rerun').addEventListener('click', run);
  $('benchmark').addEventListener('click', async () => {
    $('benchmark').disabled = true;
    $('bench-results').replaceChildren();
    const cases = [
      ['入门', 'beginner'], ['进阶', 'casual'], ['高手', 'expert'],
      ['大师', 'master'], ['大师 · 备用时间切片', 'master', true]
    ];
    for (const [name, level, slices] of cases) {
      const p = core.fromFen(chessBenchmarkFen);
      const start = performance.now();
      const pending = createSearchJob(core, engine, p, { level }, () => {}, slices);
      try {
        const { result: found, transport } = await pending.promise;
        const wall = Math.round(performance.now() - start);
        result($('bench-results'), name + ' · ' + transport + ' · ' + core.san(p, found.move)
          + ' · 深度 ' + found.depth + ' · ' + wall + ' ms · ' + found.nodes.toLocaleString() + ' 节点', true);
      } catch (error) {
        result($('bench-results'), name + ' · ' + error.message, false);
      }
    }
    $('benchmark').disabled = false;
  });
  run();
})();
