// Gera a malha da roda a partir dos parâmetros e das formas 2D.
// A face é triangulada UMA vez a partir do contorno completo (todas as cópias já giradas em 2D):
// não existe costura nem merge. Coordenadas: x direita, y cima, z para fora (lado de quem olha a roda), mm.
(function (root) {
  "use strict";
  const G = root.WS.G;
  const IN = 25.4;

  const DEFAULTS = {
    spokes: 5,
    aro: 17, tala: 7.5, et: 45,
    wheelName: "",            // só para o nome dos arquivos exportados
    rimStyle: "flush",        // "flush" = face até a borda (sem aba na frente) | "lip" = aba aparente
    faceThick: 22, edgeChamfer: 1.5,
    autoDish: true, dish: 30, dishCurve: 1.6, hubR: 72,
    boreD: 57.1, lugN: 5, pcd: 112, lugD: 15, lugChamfer: 2, lugAngle: 90,
    flangeH: 17.5, lipW: 8, wall: 4.5, wellDepth: 17, wellPos: 0.25, faceRecess: 5,
    barrelSegs: 120, sampleStep: 4, maxEdge: 30, curveTol: 4, circleSegs: 32, meshQuality: "high",
    // desvio máximo (mm) entre a curva da caneta e os segmentos: arcos pequenos ficam com poucos pontos
    curveErr: 0.05,
    cornerR: 5, // mm: raio mínimo das pontas do contorno vermelho (chanfro avançado); 0 = desliga
    // parafusos e calota (vão juntos no export; slot Bolts e slot CenterCap)
    boltOn: true, boltHex: 17, boltHeadH: 10, boltDepth: 5,
    capOn: true, capLink: true, capD: 61.1, capDome: 3, lugCovered: false,
    // estilo do centro: "cap" = calota abaulada | "lock" = center lock decorativo (porca com entalhes + anel + emblema)
    capStyle: "cap", clD: 96, clH: 12, clNotches: 10, clNotchW: 8, clNotchD: 5, clRingD: 66, clRingW: 5, clRingH: 1.5,
    paintClNut: 3, paintClRing: 4, paintClEmblem: 3,
    // slots de pintura: 0 primária, 1 secundária, 2 lip, 3 misc
    paintFace: 0, paintWalls: 1, paintWindows: 1, paintBack: 1, paintEdge: 2, paintBarrel: 1,
  };
  // presets de malha (o painel aplica os valores; "custom" deixa como está)
  const QUALITY = {
    high: { sampleStep: 4, maxEdge: 30, barrelSegs: 120, curveTol: 4, circleSegs: 32, curveErr: 0.05 },
    medium: { sampleStep: 8, maxEdge: 50, barrelSegs: 80, curveTol: 8, circleSegs: 20, curveErr: 0.15 },
    game: { sampleStep: 18, maxEdge: 90, barrelSegs: 56, curveTol: 15, circleSegs: 12, curveErr: 0.3 },
  };
  // 0 primária, 1 secundária, 2 lip, 3 parafusos, 4 calota central
  // Misc1 (5) é opcional: só vai para o export se alguma forma ou peça usar
  const SLOTS = ["Primary", "Secondary", "Lip", "Bolts", "CenterCap", "Misc1"];
  const slotOf = (v) => (v === null || v === undefined || v === "" || v === "auto" || !isFinite(+v) ? null : Math.max(0, Math.min(5, Math.round(+v))));
  function slotsUsed(res) {
    const used = [res.face, res.barrel, res.misc].some(m => m && m.mat.some(v => v === 5));
    return used ? SLOTS.slice() : SLOTS.slice(0, 5);
  }

  function dims(p) {
    const R = (p.aro * IN) / 2, W = p.tala * IN, c = p.lipW, Rf = R + p.flangeH, A = W + 2 * c;
    const flush = p.rimStyle !== "lip";
    const Rface = flush ? Rf : R - p.wall + 1;
    const zEdge = flush ? 0 : -p.faceRecess;
    const zCenter = -A / 2;                 // linha de centro da tala
    const zMount = zCenter + p.et;          // face de apoio no cubo (ET positivo = para fora)
    const zHubFront = zMount + p.faceThick;
    const D = p.autoDish ? zEdge - zHubFront : p.dish;
    const rDishEnd = flush ? R : Rface;     // sem aba: a faixa entre o assento e a borda fica plana
    return { R, W, c, Rf, A, flush, Rface, zEdge, zCenter, zMount, D, rDishEnd };
  }

  function makeFns(p, d) {
    const rHub = Math.min(p.hubR, d.rDishEnd - 5);
    const dishZ = (r) => {
      const u = Math.min(1, Math.max(0, (r - rHub) / (d.rDishEnd - rHub)));
      const f = 1 - Math.pow(u, p.dishCurve);
      return d.zEdge - d.D * f * f; // ao quadrado: inclinação zero nas duas pontas (sem quina no cubo nem na borda)
    };
    const thick = (r) => {
      if (!d.flush) return p.faceThick;
      const r0 = d.R - 25;
      if (r >= d.R) return d.c;
      if (r <= r0) return p.faceThick;
      const t = (r - r0) / 25;
      return p.faceThick + (d.c - p.faceThick) * t;
    };
    const zBack = (r) => dishZ(r) - thick(r);
    return { dishZ, zBack };
  }

  // ---------------------------------------------------------------- alturas (número ou campo)
  // Uma altura é um número ou uma função h(q) com h.grad(q) = [dh/dx, dh/dy] (rampas).
  const hv = (h, q) => (typeof h === "function" ? h(q) : h);
  const hg = (h, q) => (typeof h === "function" ? h.grad(q) : [0, 0]);
  const mkH = (v, gr) => Object.assign(v, { grad: gr });
  const hAdd = (a, b) => (typeof a !== "function" && typeof b !== "function" ? a + b
    : mkH((q) => hv(a, q) + hv(b, q), (q) => { const x = hg(a, q), y = hg(b, q); return [x[0] + y[0], x[1] + y[1]]; }));
  const hNeg = (a) => (typeof a !== "function" ? -a : mkH((q) => -a(q), (q) => { const x = a.grad(q); return [-x[0], -x[1]]; }));

  // Campo de altura dentro de um contorno: valores fixos nos pontos do contorno (.h), interpolação
  // harmônica no meio (um plano se os valores do contorno vierem de um plano: rampa reta fica reta).
  // Devolve h(q) com h.grad(q); gradiente interpolado entre vértices para a normal ficar lisa.
  // Faixa do chanfro como um chanfro fresado: t = dO / (dO + dI), com dO = distância ao contorno onde o
  // chanfro começa e dI = distância ao contorno do fundo. Inclinação limitada em todo lugar (o campo
  // harmônico vai ao infinito na ponta de um canto vivo e a zero num canto para dentro: estrela e ponto
  // achatado). Nos cantos para dentro fica uma meia-esquadria nítida, como na peça usinada.
  function distField(O, I) {
    const segs = (R) => R.map((a, i) => { const b = R[(i + 1) % R.length]; return [a[0], a[1], b[0] - a[0], b[1] - a[1], (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2]; });
    const SO = segs(O), SI = segs(I), bO = bbox(O), bI = bbox(I);
    // lado da faixa: dentro de O (sO) e fora de I (sI); normal (-dy, dx) aponta para a esquerda do trecho
    const sO = G.signedArea(O) > 0 ? 1 : -1, sI = G.signedArea(I) > 0 ? -1 : 1;
    const near = (S, q, side) => {
      let bd = Infinity, bx = 0, by = 0;
      for (const [ax, ay, dx, dy, l2] of S) {
        let t = l2 > 0 ? ((q[0] - ax) * dx + (q[1] - ay) * dy) / l2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const x = ax + dx * t, y = ay + dy * t, d = (q[0] - x) ** 2 + (q[1] - y) ** 2;
        if (d < bd) { bd = d; bx = x; by = y; }
      }
      const d = Math.sqrt(bd);
      if (d > 1e-6) return [d, (q[0] - bx) / d, (q[1] - by) / d];
      // em cima do contorno: a distância cresce na perpendicular dele, para o lado da faixa
      // (num vértice, média dos dois trechos que encostam)
      let nx = 0, ny = 0;
      for (const [ax, ay, dx, dy, l2] of S) {
        if (l2 <= 0) continue;
        let t = ((q[0] - ax) * dx + (q[1] - ay) * dy) / l2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        if ((q[0] - ax - dx * t) ** 2 + (q[1] - ay - dy * t) ** 2 > 1e-10) continue;
        const l = Math.sqrt(l2);
        nx += (-dy / l) * side; ny += (dx / l) * side;
      }
      const l = Math.hypot(nx, ny) || 1;
      return [d, nx / l, ny / l];
    };
    const inBB = (b, q) => q[0] >= b[0] && q[0] <= b[2] && q[1] >= b[1] && q[1] <= b[3];
    let last = null, lastQ = [NaN, NaN];
    const ev = (q) => {
      if (q[0] === lastQ[0] && q[1] === lastQ[1]) return last;
      lastQ = [q[0], q[1]];
      if (inBB(bI, q) && G.pointInPoly(q, I) && near(SI, q, sI)[0] > 1e-6) return (last = [1, 0, 0]);
      if ((!inBB(bO, q) || !G.pointInPoly(q, O)) && near(SO, q, sO)[0] > 1e-6) return (last = [0, 0, 0]);
      const [a, ax, ay] = near(SO, q, sO), [b, bx, by] = near(SI, q, sI), sum = a + b;
      if (sum < 1e-12) return (last = [0, 0, 0]);
      // gradiente de a/(a+b): (b ∇a − a ∇b) / (a+b)²; ∇a aponta para longe do laranja (para dentro)
      const k = 1 / (sum * sum);
      return (last = [a / sum, (b * ax - a * bx) * k, (b * ay - a * by) * k]);
    };
    const f = mkH((q) => ev(q)[0], (q) => { const e = ev(q); return [e[1], e[2]]; });
    f.dist = true;
    return f;
  }

  function heightField(loops, maxEdge) {
    if (typeof loops[0][0] === "number") loops = [loops]; // um contorno só
    const { pts, tris, nContour } = triangulateLoops(loops, maxEdge);
    let avg = 0;
    for (let i = 0; i < nContour; i++) avg += pts[i].h / nContour;
    const val = harmonicSolve(pts, tris, nContour, (i) => pts[i].h, () => avg);
    const n = pts.length, gv = new Float64Array(2 * n), wv = new Float64Array(n);
    const T = [];
    for (let k = 0; k < tris.length; k += 3) {
      const a = tris[k], b = tris[k + 1], c = tris[k + 2], A = pts[a], B = pts[b], C = pts[c];
      const det = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
      if (Math.abs(det) < 1e-12) continue;
      const d1 = val[b] - val[a], d2 = val[c] - val[a];
      const gx = (d1 * (C[1] - A[1]) - d2 * (B[1] - A[1])) / det, gy = (d2 * (B[0] - A[0]) - d1 * (C[0] - A[0])) / det;
      const w = Math.abs(det) / 2;
      for (const v of [a, b, c]) { gv[2 * v] += gx * w; gv[2 * v + 1] += gy * w; wv[v] += w; }
      T.push([a, b, c, det]);
    }
    for (let v = 0; v < n; v++) if (wv[v] > 0) { gv[2 * v] /= wv[v]; gv[2 * v + 1] /= wv[v]; }
    // grade para achar o triângulo de um ponto
    const bb = [Infinity, Infinity, -Infinity, -Infinity];
    for (const q of pts) { bb[0] = Math.min(bb[0], q[0]); bb[1] = Math.min(bb[1], q[1]); bb[2] = Math.max(bb[2], q[0]); bb[3] = Math.max(bb[3], q[1]); }
    const cs = Math.max(1, maxEdge), nx = Math.max(1, Math.ceil((bb[2] - bb[0]) / cs) + 1), ny = Math.max(1, Math.ceil((bb[3] - bb[1]) / cs) + 1);
    const grid = new Map();
    T.forEach((t, ti) => {
      const xs = [pts[t[0]][0], pts[t[1]][0], pts[t[2]][0]], ys = [pts[t[0]][1], pts[t[1]][1], pts[t[2]][1]];
      const i0 = Math.floor((Math.min(...xs) - bb[0]) / cs), i1 = Math.floor((Math.max(...xs) - bb[0]) / cs);
      const j0 = Math.floor((Math.min(...ys) - bb[1]) / cs), j1 = Math.floor((Math.max(...ys) - bb[1]) / cs);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const key = i * ny + j; let L = grid.get(key); if (!L) grid.set(key, (L = [])); L.push(ti); }
    });
    const bary = (t, q) => {
      const A = pts[t[0]], B = pts[t[1]], C = pts[t[2]];
      const l1 = ((q[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (q[1] - A[1])) / t[3];
      const l2 = ((B[0] - A[0]) * (q[1] - A[1]) - (q[0] - A[0]) * (B[1] - A[1])) / t[3];
      return [1 - l1 - l2, l1, l2];
    };
    const look = (q) => {
      const i = Math.floor((q[0] - bb[0]) / cs), j = Math.floor((q[1] - bb[1]) / cs);
      let best = null, bestMin = -Infinity;
      for (const ti of grid.get(i * ny + j) || []) {
        const l = bary(T[ti], q), mn = Math.min(l[0], l[1], l[2]);
        if (mn > bestMin) { bestMin = mn; best = [T[ti], l]; if (mn >= -1e-9) break; }
      }
      if (best && bestMin > -0.05) {
        const l = best[1].map(x => Math.max(0, x)), s = l[0] + l[1] + l[2];
        return [best[0], l.map(x => x / s)];
      }
      // fora do campo (raro: borda ajustada): vértice mais próximo
      let bi = 0, bd = Infinity;
      for (let v = 0; v < n; v++) { const d = (pts[v][0] - q[0]) ** 2 + (pts[v][1] - q[1]) ** 2; if (d < bd) { bd = d; bi = v; } }
      return [[bi, bi, bi], [1, 0, 0]];
    };
    const h = (q) => { const [t, l] = look(q); return l[0] * val[t[0]] + l[1] * val[t[1]] + l[2] * val[t[2]]; };
    h.grad = (q) => { const [t, l] = look(q); return [0, 1].map(c => l[0] * gv[2 * t[0] + c] + l[1] * gv[2 * t[1] + c] + l[2] * gv[2 * t[2] + c]); };
    return h;
  }

  // ---------------------------------------------------------------- formas -> itens
  function lugCenters(p) {
    const out = [];
    // parafusos cobertos por uma calota grande: não há furos nem parafusos na malha
    if (!p.lugCovered && p.lugN > 0 && p.lugD > 0) for (let i = 0; i < p.lugN; i++) {
      const a = (p.lugAngle * Math.PI) / 180 + (2 * Math.PI * i) / p.lugN;
      out.push([(p.pcd / 2) * Math.cos(a), (p.pcd / 2) * Math.sin(a)]);
    }
    return out;
  }

  function collectItems(p, d, shapes, warnings, fns) {
    const N = p.spokes, items = [];
    const holeCutters = new Map(); // id do relevo que recorta uma janela -> folga usada (mm)
    const lim = d.Rface - p.edgeChamfer - 0.5;
    const cs = Math.max(8, p.circleSegs | 0);
    const disc = G.circle(0, 0, lim, Math.max(cs * 3, Math.ceil((2 * Math.PI * lim) / Math.max(2, p.sampleStep * 1.5))));
    const lugs = lugCenters(p);
    // forma avançada: contorno do buraco/cavidade (nodes) + contorno onde o chanfro começa (outerNodes).
    // O chanfro é a superfície entre os dois, então pode ser largo de um lado e estreito do outro.
    // campo pela distância aos dois contornos (o harmônico tinha inclinação infinita nas pontas)
    const bandField = (O, I) => distField(O, I);
    const advItems = (sh, nm) => {
      let inner = G.ccw(G.samplePath(sh.nodes, p.sampleStep, p.curveTol, null, +p.curveErr || 0));
      const outer = G.ccw(G.samplePath(sh.outerNodes, p.sampleStep, p.curveTol, null, +p.curveErr || 0));
      if (inner.length < 3 || outer.length < 3) return;
      // raio mínimo nas pontas do contorno vermelho: a janela, a parede e a faixa do chanfro arredondam
      // juntas (sem isso a faixa em volta de uma ponta viva vira um cone com brilho em linha)
      if (+p.cornerR > 0) {
        const rd = G.filletCorners(inner, +p.cornerR, Math.max(20, 2 * (+p.curveTol || 0)));
        if (rd.length >= 3 && !G.selfIntersects(rd) && !G.polysCross(rd, outer) && G.pointInPoly(rd[0], outer)) inner = rd;
      }
      if (G.selfIntersects(inner) || G.selfIntersects(outer)) { warnings.push({ id: sh.id, text: `"${nm}": um dos contornos cruza a si mesmo: ignorada.` }); return; }
      if (G.polysCross(inner, outer) || !G.pointInPoly(inner[0], outer)) {
        warnings.push({ id: sh.id, text: `"${nm}": o contorno do chanfro precisa envolver o contorno do buraco sem encostar: ignorada.` }); return;
      }
      if (sh.join || sh.avoidLugs) warnings.push({ id: sh.id, soft: true, text: `"${nm}": unir e contornar parafusos não valem na edição avançada (desenhe o contorno já desviando).` });
      const depth = Math.max(0, sh.chamferDepth == null ? (+sh.chamfer || 3) : +sh.chamferDepth);
      const H = +sh.height || 0;
      for (let k = 0; k < N; k++) {
        const a = (2 * Math.PI * k) / N;
        const it = { src: sh, type: sh.type, height: H, chamfer: 0, adv: true, depth, poly: G.rotate(outer, a), inner: G.rotate(inner, a) };
        // t = 0 no contorno do chanfro, 1 no contorno interno (e dentro dele), interpolação harmônica no meio:
        // a superfície do chanfro. Formas filhas podem ficar em cima dela (acompanham a inclinação).
        it.T = bandField(it.poly, it.inner);
        if (sh.type === "relief") it.heightF = mkH((q) => H * it.T(q), (q) => { const g = it.T.grad(q); return [H * g[0], H * g[1]]; });
        items.push(it);
      }
    };
    const entries = [];
    for (const sh of shapes) {
      if (!sh.nodes || sh.nodes.length < 3) continue;
      const nm = sh.name || sh.id;
      if (sh.adv && sh.type !== "fill" && sh.outerNodes && sh.outerNodes.length >= 3) { advItems(sh, nm); continue; }
      // rampa: pontos com altura própria (n.h); os outros usam a altura da forma
      const H = +sh.height || 0;
      const hasH = (n) => n.h != null && n.h !== "" && isFinite(+n.h);
      const isRamp = sh.type === "relief" && sh.nodes.some(hasH);
      const nh = (n) => (hasH(n) ? +n.h : H), nn = sh.nodes.length;
      let poly = G.ccw(G.samplePath(sh.nodes, p.sampleStep, p.curveTol,
        isRamp ? (i, f) => nh(sh.nodes[i]) + (nh(sh.nodes[(i + 1) % nn]) - nh(sh.nodes[i])) * f : null, +p.curveErr || 0));
      if (poly.length < 3) continue;
      if (G.selfIntersects(poly)) { warnings.push({ id: sh.id, text: `Forma "${nm}" cruza a si mesma: ignorada.` }); continue; }
      const copies = [], angs = [];
      for (let k = 0; k < N; k++) { angs.push((2 * Math.PI * k) / N); copies.push(G.rotate(poly, angs[k])); }
      let heightF = null;
      if (isRamp) {
        // campo no raio original; cada ponto usa a cópia em que está (ou a do setor mais próximo)
        const F = heightField(poly, Math.max(2, Math.min(6, p.maxEdge / 6)));
        const bbs = copies.map(bbox);
        const c0 = poly.reduce((a, q) => [a[0] + q[0] / poly.length, a[1] + q[1] / poly.length], [0, 0]);
        const a0 = Math.atan2(c0[1], c0[0]), stepA = (2 * Math.PI) / N;
        const which = (q) => {
          for (let k = 0; k < N; k++) {
            const b = bbs[k];
            if (q[0] >= b[0] - 1e-6 && q[0] <= b[2] + 1e-6 && q[1] >= b[1] - 1e-6 && q[1] <= b[3] + 1e-6 && G.pointInPoly(q, copies[k])) return k;
          }
          return ((Math.round((Math.atan2(q[1], q[0]) - a0) / stepA) % N) + N) % N;
        };
        const loc = (q, k) => { const c = Math.cos(-angs[k]), sn = Math.sin(-angs[k]); return [q[0] * c - q[1] * sn, q[0] * sn + q[1] * c]; };
        heightF = mkH((q) => F(loc(q, which(q))), (q) => {
          const k = which(q), g = F.grad(loc(q, k)), c = Math.cos(angs[k]), sn = Math.sin(angs[k]);
          return [g[0] * c - g[1] * sn, g[0] * sn + g[1] * c];
        });
      }
      let modified = false;
      // 1) unir com as cópias vizinhas (vira uma peça só; pode formar um anel)
      let regions;
      // (só relevos: furos unidos sempre fechariam um anel em volta do cubo e soltariam o centro)
      if (sh.join && sh.type === "relief") { regions = G.regions(G.boolean("union", copies)); modified = true; }
      else regions = copies.map(q => ({ outer: q, holes: [] }));
      // 2) contornar os parafusos: tira um círculo em volta de cada furo
      if (sh.avoidLugs && lugs.length) {
        const gap = Math.max(0, sh.lugGap == null ? 4 : +sh.lugGap);
        const bosses = lugs.map(c => G.circle(c[0], c[1], p.lugD / 2 + gap, Math.max(16, cs)));
        regions = regions.flatMap(r => G.regions(G.boolean("diff", [r.outer], bosses.concat(r.holes.map(h => h.slice().reverse())).map(G.ccw))));
        modified = true;
      }
      // 3) o que passa da borda da face é cortado na borda
      let clipped = false;
      regions = regions.flatMap(r => {
        if (!r.outer.some(q => Math.hypot(q[0], q[1]) > lim)) return [r];
        clipped = true;
        return G.regions(G.boolean("inter", [r.outer], [disc])).map(o => ({ outer: o.outer, holes: r.holes.filter(h => G.pointInPoly(h[0], o.outer)) }));
      });
      if (clipped) { modified = true; warnings.push({ id: sh.id, soft: true, text: `"${nm}" passava da borda da face: foi cortada na borda.` }); }
      entries.push({ sh, nm, regions, heightF, modified, layer: Math.round(+sh.layer || 0), chamfer: Math.max(0, +sh.chamfer || 0) });
    }
    // "Encaixar na forma de baixo": o relevo/rebaixo de baixo cresce e engole a peça (união, sem folga).
    // A peça vira filha dele, um pouco recuada (0,3 mm + chanfro) da borda nova; nessa faixa a forma de
    // baixo fica na altura do topo da peça, então a parede dela desce direto até a peça (ver level()).
    for (const o of entries) {
      if (o.sh.type !== "relief" || !o.sh.fit || o.sh.adv) continue;
      const oTop = (+o.sh.height || 0) + (o.sh.flatBase ? +o.sh.flatBaseH || 0 : 0);
      for (const e of entries) {
        if (e === o || e.sh.type !== "relief" || e.sh.adv || e.layer >= o.layer) continue;
        let hit = false;
        const next = [];
        for (const r of e.regions) {
          const pieces = o.regions.filter(R => bbOverlap(bbox(r.outer), bbox(R.outer)) && G.polysCross(r.outer, R.outer));
          if (!pieces.length) { next.push(r); continue; }
          hit = true;
          const U = G.regions(G.boolean("union", [r.outer], pieces.map(R => G.ccw(R.outer.slice()))));
          // nos pontos onde a borda da peça encontra a borda do rebaixo o nível salta (topo da peça → fundo):
          // põe pontos colados (0,05 mm) dos dois lados, para o degrau ficar em pé e não virar uma rampa torta
          for (const u of U) {
            const P = u.outer, out = [];
            const onA = (q) => G.distToPoly(q, r.outer) < 1e-3, onB = (q) => pieces.some(R => G.distToPoly(q, R.outer) < 1e-3);
            for (let i = 0; i < P.length; i++) {
              const q = P[i], pv = P[(i - 1 + P.length) % P.length], nx = P[(i + 1) % P.length];
              const junc = onA(q) && onB(q);
              const at = (b) => { const L = Math.hypot(b[0] - q[0], b[1] - q[1]), s = Math.min(0.05, L / 3) / (L || 1); return [q[0] + (b[0] - q[0]) * s, q[1] + (b[1] - q[1]) * s]; };
              if (junc) out.push(at(pv));
              out.push(q);
              if (junc) out.push(at(nx));
            }
            u.outer = out;
          }
          for (const u of U) next.push({ outer: u.outer, holes: r.holes.filter(h => G.pointInPoly(h[0], u.outer)).concat(u.holes) });
          for (const R of pieces) { R.fitInto = U.map(u => u.outer); (e.fit = e.fit || []).push({ poly: R.outer, o: oTop }); }
        }
        if (hit) { e.regions = next; e.modified = true; (o.fitSet = o.fitSet || new Set()).add(e); }
      }
      if (!o.fitSet) continue;
      // a peça fica dentro da forma nova, recuada da borda dela
      const back = 0.3 + Math.min(2, Math.max(...[...o.fitSet].map(e => e.chamfer || 0)));
      for (const e of o.fitSet) e.fitBack = Math.max(e.fitBack || 0, back);
      o.regions = o.regions.flatMap(R => {
        if (!R.fitInto) return [R];
        const inner = R.fitInto.map(u => G.ccw(G.chamferRing(G.ccw(u), -back).pts));
        return G.regions(G.boolean("inter", [G.ccw(R.outer.slice())], inner)).map(x => {
          // pontos extras onde a borda da peça sai da faixa da borda da forma de baixo: a parede da peça
          // passa de altura zero (colada na borda) para a altura toda num trecho curto, sem cunha
          const near = (q) => R.fitInto.some(u => G.distToPoly(q, u) <= back + 0.05);
          const Q = x.outer, out = [];
          for (let i = 0; i < Q.length; i++) {
            const a = Q[i], b = Q[(i + 1) % Q.length];
            out.push(a);
            if (near(a) !== near(b)) {
              const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
              for (const d of [0.1, 0.3]) if (d < L / 2) {
                const s = near(a) ? d / L : 1 - d / L;
                if (near(a)) out.push([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]);
                else { out.splice(out.length, 0, [a[0] + (b[0] - a[0]) * (1 - (0.4 - d) / L), a[1] + (b[1] - a[1]) * (1 - (0.4 - d) / L)]); }
              }
            }
          }
          x.outer = out;
          return Object.assign(x, { fitted: true });
        });
      });
    }
    // camadas: uma forma numa camada acima cobre as de baixo onde passa. "Tampar" só devolve a face
    // ao nível de base; as outras recortam a de baixo com uma folga para as paredes não se tocarem.
    for (const e of entries) {
      if (e.sh.type === "fill") continue;
      for (const o of entries) {
        if (o === e || o.layer <= e.layer) continue;
        if (o.fitSet && o.fitSet.has(e)) continue; // encaixada: já virou parte dela
        const isFill = o.sh.type === "fill";
        for (const R of o.regions) {
          const gap = isFill ? 0 : 0.6 + (e.sh.type === "hole" ? e.chamfer : 0) + (o.sh.type === "hole" ? o.chamfer : 0);
          // relevo afundado (topo abaixo da face) recortando uma janela: guarda a janela original e a folga;
          // a faixa entre os dois desce para a altura do topo do relevo (ver hFace mais abaixo)
          let sunk = false;
          // (dentro de um rebaixo/relevo vale qualquer altura: isso é decidido depois, quando o pai é conhecido)
          if (e.sh.type === "hole" && o.sh.type === "relief" && !o.sh.flat && !o.sh.adv) sunk = true;
          const cut = G.ccw(gap > 0 ? G.chamferRing(R.outer, gap).pts : R.outer), bbC = bbox(cut);
          const next = [];
          for (const r of e.regions) {
            if (!bbOverlap(bbox(r.outer), bbC)) { next.push(r); continue; }
            const cross = G.polysCross(r.outer, cut);
            const inside = !cross && G.pointInPoly(r.outer[0], cut);
            const contains = !cross && G.pointInPoly(cut[0], r.outer);
            if (!cross && !inside && !(isFill && contains)) { next.push(r); continue; }
            e.modified = true;
            if (sunk) {
              let hc = holeCutters.get(o.sh.id);
              if (!hc) holeCutters.set(o.sh.id, (hc = { gap: 0, holes: [] }));
              hc.gap = Math.max(hc.gap, gap);
              hc.holes.push({ poly: r.outer, b: bbox(r.outer) });
            }
            if (inside) continue; // coberta inteira
            next.push(...G.regions(G.boolean("diff", [r.outer], [cut].concat(r.holes.map(h => G.ccw(h.slice()))))));
          }
          e.regions = next;
        }
      }
    }
    // furo central: a forma que encosta nele é recortada em volta (com folga), em vez de ser ignorada
    if (p.boreD > 0) {
      for (const e of entries) {
        if (e.sh.type === "fill") continue;
        const gap = 2.5 + (e.sh.type === "hole" ? e.chamfer : 0);
        const cut = G.circle(0, 0, p.boreD / 2 + gap, Math.max(24, cs * 2));
        let hit = false;
        e.regions = e.regions.flatMap(r => {
          // só recorta se a área da forma (contorno menos buracos) encosta no círculo
          const touches = G.polysCross(r.outer, cut) || r.holes.some(h => G.polysCross(h, cut)) ||
            (G.pointInPoly([0, 0], r.outer) && !r.holes.some(h => G.pointInPoly([0, 0], h)));
          if (!touches) return [r];
          hit = true;
          return G.regions(G.boolean("diff", [r.outer], [cut].concat(r.holes.map(h => G.ccw(h.slice())))));
        });
        if (hit) { e.modified = true; warnings.push({ id: e.sh.id, soft: true, text: `"${e.nm}" encostava no furo central: foi recortada em volta dele.` }); }
      }
    }
    for (const e of entries) {
      if (e.sh.type === "fill") continue;
      const { sh, nm, regions, heightF } = e;
      const base = { src: sh, type: sh.type, height: +sh.height || 0, heightF, chamfer: e.chamfer, modified: e.modified };
      for (const r of regions) {
        if (Math.abs(G.signedArea(r.outer)) < 1) continue;
        if (sh.type !== "relief" && (r.holes.length || G.pointInPoly([0, 0], r.outer))) {
          warnings.push({ id: sh.id, text: `"${nm}": esse furo separaria o centro da roda do resto: ignorado.` });
          continue;
        }
        items.push(Object.assign({}, base, { poly: r.outer, fitPieces: e.fit || null, fitBack: e.fitBack || 0, fitBase: !!r.fitted }));
        for (const h of r.holes) {
          // buraco num relevo (ex.: anel): volta ao nível de baixo, com a parede dentro do relevo
          let hp = h;
          if (base.chamfer > 0) {
            const off = G.chamferRing(h, base.chamfer, (ring) => !G.polysCross(ring, r.outer));
            hp = off.pts;
          }
          items.push(Object.assign({}, base, { poly: hp, height: -base.height, heightF: heightF ? hNeg(heightF) : null, isVoid: true, modified: true }));
        }
      }
    }
    // furo central e furação
    if (p.boreD > 0) items.push({ src: { id: "bore", name: "furo central" }, type: "hole", height: 0, chamfer: 1.5,
      circle: { c: [0, 0], r: p.boreD / 2 }, poly: G.circle(0, 0, p.boreD / 2, Math.round(cs * 1.5)) });
    for (const c of lugs) {
      items.push({ src: { id: "lug", name: "furo de parafuso" }, type: "hole", height: 0, chamfer: p.lugChamfer, isLug: true, center: c,
        circle: { c, r: p.lugD / 2 }, poly: G.circle(c[0], c[1], p.lugD / 2, cs) });
    }
    // furação e furo central têm prioridade: uma forma que cruza um furo de parafuso é que é ignorada
    const fixed = (it) => (it.src.id === "lug" || it.src.id === "bore" ? 1 : 0);
    items.sort((x, y) => fixed(y) - fixed(x));
    const kept = [];
    for (const it of items) {
      if (it.poly.some(q => Math.hypot(q[0], q[1]) > lim + 1e-3)) {
        warnings.push({ id: it.src.id, text: `"${it.src.name || it.src.id}" passa da borda da face: ignorada.` });
        continue;
      }
      it.area = Math.abs(G.signedArea(it.poly));
      it.bb = bbox(it.poly);
      kept.push(it);
    }
    // formas que se cruzam não são suportadas: a segunda é ignorada
    const ok = [];
    for (const it of kept) {
      // furo avançado cruzando só o contorno do chanfro com um parafuso: resolvido em seatLugs (a faixa cresce)
      const hit = ok.find(o => bbOverlap(o.bb, it.bb) && G.polysCross(o.poly, it.poly) &&
        !(o.isLug && it.adv && it.type === "hole" && it.inner && !G.polysCross(o.poly, it.inner)));
      if (hit) {
        const same = hit.src === it.src && !it.src.join && it.type === "relief";
        const tip = same ? " Marque \"Unir com as cópias vizinhas\"." : hit.src.id === "lug" ? " Marque \"Contornar parafusos\"." : " Ou ponha uma das duas numa camada acima.";
        warnings.push({ id: it.src.id, text: `"${it.src.name || it.src.id}" cruza "${hit.src.name || hit.src.id}": ignorada.${tip}` });
        continue;
      }
      ok.push(it);
    }
    // hierarquia: quem está dentro de qual relevo
    for (const it of ok) {
      let parent = null;
      for (const o of ok) {
        if (o === it || o.type !== "relief" || o.area <= it.area) continue;
        if (G.pointInPoly(it.poly[0], o.poly) && (!parent || o.area < parent.area)) parent = o;
      }
      it.parent = parent;
    }
    for (const it of ok) if (it.type !== "relief") prepHole(it, p);
    // dois furos perto demais: os chanfros (que crescem para fora) se sobrepõem e a face entre eles quebra
    // (bordas abertas). Diminui os dois chanfros na mesma proporção, deixando 0,4 mm de face entre eles.
    {
      const hs = ok.filter(it => it.type === "hole" && !it.adv && !it.isLug && it.ch > 0);
      const bb = new Map(hs.map(h => [h, bbox(h.poly)]));
      const fixed = new Set();
      for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) {
        const a = hs[i], b = hs[j], A = bb.get(a), B = bb.get(b), m = a.ch + b.ch + 0.4;
        if (A[0] - m > B[2] || B[0] - m > A[2] || A[1] - m > B[3] || B[1] - m > A[3]) continue;
        let d = Infinity;
        for (const q of a.poly) d = Math.min(d, G.distToPoly(q, b.poly));
        for (const q of b.poly) d = Math.min(d, G.distToPoly(q, a.poly));
        if (a.ch + b.ch + 0.4 <= d) continue;
        const k = Math.max(0, d - 0.4) / (a.ch + b.ch);
        for (const h of [a, b]) {
          h.chamfer = h.ch * k; h.off = null; h.outline = null; prepHole(h, p);
          if (!fixed.has(h.src.id)) { fixed.add(h.src.id); warnings.push({ id: h.src.id, soft: true, text: `Chanfro de "${h.src.name || h.src.id}" diminuído para ${h.ch.toFixed(1)} mm: está perto demais de outro furo e os chanfros se encostariam.` }); }
        }
      }
    }
    seatLugs(p, ok, lim, cs, bandField, warnings);
    // dentro de um relevo avançado, a forma filha fica toda no topo ou toda na faixa do chanfro
    // (na faixa ela acompanha a inclinação do chanfro); cruzar o contorno interno não é suportado
    for (const it of ok) {
      const par = it.parent;
      if (!par || !par.adv || it.bandOf) continue;
      if (G.polysCross(it.outline || it.poly, par.inner)) {
        warnings.push({ id: it.src.id, text: `"${it.src.name || it.src.id}" cruza o contorno interno de "${par.src.name || par.src.id}": precisa ficar toda no chanfro ou toda dentro dele. Ignorada.` });
        it.dropped = true;
      } else it.onBand = !G.pointInPoly(it.poly[0], par.inner);
    }
    for (let i = ok.length - 1; i >= 0; i--) if (ok[i].dropped) ok.splice(i, 1);
    const own = (it) => it.heightF || it.height;
    // nível (altura sobre a concavidade) do topo de cada relevo. "Topo plano": o topo é horizontal
    // (não acompanha a concavidade nem a inclinação do que está embaixo), na altura do ponto mais alto
    // de baixo + altura (relevo) ou do mais baixo + altura (rebaixo); rampa fica relativa a esse plano.
    const DZ = (q) => fns.dishZ(Math.hypot(q[0], q[1]));
    const DZg = (q) => { const e = 0.05; return [(DZ([q[0] + e, q[1]]) - DZ([q[0] - e, q[1]])) / (2 * e), (DZ([q[0], q[1] + e]) - DZ([q[0], q[1] - e])) / (2 * e)]; };
    // relevo afundado (topo abaixo da face) que recorta uma janela (ex.: aleta cinza grudada no raio):
    // - do lado da janela, a faixa entre os dois (folga + chanfro da janela) fica na altura do topo do relevo:
    //   a peça continua plana até a borda e cai na janela só com o chanfro da janela;
    // - do lado do raio, a face desce até o topo num chanfro reto com a largura do Chanfro da forma
    //   (0 = largura igual à profundidade). O relevo em si fica sem parede.
    const cutters = [];
    for (const it of ok) {
      if (it.type !== "relief" || it.adv || !it.src || !holeCutters.has(it.src.id) || it.src.flat) continue;
      const off = it.src.flatBase ? +it.src.flatBaseH || 0 : 0;
      const L = Math.min(...it.poly.map(q => (it.heightF ? it.heightF(q) : it.height) + off));
      if (!(L < -1e-3) && !it.parent) continue; // na face só a peça afundada; dentro de um rebaixo/relevo, qualquer uma
      const hc = holeCutters.get(it.src.id), b = bbox(it.poly);
      const w = Math.max(0.6, +it.src.chamfer > 0 ? +it.src.chamfer : Math.abs(L)), m = hc.gap + 0.05;
      const inHole = (q) => hc.holes.some(h => q[0] >= h.b[0] && q[0] <= h.b[2] && q[1] >= h.b[1] && q[1] <= h.b[3] && G.pointInPoly(q, h.poly));
      cutters.push({ it, L, gap: m, inHole, b: [b[0] - m, b[1] - m, b[2] + m, b[3] + m] });
      it.cutsHole = true;
      // contorno de fora da peça: do lado do raio afastado w (o chanfro desce dele até o topo); do lado
      // da janela fica no lugar (lá a faixa já está na altura do topo). Mesmo número de pontos do contorno.
      const P = G.ccw(it.poly);
      it.poly = P;
      // e não chega perto do chanfro do que sobrou das janelas (nem de outros furos)
      // (relevos/rebaixos vizinhos também: a borda deles não pode ser cruzada; o pai da peça pode conter o ponto)
      const others = ok.filter(h => h !== it && h.poly && (h.type === "hole" || h.type === "relief"));
      const clear = (x) => others.every(h => { const hb = bbox(h.poly), hc = h.type === "hole" ? +h.chamfer || 0 : 0, mg = hc + 1 + w;
        if (x[0] < hb[0] - mg || x[0] > hb[2] + mg || x[1] < hb[1] - mg || x[1] > hb[3] + mg) return true;
        if (h.type === "relief" && h === it.parent) return G.pointInPoly(x, h.poly) && G.distToPoly(x, h.poly) > (+h.chamfer || 0) + 0.6; // fora da parede/chanfro do pai
        return !G.pointInPoly(x, h.poly) && G.distToPoly(x, h.poly) > hc + 0.6; });
      // confere contra todos os contornos (das outras formas e de dentro do pai); se não couber, tenta menor
      const outl = ok.filter(h => h !== it && (h.outline || h.poly)).map(h => h.outline || h.poly);
      it.fringe = null;
      for (const ww of [w, w / 2, w / 4]) {
        if (ww < 0.3) break;
        const O = G.offset(P, ww);
        const fr = P.map((q, i) => { const mid = [(O[i][0] + q[0]) / 2, (O[i][1] + q[1]) / 2];
          return inHole(O[i]) || inHole(mid) || !clear(O[i]) || !clear(mid) ? q : O[i]; });
        if (!G.selfIntersects(fr) && outl.every(o => !G.polysCross(fr, o))) { it.fringe = fr; break; }
      }
      it.chamfer = 0; // o chanfro da forma vira a rampa da face em volta (o relevo fica sem parede)
    }
    // a faixa entre a peça e a janela recortada fica na superfície onde a janela está (face, ou o fundo de
    // um rebaixo / topo de um relevo): o desnível vai no "pai" da janela e leva a faixa até o topo da peça
    const dips = new Map();
    for (const c of cutters) {
      const keys = new Set();
      for (const h of ok) {
        if (h.type !== "hole" || !h.poly) continue;
        const hb = bbox(h.poly);
        if (hb[0] > c.b[2] || hb[2] < c.b[0] || hb[1] > c.b[3] || hb[3] < c.b[1]) continue;
        if (h.poly.some(q => G.distToPoly(q, c.it.poly) <= c.gap + 0.1)) keys.add(h.parent || null);
      }
      for (const k of keys) { if (!dips.has(k)) dips.set(k, []); dips.get(k).push(c); }
    }
    const dipFns = new Map();
    for (const [k, list] of dips) {
      const raw = (q) => {
        for (const c of list) {
          if (q[0] < c.b[0] || q[0] > c.b[2] || q[1] < c.b[1] || q[1] > c.b[3]) continue;
          const dd = G.pointInPoly(q, c.it.poly) ? 0 : G.distToPoly(q, c.it.poly);
          if (dd <= c.gap && c.inHole(q)) return hv(level(c.it), q) - (k ? hv(level(k), q) : 0);
        }
        return 0;
      };
      dipFns.set(k, mkH(raw, (q) => { const e = 0.05; return [(raw([q[0] + e, q[1]]) - raw([q[0] - e, q[1]])) / (2 * e), (raw([q[0], q[1] + e]) - raw([q[0], q[1] - e])) / (2 * e)]; }));
    }
    const dipOf = (k) => dipFns.get(k || null) || 0;
    const hFace = dipOf(null);
    ok.hFace = hFace;
    for (const it of ok) if (it.type === "relief" && dipFns.has(it)) it.dip = dipFns.get(it);
    const memo = new Map();
    // nível de baixo de uma forma: o do pai mais o desnível em volta das peças dentro dele
    const under = (it) => (it.parent ? hAdd(level(it.parent), dipOf(it.parent)) : hFace);
    const level = (it) => {
      if (!it) return hFace;
      if (memo.has(it)) return memo.get(it);
      let v;
      const flat = it.type === "relief" && it.src && it.src.flat;
      if (flat && it.isVoid) v = level(it.parent ? it.parent.parent : null); // buraco do anel volta ao nível de baixo
      else if (!flat) {
        // "Altura da base" sem topo plano: o topo continua acompanhando o que está embaixo, só desce (ou sobe)
        // esse tanto. No chanfro avançado o deslocamento cresce junto com a faixa (0 na borda laranja).
        const off = it.type === "relief" && it.src && it.src.flatBase ? +it.src.flatBaseH || 0 : 0;
        let o = own(it);
        if (off && it.adv && it.T) { const T = it.T, Ht = it.height + off; o = mkH((q) => Ht * T(q), (q) => { const g = T.grad(q); return [Ht * g[0], Ht * g[1]]; }); }
        else if (off && it.heightF) { const hf = it.heightF; o = mkH((q) => hf(q) + off, (q) => hf.grad(q)); }
        else if (off) o = it.height + off;
        if (it.fitBase && it.parent) { level(it.parent); v = hAdd(it.parent._base != null ? it.parent._base : level(it.parent), o); } // peça encaixada: mede do nível normal da forma de baixo
        else v = hAdd(it.cutsHole ? (it.parent ? level(it.parent) : 0) : under(it), o); // a peça mede a partir do nível normal de baixo
        if (it.fitPieces && it.type === "relief") {
          // perto de uma peça encaixada E da borda desta forma, o nível é o topo da peça
          const base = v, ps = it.fitPieces.filter(f => bbOverlap(bbox(f.poly), bbox(it.poly))), reach = (it.fitBack || (+it.chamfer || 0) + 0.3) + 0.02; // só a faixa entre a borda e a peça recuada
          it._base = base;
          if (ps.length) {
            const raw = (q) => {
              for (const f of ps) if (G.pointInPoly(q, f.poly) || G.distToPoly(q, f.poly) <= 0.02)
                if (G.distToPoly(q, it.poly) <= reach) return hv(base, q) + f.o;
              return hv(base, q);
            };
            v = mkH(raw, (q) => { const e = 0.05; return [(raw([q[0] + e, q[1]]) - raw([q[0] - e, q[1]])) / (2 * e), (raw([q[0], q[1] + e]) - raw([q[0], q[1] - e])) / (2 * e)]; });
          }
        }
      }
      else {
        const base = under(it), H = it.height;
        const zs = it.poly.map(q => DZ(q) + hv(base, q));
        // "Altura da base" (opcional): desloca o plano de referência (0 = ponto mais alto embaixo no
        // relevo, mais baixo no rebaixo; negativo afunda). Onde o topo fica abaixo do que está embaixo,
        // a parede vira degrau para baixo.
        const off = it.src.flatBase ? +it.src.flatBaseH || 0 : 0;
        const z0 = (H >= 0 ? Math.max(...zs) : Math.min(...zs)) + off;
        it.flatSpread = Math.max(...zs) - Math.min(...zs);
        if (it.adv) {
          // topo/fundo plano; a faixa do chanfro vai do que está embaixo (t = 0) até o plano (t = 1)
          const T = it.T, Zc = z0 + H;
          v = mkH((q) => { const b = hv(base, q); return b + T(q) * (Zc - DZ(q) - b); }, (q) => {
            const b = hv(base, q), gb = hg(base, q), gT = T.grad(q), gD = DZg(q), t = T(q), k = Zc - DZ(q) - b;
            return [gb[0] + gT[0] * k - t * (gD[0] + gb[0]), gb[1] + gT[1] * k - t * (gD[1] + gb[1])];
          });
        } else {
          const hh = it.heightF || null;
          v = mkH((q) => z0 + (hh ? hh(q) : H) - DZ(q), (q) => { const g = DZg(q), e = hh ? hh.grad(q) : [0, 0]; return [e[0] - g[0], e[1] - g[1]]; });
        }
      }
      memo.set(it, v);
      return v;
    };
    for (const it of ok) {
      it.hParent = under(it);
      it.hSelf = it.type === "relief" ? level(it) : it.hParent;
      if (it.parent && it.parent.type !== "relief") it.parent = null;
    }
    // parafuso na faixa do chanfro de um furo: a boca do furo de parafuso acompanha a rampa do chanfro
    for (const l of ok) {
      if (!l.bandOf) continue;
      const b = l.bandOf, base = b.hParent, T = b.T, ch = b.ch;
      l.hParent = l.hSelf = mkH((q) => hv(base, q) - ch * T(q), (q) => { const g = hg(base, q), t = T.grad(q); return [g[0] - ch * t[0], g[1] - ch * t[1]]; });
    }
    return ok;
  }

  // contorno externo de um furo (com chanfro): cone no furo redondo, anel de chanfro nos outros
  function prepHole(it, p) {
    if (it.adv) { it.ch = Math.min(it.depth, Math.max(0, p.faceThick - 2)); it.outline = it.poly; return; }
    it.ch = Math.min(it.chamfer, Math.max(0, p.faceThick - 2));
    if (it.ch > 0) {
      if (it.circle) {
        const [cx, cy] = it.circle.c, k = (it.circle.r + it.ch) / it.circle.r;
        it.off = { pts: it.poly.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]), group: it.poly.map((_, i) => i), used: it.ch };
      } else it.off = G.chamferRing(it.poly, it.ch);
      it.outline = it.off.pts;
    }
  }

  // Parafuso dentro da área de chanfro de uma forma: em vez de limitar o chanfro da forma inteira
  // (ou quebrar a malha), o chanfro abre só em volta do parafuso, com um assento de LUG_SEAT mm.
  // - Rebaixo/relevo: o fundo (topo) ganha um assento plano em volta do furo; a parede do chanfro
  //   contorna o assento (vira faixa de chanfro com largura variável, como na edição avançada).
  // - Furo (janela): a faixa do chanfro cresce em volta do parafuso, que fica na rampa do chanfro.
  const LUG_SEAT = 1.5;
  function seatLugs(p, ok, lim, cs, bandField, warnings) {
    const lugs = ok.filter(it => it.isLug);
    if (!lugs.length) return;
    const out = (it) => it.outline || it.poly;
    const seatR = p.lugD / 2 + (lugs[0].ch || 0) + LUG_SEAT;
    const seat = (l) => G.circle(l.center[0], l.center[1], seatR, Math.max(24, cs));
    const single = (res) => { const rs = G.regions(res); return rs.length === 1 && !rs[0].holes.length ? G.ccw(rs[0].outer) : null; };
    const near = (a, b) => bbOverlap(bbox(a), bbox(b));
    const nm = (it) => it.src.name || it.src.id;
    // furos em edição avançada: o parafuso na faixa (entre o contorno do chanfro e o do furo) fica na rampa;
    // se ele passa do contorno do chanfro, a faixa cresce em volta dele
    for (const h of ok) {
      if (h.type !== "hole" || !h.adv || h.seated || h.dropped) continue;
      const lk = lugs.filter(l => !l.bandOf && near(out(l), h.poly) && (G.polysCross(out(l), h.poly) || G.pointInPoly(l.center, h.poly)));
      if (!lk.length) continue;
      if (lk.some(l => G.polysCross(out(l), h.inner) || G.pointInPoly(l.center, h.inner))) {
        warnings.push({ id: h.src.id, text: `"${nm(h)}" encosta no furo de parafuso: ignorada. Afaste a forma ou diminua o furo/chanfro do parafuso.` });
        h.dropped = true; continue;
      }
      const grow = lk.filter(l => G.polysCross(seat(l), h.poly));
      if (grow.length) {
        const outer = single(G.boolean("union", [G.ccw(h.poly.slice())].concat(grow.map(seat))));
        const clash = !outer || outer.some(q => Math.hypot(q[0], q[1]) > lim) || G.polysCross(outer, h.inner) ||
          ok.some(o => o !== h && !lk.includes(o) && !o.dropped && near(out(o), outer) && G.polysCross(out(o), outer));
        if (clash) {
          warnings.push({ id: h.src.id, text: `O chanfro de "${nm(h)}" passa pelo furo de parafuso e não há espaço para abrir em volta dele: ignorada.` });
          h.dropped = true; continue;
        }
        Object.assign(h, { poly: outer, outline: outer, bb: bbox(outer), area: Math.abs(G.signedArea(outer)) });
        h.T = bandField(outer, h.inner);
      }
      h.seated = true;
      for (const l of lk) l.bandOf = h;
    }
    // furos com chanfro
    for (const h of ok) {
      if (h.type !== "hole" || h.adv || h.isLug || h.src.id === "bore" || !(h.ch > 0)) continue;
      const lk = lugs.filter(l => !l.bandOf && near(out(l), h.outline) && (G.polysCross(out(l), h.outline) || G.pointInPoly(l.center, h.outline)));
      if (!lk.length) continue;
      if (lk.some(l => G.polysCross(out(l), h.poly) || G.pointInPoly(l.center, h.poly))) {
        warnings.push({ id: h.src.id, text: `"${nm(h)}" encosta no furo de parafuso: ignorada. Afaste a forma ou diminua o furo/chanfro do parafuso.` });
        h.dropped = true; continue;
      }
      const outer = single(G.boolean("union", [G.ccw(h.outline.slice())].concat(lk.map(seat))));
      const clash = !outer || outer.some(q => Math.hypot(q[0], q[1]) > lim) ||
        ok.some(o => o !== h && !lk.includes(o) && !o.dropped && near(out(o), outer) && G.polysCross(out(o), outer));
      if (clash) {
        warnings.push({ id: h.src.id, text: `O chanfro de "${nm(h)}" passa pelo furo de parafuso e não há espaço para abrir em volta dele: ignorada.` });
        h.dropped = true; continue;
      }
      Object.assign(h, { adv: true, seated: true, inner: h.poly, poly: outer, outline: outer, depth: h.ch, bb: bbox(outer), area: Math.abs(G.signedArea(outer)) });
      h.T = bandField(outer, h.inner);
      for (const l of lk) l.bandOf = h;
    }
    // rebaixos e relevos com chanfro simples (sem rampa)
    for (const rel of ok) {
      if (rel.type !== "relief" || rel.adv || rel.isVoid || rel.heightF || !(rel.chamfer > 0) || rel.dropped) continue;
      const flat = rel.src && rel.src.flat;
      if (!flat && Math.abs(rel.height) < 1e-6) continue;
      const kids = ok.filter(k => k.parent === rel && !k.dropped);
      const lk = kids.filter(k => k.isLug && !k.bandOf);
      if (!lk.length) continue;
      const full = G.chamferRing(rel.poly, -rel.chamfer).pts;
      const bad = lk.filter(l => G.polysCross(out(l), full) || !G.pointInPoly(l.center, full));
      if (!bad.length) continue;
      const others = kids.filter(k => !lk.includes(k));
      const kidOk = (ring) => others.every(k => !G.polysCross(ring, out(k)) && G.pointInPoly(out(k)[0], ring));
      const inner0 = G.ccw(G.chamferRing(rel.poly, -rel.chamfer, others.length ? kidOk : null).pts);
      const limit = G.ccw(G.chamferRing(rel.poly, -Math.min(0.6, rel.chamfer / 2)).pts);
      const U = single(G.boolean("union", [inner0].concat(bad.map(seat))));
      const inner = U && single(G.boolean("inter", [U], [limit]));
      if (!inner || lk.some(l => G.polysCross(out(l), inner) || !G.pointInPoly(l.center, inner)) || others.some(k => G.polysCross(out(k), inner))) continue;
      rel.adv = true; rel.seated = true; rel.inner = inner; rel.chamfer = 0;
      rel.T = bandField(rel.poly, inner);
      if (!flat) { const H = rel.height, T = rel.T; rel.heightF = mkH((q) => H * T(q), (q) => { const g = T.grad(q); return [H * g[0], H * g[1]]; }); }
    }
  }
  function bbox(poly) {
    let a = Infinity, b = Infinity, c = -Infinity, e = -Infinity;
    for (const q of poly) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); e = Math.max(e, q[1]); }
    return [a, b, c, e];
  }
  function bbOverlap(A, B) { return A[0] <= B[2] && B[0] <= A[2] && A[1] <= B[3] && B[1] <= A[3]; }

  // ---------------------------------------------------------------- montagem
  // grp: grupo de cada triângulo (cada parede e cada área preenchida é um grupo; as normais só se
  // misturam dentro do grupo, então a quina entre parede e superfície fica marcada).
  // surf: 1 se o triângulo está numa superfície com normal exata (nrm).
  // mat: slot de pintura de cada triângulo (0 primária, 1 secundária, 2 lip, 3 misc).
  function Mesh() { this.pos = []; this.tris = []; this.nrm = new Map(); this.grp = []; this.surf = []; this.mat = []; this._g = 0; this.gnrm = new Map(); }
  Mesh.prototype._tag = function (from, surf, mat) {
    const g = this._fixed || ++this._g;
    for (let t = from / 3; t < this.tris.length / 3; t++) { this.grp[t] = g; this.surf[t] = surf; this.mat[t] = mat | 0; }
  };
  // peças inteiras (calota, parafuso) num grupo só: a suavização entre anéis fica a cargo do ângulo de quebra
  Mesh.prototype.oneGroup = function (fn) { this._fixed = ++this._g; try { fn(); } finally { this._fixed = 0; } };
  // tampa em leque (fecha um anel num ponto central)
  Mesh.prototype.fan = function (ring, center, mat) {
    const c = this.pos.length / 3;
    this.pos.push(center[0], center[1], center[2]);
    const from = this.tris.length, ids = ring.full || ring.ids, n = ids.length;
    for (let i = 0; i < n; i++) this.tris.push(ids[i], ids[(i + 1) % n], c);
    this._tag(from, 0, mat);
  };
  Mesh.prototype.ring = function (pts, zfun) {
    const ids = [];
    for (const q of pts) { ids.push(this.pos.length / 3); this.pos.push(q[0], q[1], zfun(q)); }
    return { pts, ids, full: ids };
  };
  // anel de chanfro: vários pontos do contorno original podem cair no mesmo vértice (canto fechado).
  // pts/ids = só os únicos (para preencher); full = um id por ponto original (para a parede).
  Mesh.prototype.ringGrouped = function (off, zfun) {
    const r = this.ring(off.pts, zfun);
    r.full = off.group.map(g => r.ids[g]);
    r.srcOf = off.srcOf; // cantos em arco: vários pontos do anel saem do mesmo ponto original
    return r;
  };
  Mesh.prototype.strip = function (A, B, mat) {
    let a = A.full || A.ids, b = B.full || B.ids;
    if (B.srcOf) a = B.srcOf.map(i => a[i]);
    else if (A.srcOf) b = A.srcOf.map(i => b[i]);
    const n = a.length;
    const tri = (x, y, z) => { if (x !== y && y !== z && x !== z) this.tris.push(x, y, z); };
    const from = this.tris.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      tri(a[i], a[j], b[j]); tri(a[i], b[j], b[i]);
    }
    this._tag(from, 0, mat);
  };
  // faixa entre um anel de n pontos (A) e um de n/2 (B), anéis concêntricos com o ponto 0 no mesmo ângulo:
  // 3 triângulos a cada 2 lados de A
  Mesh.prototype.stripHalf = function (A, B, mat) {
    const a = A.full || A.ids, b = B.full || B.ids, m = b.length, from = this.tris.length;
    for (let i = 0; i < m; i++) {
      const a0 = a[2 * i], a1 = a[2 * i + 1], a2 = a[(2 * i + 2) % a.length], b0 = b[i], b1 = b[(i + 1) % m];
      this.tris.push(a0, a1, b0, a1, b1, b0, a1, a2, b1);
    }
    this._tag(from, 0, mat);
  };
  // smooth === false: superfície sem normal exata (ex.: chanfro avançado); as normais saem da média
  // das faces dentro do grupo e os anéis de borda, que outras áreas também usam, não são tocados
  // Laplace com pesos de cotangente (triangulação de Delaunay: pesos de aresta >= 0).
  // Vértices [0, nOuter) valem 0, [nOuter, nContour) valem 1, o resto é resolvido (Gauss-Seidel com SOR).
  function harmonicT(pts, tris, nOuter, nContour, guess) {
    return harmonicSolve(pts, tris, nContour, (i) => (i < nOuter ? 0 : 1), guess ? (i) => guess(pts[i]) : () => 0.5);
  }
  function harmonicSolve(pts, tris, nContour, fixedVal, guess) {
    const n = pts.length, W = Array.from({ length: n }, () => new Map());
    const addW = (i, j, w) => { W[i].set(j, (W[i].get(j) || 0) + w); W[j].set(i, (W[j].get(i) || 0) + w); };
    for (let k = 0; k < tris.length; k += 3) {
      const v = [tris[k], tris[k + 1], tris[k + 2]];
      for (let e = 0; e < 3; e++) {
        const o = pts[v[e]], p = pts[v[(e + 1) % 3]], q = pts[v[(e + 2) % 3]];
        const ux = p[0] - o[0], uy = p[1] - o[1], vx = q[0] - o[0], vy = q[1] - o[1];
        const cr = Math.abs(ux * vy - uy * vx);
        addW(v[(e + 1) % 3], v[(e + 2) % 3], cr > 1e-12 ? (ux * vx + uy * vy) / cr / 2 : 0);
      }
    }
    const t = new Float64Array(n);
    for (let i = 0; i < n; i++) t[i] = i < nContour ? fixedVal(i) : guess(i);
    const nb = [];
    for (let i = nContour; i < n; i++) {
      const js = [], ws = []; let sw = 0;
      for (const [j, w0] of W[i]) { const w = Math.max(w0, 1e-6); js.push(j); ws.push(w); sw += w; }
      nb[i] = { js, ws, sw };
    }
    for (let it = 0; it < 4000; it++) {
      let md = 0;
      for (let i = nContour; i < n; i++) {
        const { js, ws, sw } = nb[i]; let s = 0;
        for (let k = 0; k < js.length; k++) s += ws[k] * t[js[k]];
        const nv = t[i] + 1.7 * (s / sw - t[i]);
        md = Math.max(md, Math.abs(nv - t[i])); t[i] = nv;
      }
      if (md < 1e-7) break;
    }
    return t;
  }

  // Triangula contornos (o 1º é o externo, os outros são buracos) e refina até maxEdge.
  // pts começa com os pontos dos contornos na ordem dada (nContour pontos), depois os pontos novos.
  function triangulateLoops(loops, maxEdge, graded) {
    const pts = [], holeIdx = [], boundary = new Set();
    const key = (a, b) => (a < b ? a + "," + b : b + "," + a);
    loops.forEach((loop, li) => {
      const s = pts.length;
      if (li > 0) holeIdx.push(s);
      loop.forEach(q => pts.push(q));
      for (let i = 0; i < loop.length; i++) boundary.add(key(s + i, s + ((i + 1) % loop.length)));
    });
    // pontos alinhados com os vizinhos confundem o ear clipping (arestas de contorno somem):
    // triangula sem eles e depois recoloca cada sequência em leque
    const starts = [0].concat(holeIdx), ends = holeIdx.concat([pts.length]);
    const flat = [], map = [], redHoles = [];
    for (let c = 0; c < starts.length; c++) {
      const s = starts[c], n = ends[c] - s;
      if (c > 0) redHoles.push(map.length);
      const keep = [];
      for (let k = 0; k < n; k++) {
        const a = pts[s + ((k - 1 + n) % n)], b = pts[s + k], q = pts[s + ((k + 1) % n)];
        const ux = b[0] - a[0], uy = b[1] - a[1], vx = q[0] - b[0], vy = q[1] - b[1];
        const cr = Math.abs(ux * vy - uy * vx), dot = ux * vx + uy * vy;
        if (cr > 1e-7 * Math.hypot(ux, uy) * Math.hypot(vx, vy) || dot < 0) keep.push(s + k);
      }
      const use = keep.length >= 3 ? keep : [...Array(n).keys()].map(k => s + k);
      for (const i of use) { map.push(i); flat.push(pts[i][0], pts[i][1]); }
    }
    let tris = G.earcut(flat, redHoles).map(i => map[i]);
    tris = restoreCollinear(tris, starts, pts.length);
    const nContour = pts.length;
    tris = G.delaunayFlip(pts, tris, boundary);
    if (graded) tris = G.gradedRefine(pts, tris, boundary, nContour, maxEdge);
    tris = G.refine(pts, tris, boundary, maxEdge, 6);
    tris = G.delaunayFlip(pts, tris, boundary);
    return { pts, tris, nContour };
  }

  Mesh.prototype.fill = function (outer, holes, zfun, maxEdge, mat, smooth) {
    const ids = [];
    for (const ring of [outer].concat(holes)) ring.ids.forEach(i => ids.push(i));
    const { pts, tris, nContour } = triangulateLoops([outer.pts].concat(holes.map(h => h.pts)), maxEdge, true);
    for (let i = nContour; i < pts.length; i++) {
      ids.push(this.pos.length / 3);
      this.pos.push(pts[i][0], pts[i][1], zfun(pts[i]));
    }
    const from = this.tris.length;
    for (const t of tris) this.tris.push(ids[t]);
    this._tag(from, smooth === false ? 0 : 1, mat);
    // superfície conhecida deste grupo (para medir a sombra contra a fórmula; não vai para o arquivo)
    (this.zOf = this.zOf || new Map()).set(this._g, zfun);
    if (zfun.groupNormals) {
      // normal exata por vértice só para este grupo (gradiente da superfície); os anéis de borda
      // continuam com a normal das áreas vizinhas
      const nbr = pts.map(() => new Set()), vt = pts.map(() => []), P = this.pos;
      for (let k = 0; k < tris.length; k += 3) for (let e = 0; e < 3; e++) { nbr[tris[k + e]].add(tris[k + (e + 1) % 3]); nbr[tris[k + e]].add(tris[k + (e + 2) % 3]); vt[tris[k + e]].push(k); }
      const faceN = (k) => {
        const [A, B, C] = [0, 1, 2].map(j => 3 * ids[tris[k + j]]);
        const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2];
        const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n) || 1;
        return [n[0] / l, n[1] / l, n[2] / l];
      };
      const cosMax = Math.cos(20 * Math.PI / 180);
      const hh = 0.05;
      for (let i = 0; i < pts.length; i++) {
        const [zx, zy] = zfun.grad(pts[i]);
        const l = Math.hypot(zx, zy, 1), nn = [-zx / l, -zy / l, 1 / l];
        // cantos dos contornos: a superfície abre em leque e não tem uma normal só
        if (vt[i].some(k => { const q = faceN(k); return Math.abs(q[0] * nn[0] + q[1] * nn[1] + q[2] * nn[2]) < cosMax; })) {
          if (!zfun.exactAlways) continue; // campo antigo: ali fica a média dos triângulos
          // campo por distância: cada triângulo leva a normal da fórmula num ponto logo dentro dele,
          // perto deste vértice (a fatia do cone / o lado da meia-esquadria onde o triângulo está)
          this.cnrm = this.cnrm || new Map();
          for (const k of vt[i]) {
            const a = pts[tris[k]], b = pts[tris[k + 1]], c = pts[tris[k + 2]], cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3;
            const q = [pts[i][0] * 0.8 + cx * 0.2, pts[i][1] * 0.8 + cy * 0.2], [gx, gy] = zfun.grad(q), lq = Math.hypot(gx, gy, 1);
            const corner = tris[k] === i ? 0 : tris[k + 1] === i ? 1 : 2;
            this.cnrm.set(from + k + corner, [-gx / lq, -gy / lq, 1 / lq]);
          }
          continue;
        }
        this.gnrm.set(this._g + ":" + ids[i], nn);
      }
      return;
    }
    if (smooth === false) return;
    // normal exata da superfície (gradiente de z) em cada vértice desta área: sombreamento liso
    // mesmo com triângulos de formatos diferentes
    const h = 0.05;
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i];
      let dzx, dzy;
      if (zfun.grad) [dzx, dzy] = zfun.grad(pts[i]);
      else { dzx = (zfun([x + h, y]) - zfun([x - h, y])) / (2 * h); dzy = (zfun([x, y + h]) - zfun([x, y - h])) / (2 * h); }
      const l = Math.hypot(dzx, dzy, 1);
      this.nrm.set(ids[i], [-dzx / l, -dzy / l, 1 / l]);
    }
  };

  // O earcut pula pontos de contorno exatamente alinhados (bordas retas). Eles existem nas paredes,
  // então sem eles a malha abriria (e daria linha preta). Recoloca cada sequência pulada em leque
  // dentro do triângulo que usa a aresta que os "atravessa".
  function restoreCollinear(tris, starts, total) {
    const used = new Uint8Array(total);
    for (const i of tris) used[i] = 1;
    const ends = starts.slice(1).concat([total]);
    for (let c = 0; c < starts.length; c++) {
      const s = starts[c], n = ends[c] - s;
      if (n < 3) continue;
      let first = -1;
      for (let k = 0; k < n; k++) if (used[s + k]) { first = k; break; }
      if (first < 0) continue;
      let k = first;
      do {
        const u = s + k;
        let j = (k + 1) % n;
        const skipped = [];
        while (!used[s + j] && j !== first) { skipped.push(s + j); j = (j + 1) % n; }
        const v = s + j;
        if (skipped.length) {
          for (let t = 0; t < tris.length; t += 3) {
            let e = -1;
            for (let q = 0; q < 3; q++) if (tris[t + q] === u && tris[t + ((q + 1) % 3)] === v) e = q;
            let rev = false;
            if (e < 0) for (let q = 0; q < 3; q++) if (tris[t + q] === v && tris[t + ((q + 1) % 3)] === u) { e = q; rev = true; }
            if (e < 0) continue;
            const w = tris[t + ((e + 2) % 3)];
            const chain = [u].concat(skipped, [v]);
            if (rev) chain.reverse();
            const fan = [];
            for (let q = 0; q + 1 < chain.length; q++) fan.push(chain[q], chain[q + 1], w);
            tris.splice(t, 3, ...fan);
            for (const x of skipped) used[x] = 1;
            break;
          }
        }
        k = j;
      } while (k !== first);
    }
    return tris;
  }

  // orienta todos os triângulos de forma coerente (BFS pelas arestas) e para fora (volume > 0)
  function orient(mesh) {
    const T = mesh.tris, nt = T.length / 3, edgeMap = new Map();
    for (let t = 0; t < nt; t++) {
      for (let k = 0; k < 3; k++) {
        const a = T[3 * t + k], b = T[3 * t + ((k + 1) % 3)];
        const key = a < b ? a + "," + b : b + "," + a;
        (edgeMap.get(key) || edgeMap.set(key, []).get(key)).push(t);
      }
    }
    const done = new Uint8Array(nt);
    const has = (t, a, b) => { for (let k = 0; k < 3; k++) if (T[3 * t + k] === a && T[3 * t + ((k + 1) % 3)] === b) return true; return false; };
    const flip = (t) => { const x = T[3 * t + 1]; T[3 * t + 1] = T[3 * t + 2]; T[3 * t + 2] = x; };
    for (let s = 0; s < nt; s++) {
      if (done[s]) continue;
      done[s] = 1;
      const comp = [s], stack = [s];
      while (stack.length) {
        const t = stack.pop();
        for (let k = 0; k < 3; k++) {
          const a = T[3 * t + k], b = T[3 * t + ((k + 1) % 3)];
          const key = a < b ? a + "," + b : b + "," + a;
          const nb = edgeMap.get(key);
          if (nb.length !== 2) continue;
          const u = nb[0] === t ? nb[1] : nb[0];
          if (done[u]) continue;
          if (has(u, a, b)) flip(u); // vizinho deve percorrer a aresta ao contrário
          done[u] = 1;
          comp.push(u);
          stack.push(u);
        }
      }
      let vol = 0;
      const P = mesh.pos;
      for (const t of comp) {
        const a = 3 * T[3 * t], b = 3 * T[3 * t + 1], c = 3 * T[3 * t + 2];
        vol += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]);
      }
      if (vol < 0) for (const t of comp) flip(t);
    }
  }

  function buildFace(p, d, items, fns, warnings) {
    const m = new Mesh();
    const { dishZ, zBack } = fns;
    const r = (q) => Math.hypot(q[0], q[1]);
    // altura constante: z = concavidade + h. Rampa: z = concavidade + h(q), com gradiente exato para a normal
    const front = (h) => {
      if (typeof h !== "function") return (q) => dishZ(r(q)) + h;
      const z = (q) => dishZ(r(q)) + h(q);
      z.grad = (q) => {
        const e = 0.05, g = h.grad(q), [x, y] = q;
        return [(dishZ(r([x + e, y])) - dishZ(r([x - e, y]))) / (2 * e) + g[0], (dishZ(r([x, y + e])) - dishZ(r([x, y - e]))) / (2 * e) + g[1]];
      };
      return z;
    };
    const back = (q) => zBack(r(q));
    const ec = Math.max(0, p.edgeChamfer);
    const nEdge = Math.max(p.barrelSegs | 0, 24, Math.ceil((2 * Math.PI * d.Rface) / p.sampleStep / 1.5));

    const E0 = m.ring(G.circle(0, 0, d.Rface - ec, nEdge), front(0));
    const EB = m.ring(G.circle(0, 0, d.Rface, nEdge), back);
    if (ec > 0) {
      const E1 = m.ring(G.circle(0, 0, d.Rface, nEdge), (q) => dishZ(r(q)) - ec);
      m.strip(E0, E1, p.paintEdge); m.strip(E1, EB, p.paintEdge);
    } else m.strip(E0, EB, p.paintEdge);
    // pintura do topo de cada relevo: escolhida na forma, ou automática (rebaixo = secundária);
    // o "vazio" de um anel volta ao nível de baixo, então usa a pintura de lá
    const topPaint = (it) => {
      if (!it) return p.paintFace;
      if (it.isVoid) return topPaint(it.parent && it.parent.parent);
      const v = slotOf(it.src && it.src.paint);
      if (v !== null) return v;
      return it.height < 0 ? 1 : p.paintFace;
    };

    // paredes/chanfro e o lado de dentro dos furos: escolha da forma, ou a geral do painel
    const wallPaint = (it) => { const v = slotOf(it && it.src && it.src.paintWalls); return v !== null ? v : p.paintWalls; };
    const innerPaint = (it) => { const v = slotOf(it && it.src && it.src.paintInside); return v !== null ? v : p.paintWindows; };
    const limited = (it, used) => {
      const want = it.type === "relief" ? it.chamfer : it.ch;
      if (used < want - 0.01 && it.src && it.src.name !== "furo de parafuso" && it.src.id !== "bore")
        warnings.push({ id: it.src.id, soft: true, text: `Chanfro de "${it.src.name || it.src.id}" limitado a ${used.toFixed(1)} mm (a forma é estreita demais para ${want} mm).` });
    };
    // furos: o contorno externo (com chanfro) já vem de collectItems (prepHole), porque o topo do
    // relevo pai não pode cruzá-lo. bandOf = parafuso que fica na faixa de chanfro de um furo.
    const kidsOf = (it, onBand) => items.filter(k => k.parent === it && !k.bandOf && (onBand == null || !!k.onBand === onBand));
    // chanfro avançado: z vai da borda externa (t = 0) até o contorno interno (t = 1) pela proporção das
    // distâncias aos dois contornos; malha mais fina que a da face para a superfície ficar lisa
    const chEdge = Math.max(3, p.maxEdge / 4);
    const withGrad = (z) => {
      if (z.grad) return z;
      const e = 0.05;
      z.grad = (q) => [(z([q[0] + e, q[1]]) - z([q[0] - e, q[1]])) / (2 * e), (z([q[0], q[1] + e]) - z([q[0], q[1] - e])) / (2 * e)];
      return z;
    };
    const advChamfer = (outerRing, holes, zf, it) => {
      zf.groupNormals = true;
      // campo por distância: inclinação limitada, a normal da fórmula vale em todos os vértices
      if (it.T && it.T.dist) zf.exactAlways = true;
      m.fill(outerRing, holes, zf, chEdge, wallPaint(it), false);
    };
    const bands = [];
    for (const it of items) {
      if (it.adv) {
        if (it.type === "relief") {
          it.frontRing = m.ring(it.poly, front(it.hParent));
          it.topRing = m.ring(it.inner, front(it.hSelf));
          bands.push(it); // a faixa (com as filhas que estão nela) é preenchida depois do laço
        } else {
          const h = it.hParent;
          it.frontRing = m.ring(it.poly, front(h));
          const S = m.ring(it.inner, (q) => dishZ(r(q)) + hv(h, q) - it.ch);
          it.backRing = m.ring(it.inner, back);
          const z0 = withGrad(front(h)), T = it.T, ch = it.ch;
          const zf = (q) => z0(q) - ch * T(q);
          zf.grad = (q) => { const a = z0.grad(q), b = T.grad(q); return [a[0] - ch * b[0], a[1] - ch * b[1]]; };
          advChamfer(it.frontRing, [S].concat(items.filter(k => k.bandOf === it).map(k => k.frontRing)), zf, it);
          m.strip(S, it.backRing, innerPaint(it));
        }
        continue;
      }
      if (it.type === "relief" && it.fitPieces && it.chamfer > 0 && !it.fringe) {
        // forma que engoliu uma peça encaixada: na volta de baixo do chanfro o nível salta (topo da peça →
        // fundo) onde a borda da peça cruza. Põe pares de pontos colados na borda, no pé desses cruzamentos,
        // para a volta de baixo ter pontos dos dois lados do salto e o degrau ficar em pé.
        const kids = kidsOf(it);
        const kidOk = (ring) => kids.every(k => !G.polysCross(ring, k.outline || k.poly) && G.pointInPoly((k.outline || k.poly)[0], ring));
        const ring = G.chamferRing(it.poly, -it.chamfer, kids.length ? kidOk : null).pts;
        const P = it.poly, ins = [];
        const segX = (a, b, c, d) => { const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (Math.abs(den) < 1e-12) return null;
          const s = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den;
          return s >= 0 && s <= 1 && u >= 0 && u <= 1 ? [a[0] + s * (b[0] - a[0]), a[1] + s * (b[1] - a[1])] : null; };
        for (const f of it.fitPieces) {
          const F = f.poly;
          for (let i = 0; i < ring.length; i++) for (let k = 0; k < F.length; k++) {
            const c = segX(ring[i], ring[(i + 1) % ring.length], F[k], F[(k + 1) % F.length]);
            if (!c) continue;
            // pé do cruzamento na borda
            let best = null;
            for (let s = 0; s < P.length; s++) { const a = P[s], b = P[(s + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
              const u = Math.max(0, Math.min(1, ((c[0] - a[0]) * dx + (c[1] - a[1]) * dy) / L2)), d = Math.hypot(a[0] + u * dx - c[0], a[1] + u * dy - c[1]);
              if (!best || d < best.d) best = { d, s, u, L: Math.sqrt(L2) }; }
            ins.push(best);
          }
        }
        if (ins.length) {
          const out = [];
          for (let s = 0; s < P.length; s++) {
            out.push(P[s]);
            const a = P[s], b = P[(s + 1) % P.length], us = [];
            for (const x of ins) if (x.s === s) { const e = 0.05 / x.L; for (const u of [x.u - e, x.u + e]) if (u > 1e-3 && u < 1 - 1e-3) us.push(u); }
            us.sort((x, y) => x - y);
            let last = 0; for (const u of us) { if (u - last < 1e-4) continue; out.push([a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])]); last = u; }
          }
          it.poly = out;
        }
      }
      if (it.type === "relief") {
        it.frontRing = m.ring(it.fringe || it.poly, front(it.hParent));
        if (it.fringe) { it.topRing = m.ring(it.poly, front(it.hSelf)); m.strip(it.frontRing, it.topRing, wallPaint(it)); continue; }
        if (!it.heightF && !(it.src && it.src.flat) && Math.abs(it.height) < 1e-6) { it.topRing = it.frontRing; continue; } // só divide a área
        if (it.chamfer > 0) {
          // o topo não pode cruzar as formas que estão dentro deste relevo
          const kids = kidsOf(it);
          const kidOk = (ring) => kids.every(k => !G.polysCross(ring, k.outline || k.poly) && G.pointInPoly((k.outline || k.poly)[0], ring));
          const off = G.chamferRing(it.poly, -it.chamfer, kids.length ? kidOk : null);
          limited(it, off.used);
          it.topRing = m.ringGrouped(off, front(it.hSelf));
        } else it.topRing = m.ring(it.poly, front(it.hSelf));
        m.strip(it.frontRing, it.topRing, wallPaint(it));
      } else {
        const h = it.hParent;
        const ch = it.ch;
        const S = m.ring(it.poly, (q) => dishZ(r(q)) + hv(h, q) - ch);
        it.backRing = m.ring(it.poly, back);
        if (ch > 0) {
          const off = it.off;
          limited(it, off.used);
          it.frontRing = m.ringGrouped(off, front(h));
          m.strip(it.frontRing, S, wallPaint(it));
        } else it.frontRing = S;
        m.strip(S, it.backRing, innerPaint(it));
      }
    }
    for (const it of bands) {
      const onBand = kidsOf(it, true).map(k => k.frontRing);
      advChamfer(it.frontRing, [it.topRing].concat(onBand), withGrad(front(it.hSelf)), it);
    }
    const top = items.filter(it => !it.parent && !it.bandOf);
    m.fill(E0, top.map(it => it.frontRing), front(items.hFace || 0), p.maxEdge, p.paintFace);
    for (const it of items) {
      if (it.type !== "relief") continue;
      const kids = kidsOf(it, false);
      m.fill(it.topRing, kids.map(k => k.frontRing), front(it.dip ? hAdd(it.hSelf, it.dip) : it.hSelf), p.maxEdge, topPaint(it));
    }
    m.fill(EB, items.filter(it => it.type === "hole").map(it => it.backRing), back, p.maxEdge, p.paintBack);
    orient(m);
    return m;
  }

  // ---------------------------------------------------------------- tala (barril)
  function barrelSection(p, d) {
    const { R, W, Rf, c } = d, t = p.wall;
    const lipRound = Math.min(4, c / 2);
    const A = W + 2 * c;
    const seat = [[c, Rf - lipRound], [c, R + 5], [c + 1.5, R + 1.5], [c + 5, R], [c + 18, R], [c + 20, R + 1.2], [c + 22, R]];
    const lip = [[0, Rf - lipRound], [c * 0.15, Rf - lipRound * 0.25], [c * 0.5, Rf], [c * 0.85, Rf - lipRound * 0.25]];
    const outboardLip = lip.concat(seat);
    const inboard = outboardLip.slice().reverse().map(([a, rr]) => [A - a, rr]);
    // sem aba: a própria face é a aba da frente; a tala começa embutida 0,5 mm atrás dela
    const a0 = c - 0.5;
    const outboard = d.flush ? [[a0, R + 5], [c + 1.5, R + 1.5], [c + 5, R], [c + 18, R], [c + 20, R + 1.2], [c + 22, R]] : outboardLip;
    const aStart = d.flush ? a0 : 0;

    const wd = p.wellDepth, lo = c + 25, hi = A - c - 25, slope = wd * 0.8;
    let ww = Math.max(0.3 * W, 40);
    if (ww + 2 * slope > hi - lo) ww = Math.max(2, hi - lo - 2 * slope);
    const free = Math.max(0, hi - lo - ww - 2 * slope);
    const x0 = lo + free * p.wellPos;
    const well = wd > 0 ? [[x0, R], [x0 + slope, R - wd], [x0 + slope + ww, R - wd], [x0 + 2 * slope + ww, R]] : [];
    const outer = outboard.concat(well, inboard);
    const inner = [[A, R - t]].concat(well.slice().reverse().map(([a, rr]) => [a, rr - t]), [[aStart, R - t]]);
    const pts = [];
    for (const q of outer.concat(inner)) if (!pts.length || G.dist(q, pts[pts.length - 1]) > 1e-6) pts.push(q);
    return pts;
  }

  function buildBarrel(p, d) {
    const m = new Mesh();
    const prof = barrelSection(p, d);
    const n = Math.max(24, p.barrelSegs | 0);
    const rings = [];
    for (let k = 0; k < n; k++) {
      const a = (2 * Math.PI * k) / n, ca = Math.cos(a), sa = Math.sin(a);
      const ids = [];
      for (const [ax, rr] of prof) { ids.push(m.pos.length / 3); m.pos.push(rr * ca, rr * sa, -ax); }
      rings.push(ids);
    }
    const L = prof.length;
    // abas (lado de fora do assento) vão no slot Lip; o resto da tala no slot escolhido
    const Aw = d.W + 2 * d.c;
    const segMat = prof.map((q, i) => {
      const q2 = prof[(i + 1) % L], isLip = (x) => (x[0] <= d.c + 0.01 || x[0] >= Aw - d.c - 0.01) && x[1] >= d.R + 4.9;
      return isLip(q) && isLip(q2) ? 2 : p.paintBarrel;
    });
    for (let k = 0; k < n; k++) {
      const A = rings[k], B = rings[(k + 1) % n];
      for (let i = 0; i < L; i++) {
        const j = (i + 1) % L;
        m.tris.push(A[i], A[j], B[j], A[i], B[j], B[i]);
        m.mat.push(segMat[i], segMat[i]);
      }
    }
    orient(m);
    return { mesh: m, profile: prof };
  }

  // ---------------------------------------------------------------- parafusos (slot Bolts) e calota (slot CenterCap)
  function buildExtras(p, d, items, fns) {
    const m = new Mesh();
    const { dishZ, zBack } = fns;
    const N = Math.max(12, Math.round(Math.max(12, p.circleSegs | 0) / 6) * 6); // múltiplo de 6 (sextavado)
    const ang = (i) => (2 * Math.PI * i) / N;
    const ringAt = (fnR, cx, cy, z, n = N) => {
      const pts = [], ang = (i) => (2 * Math.PI * i) / n;
      for (let i = 0; i < n; i++) { const a = ang(i), r = fnR(a); pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
      return m.ring(pts, () => z);
    };
    const solid = (rings, cx, cy) => {
      for (let k = 0; k + 1 < rings.length; k++) m.strip(rings[k], rings[k + 1], 3);
      m.fan(rings[0], [cx, cy, rings[0].z], 3);
      m.fan(rings[rings.length - 1], [cx, cy, rings[rings.length - 1].z], 3);
    };
    const mk = (fnR, cx, cy, z, n) => Object.assign(ringAt(fnR, cx, cy, z, n), { z });
    if (p.boltOn) {
      for (const it of items) {
        if (!it.isLug) continue;
        const [cx, cy] = it.center, rr = Math.hypot(cx, cy);
        // boca do furo inclinada (parafuso na rampa de um chanfro): mede pelo ponto mais baixo da borda
        const zFace = Math.min(dishZ(rr) + (hv(it.hParent, it.center) || 0), ...it.poly.map(q => dishZ(Math.hypot(q[0], q[1])) + (hv(it.hParent, q) || 0)));
        const holeR = p.lugD / 2;
        const corner = Math.min(p.boltHex / 2 / Math.cos(Math.PI / 6), holeR - 0.4);
        if (corner < 2) continue;
        const apo = corner * Math.cos(Math.PI / 6);
        const hex = (s) => (a) => { const f = ((a % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3); return (s * apo) / Math.cos(f - Math.PI / 6); };
        const circ = (r) => () => r;
        const collarR = Math.min(holeR - 0.3, corner * 1.1);
        const zTop = zFace - p.boltDepth;
        const z0 = Math.max(zTop - p.boltHeadH, zBack(rr) + 0.5);
        if (zTop - z0 < 2) continue;
        const collarH = Math.min(3, (zTop - z0) * 0.3), bevel = Math.min(1.2, (zTop - z0) * 0.15);
        m.oneGroup(() => solid([mk(circ(collarR), cx, cy, z0), mk(circ(collarR), cx, cy, z0 + collarH), mk(hex(1), cx, cy, z0 + collarH),
          mk(hex(1), cx, cy, zTop - bevel), mk(hex(0.88), cx, cy, zTop)], cx, cy));
      }
    }
    if (p.capOn && capDiam(p) > 0) {
      const maxR = p.lugN > 0 && !p.lugCovered ? p.pcd / 2 - p.lugD / 2 - 2 : d.Rface * 0.55;
      const R = Math.min(capDiam(p) / 2, maxR);
      const bore = items.find(it => it.src && it.src.id === "bore");
      const zb = dishZ(R) + (bore ? hv(bore.hParent, [R, 0]) || 0 : 0);
      const circ = (r) => () => r;
      // calota em destaque no centro: pelo menos 24 lados mesmo na malha de jogo; cúpula com mais anéis
      let nc = Math.max(24, N, Math.round((2 * Math.PI * R) / Math.max(3, p.sampleStep * 2))); // calota grande ganha mais lados
      nc += nc % 2; // par: o anel de dentro da cúpula usa metade dos lados
      if (p.capStyle === "lock") { buildCenterLock(m, p, R, zb, nc); orient(m); return m; }
      const rings = [mk(circ(R), 0, 0, zb - 1.5, nc), mk(circ(R), 0, 0, zb + 1.2, nc)];
      // anéis da cúpula conforme a qualidade (a borda e o perfil não mudam; menos degraus no meio, que quase
      // não curva); o último anel tem metade dos lados, então o centro não vira um leque denso
      const fr = p.sampleStep >= 15 ? [0.9, 0.7, 0.45] : p.sampleStep >= 7 ? [0.93, 0.8, 0.62, 0.4] : [0.95, 0.86, 0.74, 0.6, 0.44, 0.26];
      fr.forEach((f, k) => rings.push(mk(circ(R * f), 0, 0, zb + 1.2 + p.capDome * (1 - f * f), k === fr.length - 1 ? nc / 2 : nc)));
      const top = rings[rings.length - 1];
      m.oneGroup(() => {
        for (let k = 0; k + 2 < rings.length; k++) m.strip(rings[k], rings[k + 1], 4);
        m.stripHalf(rings[rings.length - 2], top, 4);
        m.fan(rings[0], [0, 0, zb - 1.5], 4);
        m.fan(top, [0, 0, zb + 1.2 + p.capDome], 4);
      });
    }
    orient(m);
    return m;
  }

  // Center lock decorativo: porca com entalhes na borda (planta), chanfro no topo, anel elevado
  // (slot próprio, ex.: o anel vermelho) e emblema abaulado no meio. Tudo fechado, sobre a face no centro.
  function buildCenterLock(m, p, R, zb, nc) {
    const H = Math.max(2, +p.clH || 12), c = Math.min(1.2, H * 0.15);
    const nN = Math.max(0, Math.round(+p.clNotches || 0));
    const dN = nN ? Math.min(Math.max(0.5, +p.clNotchD || 5), R * 0.3) : 0;
    const hw = nN ? Math.min(((+p.clNotchW || 8) / 2) / R, Math.PI / nN * 0.8) : 0;
    // modelo da planta: ângulos com marca "dentro do entalhe"
    const tpl = [];
    const inNotch = (a) => { if (!nN) return false; const per = (2 * Math.PI) / nN; let x = ((a % per) + per) % per; if (x > per / 2) x -= per; return Math.abs(x) < hw; };
    for (let i = 0; i < nc; i++) { const a = (2 * Math.PI * i) / nc; if (!inNotch(a)) tpl.push({ a, d: 0 }); }
    for (let k = 0; k < nN; k++) {
      const ac = (2 * Math.PI * k) / nN;
      tpl.push({ a: ac - hw, d: 0 }, { a: ac - hw + 1e-6, d: 1 }, { a: ac + hw - 1e-6, d: 1 }, { a: ac + hw, d: 0 });
    }
    const norm = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    tpl.sort((x, y) => norm(x.a) - norm(y.a));
    const outline = (r, z) => m.ring(tpl.map(t => { const rr = r - t.d * dN; return [rr * Math.cos(t.a), rr * Math.sin(t.a)]; }), () => z);
    const circle = (r, z) => m.ring(G.circle(0, 0, r, nc), () => z);
    const ringR = Math.max(4, Math.min((+p.clRingD || 66) / 2, R - c - dN - 1.5));
    const ringW = Math.max(0.8, Math.min(+p.clRingW || 5, ringR - 3));
    const rh = Math.max(0, +p.clRingH || 0), zt = zb + H;
    const nut = p.paintClNut | 0, ring = p.paintClRing | 0, emb = p.paintClEmblem | 0;
    const R0 = outline(R, zb - 1.5), R1 = outline(R, zt - c), R2 = outline(R - c, zt);
    m.oneGroup(() => { m.strip(R0, R1, nut); m.strip(R1, R2, nut); m.fan(R0, [0, 0, zb - 1.5], nut); });
    const C1 = circle(ringR, zt);
    m.fill(R2, [C1], () => zt, Math.max(6, p.maxEdge / 2), nut);
    const C2 = circle(ringR, zt + rh), C3 = circle(ringR - ringW, zt + rh), C4 = circle(ringR - ringW, zt);
    m.strip(C1, C2, ring);
    m.fill(C2, [C3], () => zt + rh, Math.max(6, p.maxEdge / 2), ring);
    m.strip(C3, C4, ring);
    // emblema: cúpula a partir do pé do anel
    const Re = ringR - ringW, dome = [C4];
    for (const f of [0.9, 0.75, 0.55, 0.3]) dome.push(circle(Re * f, zt + p.capDome * (1 - f * f)));
    m.oneGroup(() => {
      for (let k = 0; k + 1 < dome.length; k++) m.strip(dome[k], dome[k + 1], emb);
      m.fan(dome[dome.length - 1], [0, 0, zt + p.capDome], emb);
    });
  }

  function build(params, shapes) {
    const p = Object.assign({}, DEFAULTS, params);
    const d = dims(p);
    const warnings = [];
    const fns = makeFns(p, d);
    const items = collectItems(p, d, shapes, warnings, fns);
    const face = buildFace(p, d, items, fns, warnings);
    const barrel = buildBarrel(p, d);
    const misc = buildExtras(p, d, items, fns);
    if (p.lugCovered && p.lugN > 0 && (!p.capOn || capDiam(p) < capCoverD(p) - 0.01))
      warnings.push({ id: "cap", soft: true, text: `Parafusos cobertos: a calota precisa de pelo menos ${Math.ceil(capCoverD(p))} mm para cobrir a furação.` });
    const outlines = items.filter(it => it.modified).map(it => it.poly);
    // desnível embaixo de cada forma de topo plano (mostrado no painel para escolher a altura da base)
    const flatInfo = {};
    for (const it of items) if (it.flatSpread != null && it.src) flatInfo[it.src.id] = Math.max(flatInfo[it.src.id] || 0, it.flatSpread);
    return { flatInfo, face, barrel: barrel.mesh, misc, profile: barrel.profile, dims: d, warnings, params: p, outlines };
  }

  // Ø mínimo da calota para cobrir a furação (com 3 mm de sobra)
  function capCoverD(params) { const p = Object.assign({}, DEFAULTS, params); return p.pcd + p.lugD + 6; }
  // Ø automático da calota (ligada ao furo central): 2 mm de borda além do furo, passando do chanfro dele;
  // com parafusos cobertos, o Ø que cobre a furação
  function capAutoD(params) {
    const p = Object.assign({}, DEFAULTS, params);
    if (p.lugCovered && p.lugN > 0) return Math.ceil(capCoverD(p));
    return p.boreD > 0 ? +(p.boreD + 4).toFixed(1) : 60;
  }
  // Ø usado na geração: automático enquanto ligado ao furo, senão o valor do usuário
  function capDiam(params) { const p = Object.assign({}, DEFAULTS, params); return p.capLink ? capAutoD(p) : p.capD; }

  // checagem de malha fechada (usada nos testes e no painel)
  function stats(mesh) {
    const e = new Map();
    const T = mesh.tris;
    for (let t = 0; t < T.length; t += 3) {
      for (let k = 0; k < 3; k++) {
        const a = T[t + k], b = T[t + ((k + 1) % 3)];
        const key = a < b ? a + "," + b : b + "," + a;
        e.set(key, (e.get(key) || 0) + 1);
      }
    }
    let open = 0, nonManifold = 0;
    for (const c of e.values()) { if (c === 1) open++; else if (c > 2) nonManifold++; }
    return { verts: mesh.pos.length / 3, tris: T.length / 3, open, nonManifold };
  }

  root.WS.Wheel = { DEFAULTS, QUALITY, SLOTS, slotsUsed, build, dims, stats, capCoverD, capAutoD, capDiam, _Mesh: Mesh,
    _fns: (params) => { const p = Object.assign({}, DEFAULTS, params); return makeFns(p, dims(p)); } };
})(typeof window !== "undefined" ? window : globalThis);
