'use strict';

const ChessPieces = (() => {
  const bodies = {
    1: '<path d="M15 35c0-5 4-8 5-12-3-2-5-4-5-8a9 9 0 0 1 18 0c0 4-2 6-5 8 1 4 5 7 5 12z"/><path class="detail" d="M19 24h10"/>',
    2: '<path d="M12 35c0-8 7-11 12-17-4 1-8 4-12 5l-4-4c1-6 8-10 11-11l1-5 6 4c10 1 14 9 14 20v8z"/><path class="detail" d="M16 31c3-4 9-8 13-11M13 17l3-1"/><circle class="mark" cx="21" cy="13" r="1.5"/>',
    3: '<path d="M14 35c0-5 3-8 7-10-9-4-7-12 3-19 10 7 12 15 3 19 4 2 7 5 7 10z"/><circle cx="24" cy="5.8" r="3"/><path class="detail" d="m24 14 5 5m-9 7h8"/>',
    4: '<path d="m10 35 5-6V21l-4-4V8h6v5h4V8h6v5h4V8h6v9l-4 4v8l5 6z"/><path class="detail" d="M15 21h18M15 29h18m-11-4h4"/>',
    5: '<path d="m11 17 5 5 3-9 5 8 5-8 3 9 5-5-3 13 2 5H12l2-5z"/><circle cx="10" cy="14" r="3"/><circle cx="19" cy="10" r="3"/><circle cx="29" cy="10" r="3"/><circle cx="38" cy="14" r="3"/><circle cx="24" cy="7" r="3"/><path class="detail" d="M14 30h20"/>',
    6: '<path d="M24 12V3m-4 4h8" fill="none" stroke-width="2.4"/><path d="M12 35l3-6C7 23 7 14 13 13c4-1 8 2 11 6 3-4 7-7 11-6 6 1 6 10-2 16l3 6z"/><path class="detail" d="M15 29h18M24 19v8m-11-9c3-1 5 1 8 5m14-5c-3-1-5 1-8 5"/>'
  };
  const names = ['空格', '兵', '马', '象', '车', '后', '王'];
  const label = piece => piece ? (piece > 0 ? '白' : '黑') + names[Math.abs(piece)] : names[0];
  const art = {};
  for (const side of [1, -1]) {
    for (let type = 1; type <= 6; type++) {
      art[side * type] = '<svg aria-hidden="true" class="piece ' + (side > 0 ? 'ivory' : 'ebony') +
        '" viewBox="0 0 48 48"><g class="body">' + bodies[type] +
        '<path d="M12 35h24l3 4v3H9v-3z"/><path class="detail" d="M13 39h22"/></g></svg>';
    }
  }
  return { svg: piece => art[piece] || '', label, names };
})();
