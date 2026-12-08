// Projeto de exemplo (5 raios, janela diagonal + rebaixo), usado ao abrir o app e nos testes.
(function (root) {
  "use strict";
  // polígono com cantos arredondados -> nós Bézier (2 nós por canto, alças apontando para o canto)
  function rounded(pts, rad) {
    const nodes = [], n = pts.length, k = 0.5523;
    for (let i = 0; i < n; i++) {
      const p = pts[(i - 1 + n) % n], c = pts[i], q = pts[(i + 1) % n];
      const d1 = Math.hypot(c[0] - p[0], c[1] - p[1]), d2 = Math.hypot(q[0] - c[0], q[1] - c[1]);
      const r = Math.min(rad, d1 / 2.2, d2 / 2.2);
      const u1 = [(p[0] - c[0]) / d1, (p[1] - c[1]) / d1], u2 = [(q[0] - c[0]) / d2, (q[1] - c[1]) / d2];
      const a = [c[0] + u1[0] * r, c[1] + u1[1] * r], b = [c[0] + u2[0] * r, c[1] + u2[1] * r];
      nodes.push({ x: a[0], y: a[1], ix: 0, iy: 0, ox: -u1[0] * r * k, oy: -u1[1] * r * k });
      nodes.push({ x: b[0], y: b[1], ix: -u2[0] * r * k, iy: -u2[1] * r * k, ox: 0, oy: 0 });
    }
    return nodes;
  }
  function shapes() {
    return [
      { id: "janela", name: "Janela", type: "hole", height: 0, chamfer: 2,
        nodes: rounded([[-35, 105], [25, 100], [70, 190], [-10, 200]], 14) },
      { id: "rebaixo", name: "Rebaixo", type: "relief", height: -6, chamfer: 3,
        nodes: rounded([[-90, 90], [-70, 108], [-110, 178], [-132, 160]], 8) },
    ];
  }
  const api = { rounded, shapes };
  root.WS = root.WS || {};
  root.WS.Sample = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
