// Geometria 2D: curvas Bézier, polígonos, offset (chanfro) e triangulação (ear clipping com furos).
// Sem dependências. Unidades: mm. Plano XY da vista frontal (x direita, y cima).
(function (root) {
  "use strict";
  const G = {};

  // ---------------------------------------------------------------- Bézier
  // nó: {x, y, ix, iy, ox, oy}  (alças relativas ao ponto: entrada i, saída o)
  function bez(p0, p1, p2, p3, t) {
    const u = 1 - t;
    const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
  }
  G.segmentControls = function (a, b) {
    return [[a.x, a.y], [a.x + (a.ox || 0), a.y + (a.oy || 0)], [b.x + (b.ix || 0), b.y + (b.iy || 0)], [b.x, b.y]];
  };
  G.isStraight = function (a, b) {
    return !(a.ox || a.oy || b.ix || b.iy);
  };
  // Amostra um caminho fechado. step = distância máxima entre pontos (mm); tolDeg = quanto a curva
  // pode virar entre dois pontos (graus). Trechos retos ficam só com o passo; curvas ganham pontos
  // conforme a curvatura (malha mais leve para jogo sem perder a forma).
  // valFn(i, f): valor opcional em cada amostra (i = trecho, f = fração do comprimento do trecho);
  // vai na propriedade .h de cada ponto (usado nas rampas: altura por ponto)
  // chordErr (mm, opcional): desvio máximo entre a curva e a reta que a substitui. Um arco pequeno fica
  // bem descrito com poucos pontos; sem isso, um canto arredondado de 3 mm ganhava tantos pontos quanto
  // uma curva de 300 mm (só pelo ângulo) e virava um leque de triângulos finos na malha.
  G.samplePath = function (nodes, step, tolDeg, valFn, chordErr) {
    const tol = ((tolDeg || 4) * Math.PI) / 180;
    const pts = [];
    const n = nodes.length;
    for (let i = 0; i < n; i++) {
      const a = nodes[i], b = nodes[(i + 1) % n];
      const c = G.segmentControls(a, b);
      // espaçamento uniforme por comprimento de arco (t uniforme junta pontos nas pontas)
      const M = 64, cum = [0];
      let prev = c[0];
      for (let k = 1; k <= M; k++) {
        const q = bez(c[0], c[1], c[2], c[3], k / M);
        cum.push(cum[k - 1] + dist(prev, q));
        prev = q;
      }
      const len = cum[M];
      let turn = 0;
      if (!G.isStraight(a, b)) {
        let pd = null;
        for (let k = 0; k <= M; k++) {
          const q0 = bez(c[0], c[1], c[2], c[3], Math.max(0, k / M - 0.002)), q1 = bez(c[0], c[1], c[2], c[3], Math.min(1, k / M + 0.002));
          const dd = Math.atan2(q1[1] - q0[1], q1[0] - q0[0]);
          if (pd !== null) { let x = dd - pd; while (x > Math.PI) x -= 2 * Math.PI; while (x < -Math.PI) x += 2 * Math.PI; turn += Math.abs(x); }
          pd = dd;
        }
      }
      let byTurn = Math.ceil(turn / tol);
      if (chordErr > 0 && turn > 1e-6) {
        // raio médio do trecho; ângulo máximo por segmento com desvio de corda <= chordErr
        const rad = len / turn, maxA = chordErr >= rad ? Math.PI : 2 * Math.acos(1 - chordErr / rad);
        byTurn = Math.min(byTurn, Math.max(1, Math.ceil(turn / maxA)));
      }
      const segs = Math.max(1, Math.round(len / step), byTurn);
      let j = 0;
      for (let k = 0; k < segs; k++) {
        const target = (len * k) / segs;
        while (j < M - 1 && cum[j + 1] < target) j++;
        const span = cum[j + 1] - cum[j] || 1;
        const t = (j + (target - cum[j]) / span) / M;
        const q = bez(c[0], c[1], c[2], c[3], t);
        if (valFn) q.h = valFn(i, k / segs);
        pts.push(q);
      }
    }
    return G.cleanPoly(pts, 1e-3);
  };
  G.bezierPoint = bez;

  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  G.dist = dist;

  // ---------------------------------------------------------------- polígonos
  G.signedArea = function (pts) {
    let s = 0;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) s += (pts[j][0] - pts[i][0]) * (pts[j][1] + pts[i][1]);
    return s / 2; // > 0 = anti-horário (CCW) com y para cima
  };
  G.ccw = function (pts) { return G.signedArea(pts) >= 0 ? pts.slice() : pts.slice().reverse(); };
  G.cleanPoly = function (pts, eps) {
    const out = [];
    for (const p of pts) if (!out.length || dist(out[out.length - 1], p) > eps) out.push(p);
    while (out.length > 2 && dist(out[0], out[out.length - 1]) <= eps) out.pop();
    return out;
  };
  G.pointInPoly = function (p, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  // distância de um ponto até o contorno fechado
  G.distToPoly = function (q, P) {
    let best = Infinity;
    for (let i = 0, n = P.length; i < n; i++) {
      const a = P[i], b = P[(i + 1) % n], ex = b[0] - a[0], ey = b[1] - a[1], l2 = ex * ex + ey * ey;
      let t = l2 > 0 ? ((q[0] - a[0]) * ex + (q[1] - a[1]) * ey) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = a[0] + t * ex - q[0], dy = a[1] + t * ey - q[1], d2 = dx * dx + dy * dy;
      if (d2 < best) best = d2;
    }
    return Math.sqrt(best);
  };
  G.rotate = function (pts, ang) {
    const c = Math.cos(ang), s = Math.sin(ang);
    return pts.map(p => [p[0] * c - p[1] * s, p[0] * s + p[1] * c]);
  };
  G.circle = function (cx, cy, r, n) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * i) / n;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    return pts;
  };
  // Raio mínimo: troca os cantos convexos (virada à esquerda num polígono CCW) mais fechados que rho
  // (ou que viram mais de maxSegDeg num ponto só)
  // por um arco tangente de raio rho, com no máximo maxSegDeg graus por segmento. Cantos côncavos e
  // trechos já mais abertos que rho ficam como estão. Se não houver espaço, o raio do canto diminui.
  G.filletCorners = function (pts0, rho, maxSegDeg) {
    const n0 = pts0.length;
    if (!(rho > 0) || n0 < 3) return pts0.slice();
    const segA = ((maxSegDeg || 20) * Math.PI) / 180;
    const turnAt = (P, i) => {
      const n = P.length, a = P[(i - 1 + n) % n], b = P[i], c = P[(i + 1) % n];
      const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
      return Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    };
    // 0 = livre, 1 = trecho de curva mais fechado que rho, 2 = canto vivo (vira mais de maxSegDeg num ponto)
    const kindAt = (P, i) => {
      const n = P.length, th = turnAt(P, i);
      if (th < 1e-3) return 0;
      if (th > segA * 1.001) return 2;
      const s = 0.5 * (dist(P[(i - 1 + n) % n], P[i]) + dist(P[i], P[(i + 1) % n]));
      return s / th < rho * 0.999 ? 1 : 0;
    };
    // começa num vértice livre ou num canto vivo (as sequências não dão a volta no índice 0)
    let st = -1;
    for (let i = 0; i < n0; i++) if (kindAt(pts0, i) !== 1) { st = i; break; }
    if (st < 0) return pts0.slice(); // o polígono inteiro é mais fechado que o raio (furo pequeno)
    const P = pts0.slice(st).concat(pts0.slice(0, st)), n = P.length;
    const kind = P.map((_, i) => kindAt(P, i)), tight = kind.map((k) => k > 0);
    // dois pontos apertados seguidos viram um arco só quando os arcos de cada um não caberiam na aresta
    // entre eles (ex.: ponta feita de dois cantos de 60° a 2 mm um do outro)
    const tanH = (i) => Math.tan(Math.min(turnAt(P, i), 2.9) / 2);
    const link = (i) => tight[i] && tight[i + 1] && (kind[i] === 1 && kind[i + 1] === 1 || dist(P[i], P[i + 1]) < rho * (tanH(i) + tanH(i + 1)));
    // arco tangente às retas (a -> b) e (c -> d) que viram phi no total; devolve null se não couber
    // f1 / f2: quanto das arestas a-b e c-d o arco pode usar (metade se a ponta de lá também é arredondada)
    const arc = (a, b, c, d, phi, f1, f2) => {
      const u1x = b[0] - a[0], u1y = b[1] - a[1], l1 = Math.hypot(u1x, u1y);
      const u2x = d[0] - c[0], u2y = d[1] - c[1], l2 = Math.hypot(u2x, u2y);
      if (l1 < 1e-9 || l2 < 1e-9) return null;
      const e1x = u1x / l1, e1y = u1y / l1, e2x = u2x / l2, e2y = u2y / l2;
      const den = e1x * e2y - e1y * e2x;
      if (Math.abs(den) < 1e-9) return null;
      // X = b + e1*s = c + e2*w
      const s = ((c[0] - b[0]) * e2y - (c[1] - b[1]) * e2x) / den;
      const w = ((c[0] - b[0]) * e1y - (c[1] - b[1]) * e1x) / den;
      const X = [b[0] + e1x * s, b[1] + e1y * s];
      const tanH = Math.tan(phi / 2);
      // o arco cobre pelo menos o lado mais curto do trecho trocado (de b ou de c até X)
      let t = Math.max(rho * tanH, Math.min(s, -w));
      const lim = Math.min(s + (f1 || 0.9) * l1, -w + (f2 || 0.9) * l2);
      if (t > lim) { if (lim < Math.min(s, -w) + 1e-6) return null; t = lim; }
      const r = t / tanH;
      const T1 = [X[0] - e1x * t, X[1] - e1y * t];
      const C = [T1[0] - e1y * r, T1[1] + e1x * r];
      const a0 = Math.atan2(T1[1] - C[1], T1[0] - C[0]);
      const k = Math.max(1, Math.ceil(phi / segA)), out = [];
      for (let q = 0; q <= k; q++) { const an = a0 + (phi * q) / k; out.push([C[0] + r * Math.cos(an), C[1] + r * Math.sin(an)]); }
      return out;
    };
    const out = [];
    const doRun = (i, j) => { // vértices i..j apertados
      const f1 = tight[(i - 1 + n) % n] ? 0.45 : 0.9, f2 = tight[(j + 1) % n] ? 0.45 : 0.9;
      let phi = 0;
      for (let q = i; q <= j; q++) phi += turnAt(P, q);
      if (phi < (10 * Math.PI) / 180) { for (let q = i; q <= j; q++) out.push(P[q]); return; }
      if (phi > (150 * Math.PI) / 180 && j > i) { // ponta em U: dois arcos, um em cada metade
        const m = (i + j) >> 1, M = [(P[m][0] + P[m + 1][0]) / 2, (P[m][1] + P[m + 1][1]) / 2];
        const A = arc(P[(i - 1 + n) % n], P[i], P[m], M, (() => { let f = 0; for (let q = i; q <= m; q++) f += turnAt(P, q); return f; })(), f1, 0.9);
        const B = arc(M, P[m + 1], P[j], P[(j + 1) % n], (() => { let f = 0; for (let q = m + 1; q <= j; q++) f += turnAt(P, q); return f; })(), 0.9, f2);
        if (A && B) { out.push(...A, ...B); return; }
      }
      const R = phi < Math.PI * 0.97 ? arc(P[(i - 1 + n) % n], P[i], P[j], P[(j + 1) % n], phi, f1, f2) : null;
      if (R) out.push(...R); else for (let q = i; q <= j; q++) out.push(P[q]);
    };
    for (let i = 0; i < n; ) {
      if (!tight[i]) { out.push(P[i]); i++; continue; }
      let j = i;
      while (j + 1 < n && link(j)) j++;
      // o arco de raio rho precisa de espaço: o trecho cresce para os lados (pontos quase retos ou
      // convexos) enquanto a aresta vizinha for curta demais para ele
      for (let guard = 0; guard < 24; guard++) {
        let phi = 0;
        for (let q = i; q <= j; q++) phi += turnAt(P, q);
        if (phi > 2.6) break; // ponta em U: resolvida em duas metades
        const a = P[(i - 1 + n) % n], b = P[i], c = P[j], d = P[(j + 1) % n];
        const l1 = dist(a, b), l2 = dist(c, d);
        const e1x = (b[0] - a[0]) / l1, e1y = (b[1] - a[1]) / l1, e2x = (d[0] - c[0]) / l2, e2y = (d[1] - c[1]) / l2;
        const den = e1x * e2y - e1y * e2x;
        if (Math.abs(den) < 1e-9) break;
        const s = ((c[0] - b[0]) * e2y - (c[1] - b[1]) * e2x) / den, w = ((c[0] - b[0]) * e1y - (c[1] - b[1]) * e1x) / den;
        const need = rho * Math.tan(phi / 2);
        let grew = false;
        const tb = i - 1 > 0 ? turnAt(P, i - 1) : -1;
        if (need > s + 0.9 * l1 && tb > -0.05 && out.length && out[out.length - 1] === a) { out.pop(); i--; grew = true; }
        const tf = j + 1 < n - 1 ? turnAt(P, j + 1) : -1;
        if (need > -w + 0.9 * l2 && tf > -0.05) { j++; grew = true; }
        if (!grew) break;
      }
      doRun(i, j);
      i = j + 1;
    }
    return G.cleanPoly ? G.cleanPoly(out, 1e-4) : out;
  };
  // Offset por vértice (mesmo número de pontos: as paredes ligam anel a anel).
  // d > 0 empurra para fora de um polígono CCW; d < 0 para dentro.
  G.offset = function (pts, d) {
    const n = pts.length, out = new Array(n);
    for (let i = 0; i < n; i++) {
      const p = pts[(i - 1 + n) % n], c = pts[i], q = pts[(i + 1) % n];
      const n1 = edgeNormal(p, c), n2 = edgeNormal(c, q);
      let bx = n1[0] + n2[0], by = n1[1] + n2[1];
      const bl = Math.hypot(bx, by);
      if (bl < 1e-9) { bx = n2[0]; by = n2[1]; } else { bx /= bl; by /= bl; }
      const cosHalf = Math.max(bx * n1[0] + by * n1[1], 0.5); // limita o miter a 2x
      out[i] = [c[0] + (bx * d) / cosHalf, c[1] + (by * d) / cosHalf];
    }
    // perto de cantos o offset pode inverter arestas (contorno dobrado): junta os pontos dessas arestas
    for (let pass = 0; pass < 50; pass++) {
      let changed = false;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const ox = pts[j][0] - pts[i][0], oy = pts[j][1] - pts[i][1];
        const fx = out[j][0] - out[i][0], fy = out[j][1] - out[i][1];
        const ol2 = ox * ox + oy * oy;
        if (ol2 > 1e-12 && fx * ox + fy * oy < 0.02 * ol2) {
          const ol = Math.sqrt(ol2), e = 0.01;
          const mx = (out[i][0] + out[j][0]) / 2, my = (out[i][1] + out[j][1]) / 2;
          out[i] = [mx - (ox / ol) * e, my - (oy / ol) * e];
          out[j] = [mx + (ox / ol) * e, my + (oy / ol) * e];
          changed = true;
        }
      }
      if (!changed) break;
    }
    return out;
  };
  // Chanfro robusto (esqueleto reto, só eventos de aresta): cada lado anda paralelo a si mesmo;
  // quando um lado encolhe até sumir, os dois vértices dele viram um só. Assim um chanfro grande
  // fecha os cantos em vez de cruzar o contorno.
  // pts: polígono CCW. dist > 0 para fora, < 0 para dentro.
  // Nos cantos em que o chanfro "abre" (canto convexo ao alargar, côncavo ao estreitar) o canto vira
  // arco, como uma fresa cônica faria; sem isso a ponta em quina avançaria muito e cortaria a forma.
  // Retorna { pts: pontos únicos, group: índice em pts para cada ponto expandido, srcOf: ponto original
  // de cada ponto expandido, ok }. ok = false se o contorno some ou se dividiria antes da distância.
  function skeletonOffset(pts0, dist) {
    const n0 = pts0.length, dir = Math.sign(dist) || 1, D = Math.abs(dist);
    const raw = [];
    for (let i = 0; i < n0; i++) {
      const a = pts0[i], b = pts0[(i + 1) % n0];
      raw.push(Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-9 ? edgeNormal(a, b) : null);
    }
    for (let i = 0; i < n0; i++) if (!raw[i]) { // lado de comprimento zero: herda a normal do anterior válido
      for (let k = 1; k < n0; k++) { const q = raw[(i - k + n0) % n0]; if (q) { raw[i] = q; break; } }
      if (!raw[i]) raw[i] = [0, 1];
    }
    const pts = [], nrm = [], srcOf = [];
    const STEP = (20 * Math.PI) / 180;
    for (let i = 0; i < n0; i++) {
      const na = raw[(i - 1 + n0) % n0], nb = raw[i];
      const turn = na[0] * nb[1] - na[1] * nb[0]; // > 0: canto convexo (polígono CCW)
      const ang = Math.acos(Math.max(-1, Math.min(1, na[0] * nb[0] + na[1] * nb[1])));
      if (turn * dir > 0 && ang > STEP * 1.2) {
        const k = Math.ceil(ang / STEP), a0 = Math.atan2(na[1], na[0]);
        const sgn = turn > 0 ? 1 : -1;
        for (let s = 1; s < k; s++) { // lados de comprimento zero com normais intermediárias
          const a = a0 + sgn * (ang * s) / k;
          pts.push(pts0[i]); srcOf.push(i); nrm.push([Math.cos(a), Math.sin(a)]);
        }
      }
      pts.push(pts0[i]); srcOf.push(i); nrm.push(nb);
    }
    // nrm[k] = normal do lado k -> k+1 (as cópias de um canto em arco usam as normais intermediárias)
    const n = pts.length;
    const dirs = nrm.map(q => [-q[1], q[0]]);
    // vértices ativos: entre o lado "prev" e o lado "next"; posição = p0 + (t - t0) * m
    const miter = (ea, eb) => {
      const na = nrm[ea], nb = nrm[eb], k = 1 + na[0] * nb[0] + na[1] * nb[1];
      if (k < 1e-6) return [na[0] * 1e3 * dir, na[1] * 1e3 * dir]; // ponta de 180°: some na hora
      return [((na[0] + nb[0]) / k) * dir, ((na[1] + nb[1]) / k) * dir];
    };
    let V = [];
    for (let i = 0; i < n; i++) V.push({ p0: pts[i], t0: 0, m: miter((i - 1 + n) % n, i), eIn: (i - 1 + n) % n, eOut: i, src: [i] });
    const at = (v, t) => [v.p0[0] + (t - v.t0) * v.m[0], v.p0[1] + (t - v.t0) * v.m[1]];
    let t = 0;
    // tempo em que o lado entre V[k] e V[k+1] some
    const collapse = (k) => {
      const A = V[k], B = V[(k + 1) % V.length], u = dirs[A.eOut];
      const pa = at(A, t), pb = at(B, t);
      const L = (pb[0] - pa[0]) * u[0] + (pb[1] - pa[1]) * u[1];
      const dL = (B.m[0] - A.m[0]) * u[0] + (B.m[1] - A.m[1]) * u[1];
      if (L <= 1e-9) return dL <= 1e-12 ? t : Infinity;
      return dL < -1e-12 ? t - L / dL : Infinity;
    };
    while (V.length >= 3) {
      let best = Infinity, bk = -1;
      for (let k = 0; k < V.length; k++) { const c = collapse(k); if (c < best) { best = c; bk = k; } }
      if (best > D) break;
      t = Math.max(t, best);
      const k2 = (bk + 1) % V.length, A = V[bk], B = V[k2];
      const pa = at(A, t), pb = at(B, t);
      const p0 = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2];
      const merged = { p0, t0: t, m: miter(A.eIn, B.eOut), eIn: A.eIn, eOut: B.eOut, src: A.src.concat(B.src) };
      if (k2 === 0) { V.splice(bk, 1); V[0] = merged; } else V.splice(bk, 2, merged);
    }
    if (V.length < 3) return { ok: false };
    const out = V.map(v => at(v, D)), group = new Array(n);
    V.forEach((v, k) => { for (const i of v.src) group[i] = k; });
    const area = G.signedArea(out);
    if (!(area > 1e-6) || G.selfIntersects(out)) return { ok: false };
    return { ok: true, pts: out, group, srcOf };
  }
  // Procura a maior distância (até dist) que dá um contorno válido; extraOk(pts) pode recusar mais casos
  // (ex.: o topo do relevo não pode engolir as formas de dentro). used < |dist| quando foi preciso limitar.
  G.chamferRing = function (pts, dist, extraOk) {
    const test = (dd) => { const r = skeletonOffset(pts, dd); return r.ok && (!extraOk || extraOk(r.pts)) ? r : null; };
    const full = test(dist);
    if (full) return Object.assign(full, { used: Math.abs(dist) });
    let lo = 0, hi = Math.abs(dist), best = null;
    for (let it = 0; it < 18; it++) {
      const mid = (lo + hi) / 2, r = test(Math.sign(dist) * mid);
      if (r) { lo = mid; best = r; } else hi = mid;
    }
    // folga para o topo não ficar com fiapos encostando
    const safe = lo * 0.95, r = safe > 0.05 ? test(Math.sign(dist) * safe) : null;
    if (r) return Object.assign(r, { used: safe });
    if (best) return Object.assign(best, { used: lo });
    return { ok: true, pts: pts.slice(), group: pts.map((_, i) => i), srcOf: pts.map((_, i) => i), used: 0 };
  };
  // ---------------------------------------------------------------- booleanas de polígonos
  // A e B: listas de contornos CCW (cada um simples). op: "union" (A ∪ B), "diff" (A − B), "inter" (A ∩ B).
  // Para "diff" e "inter", A não pode ter contornos sobrepostos entre si (una antes).
  // Corta todas as arestas nos cruzamentos, decide pelo ponto médio de cada pedaço se ele fica na
  // borda do resultado e reencadeia os pedaços. Retorna contornos: externos CCW, buracos CW.
  G.boolean = function (op, A, B) {
    const loops = A.map(p => ({ pts: p, set: 0 })).concat((B || []).map(p => ({ pts: p, set: 1 })));
    const edges = [];
    loops.forEach((L, li) => {
      const n = L.pts.length;
      L.bb = bboxOf(L.pts);
      for (let i = 0; i < n; i++) edges.push({ li, a: L.pts[i], b: L.pts[(i + 1) % n], cuts: [] });
    });
    for (const e of edges) e.bb = [Math.min(e.a[0], e.b[0]), Math.min(e.a[1], e.b[1]), Math.max(e.a[0], e.b[0]), Math.max(e.a[1], e.b[1])];
    const E = 1e-9;
    // cruzamentos (o mesmo ponto vai para as duas arestas, para o encadeamento casar exato)
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      for (let j = i + 1; j < edges.length; j++) {
        const f = edges[j];
        if (f.li === e.li) continue;
        if (e.bb[0] > f.bb[2] + 1e-7 || f.bb[0] > e.bb[2] + 1e-7 || e.bb[1] > f.bb[3] + 1e-7 || f.bb[1] > e.bb[3] + 1e-7) continue;
        const rx = e.b[0] - e.a[0], ry = e.b[1] - e.a[1], sx = f.b[0] - f.a[0], sy = f.b[1] - f.a[1];
        const den = rx * sy - ry * sx, qx = f.a[0] - e.a[0], qy = f.a[1] - e.a[1];
        const lr = Math.hypot(rx, ry), ls = Math.hypot(sx, sy);
        if (Math.abs(den) <= 1e-12 * lr * ls) {
          // paralelas: se forem colineares, corta cada uma nas pontas da outra
          if (Math.abs(qx * ry - qy * rx) > 1e-7 * lr) continue;
          for (const [g, h] of [[e, f], [f, e]]) {
            const gx = g.b[0] - g.a[0], gy = g.b[1] - g.a[1], gl2 = gx * gx + gy * gy;
            for (const P of [h.a, h.b]) {
              const t = ((P[0] - g.a[0]) * gx + (P[1] - g.a[1]) * gy) / gl2;
              if (t > E && t < 1 - E) g.cuts.push({ t, p: P });
            }
          }
          continue;
        }
        const t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den;
        if (t < -E || t > 1 + E || u < -E || u > 1 + E) continue;
        const P = t <= E ? e.a : t >= 1 - E ? e.b : u <= E ? f.a : u >= 1 - E ? f.b : [e.a[0] + t * rx, e.a[1] + t * ry];
        if (t > E && t < 1 - E) e.cuts.push({ t, p: P });
        if (u > E && u < 1 - E) f.cuts.push({ t: u, p: P });
      }
    }
    // pedaços
    const pieces = [];
    for (const e of edges) {
      e.cuts.sort((x, y) => x.t - y.t);
      let prev = e.a;
      for (const c of e.cuts.concat([{ t: 1, p: e.b }])) {
        if (Math.hypot(c.p[0] - prev[0], c.p[1] - prev[1]) > 1e-9) pieces.push({ li: e.li, a: prev, b: c.p });
        prev = c.p;
      }
    }
    // classificação pelo ponto médio
    const onEdgeOf = (L, m, dx, dy) => { // 0 = não está na borda; 1 = mesma direção; -1 = direção oposta
      const P = L.pts, n = P.length;
      for (let i = 0; i < n; i++) {
        const a = P[i], b = P[(i + 1) % n], ex = b[0] - a[0], ey = b[1] - a[1], l2 = ex * ex + ey * ey;
        if (l2 < 1e-18) continue;
        const t = ((m[0] - a[0]) * ex + (m[1] - a[1]) * ey) / l2;
        if (t < -1e-9 || t > 1 + 1e-9) continue;
        const px = a[0] + t * ex - m[0], py = a[1] + t * ey - m[1];
        if (px * px + py * py < 1e-10) return ex * dx + ey * dy > 0 ? 1 : -1;
      }
      return 0;
    };
    const keep = [];
    for (const pc of pieces) {
      const m = [(pc.a[0] + pc.b[0]) / 2, (pc.a[1] + pc.b[1]) / 2], dx = pc.b[0] - pc.a[0], dy = pc.b[1] - pc.a[1];
      const mySet = loops[pc.li].set;
      let inSame = false, inOther = false, drop = false, flipIt = false;
      loops.forEach((L, lj) => {
        if (lj === pc.li || drop) return;
        if (m[0] < L.bb[0] - 1e-6 || m[0] > L.bb[2] + 1e-6 || m[1] < L.bb[1] - 1e-6 || m[1] > L.bb[3] + 1e-6) return;
        const on = onEdgeOf(L, m, dx, dy);
        if (on) {
          // bordas coincidentes: mesma direção fica só uma (a de menor índice); opostas se anulam
          if (op === "union") { if (on < 0 || lj < pc.li) drop = true; }
          else if (op === "inter") { if (on < 0 || (L.set === mySet ? lj < pc.li : mySet === 1)) drop = true; }
          else { // diff
            if (mySet === 0 && L.set === 1 && on > 0) drop = true;
            if (mySet === 1) drop = true;
          }
          return;
        }
        if (G.pointInPoly(m, L.pts)) { if (L.set === mySet) inSame = true; else inOther = true; }
      });
      if (drop) continue;
      let k;
      if (op === "union") k = !inSame && !inOther;
      else if (op === "inter") k = !inSame && inOther;
      else if (mySet === 0) k = !inSame && !inOther;
      else { k = inOther && !inSame; flipIt = true; }
      if (k) keep.push(flipIt ? { a: pc.b, b: pc.a } : pc);
    }
    // encadeia
    const key = (p) => Math.round(p[0] * 1e6) + "," + Math.round(p[1] * 1e6);
    const from = new Map();
    keep.forEach((pc, i) => { const k = key(pc.a); (from.get(k) || from.set(k, []).get(k)).push(i); });
    const used = new Uint8Array(keep.length), out = [];
    for (let s = 0; s < keep.length; s++) {
      if (used[s]) continue;
      const loop = [];
      let i = s;
      const startKey = key(keep[s].a);
      while (i !== undefined && !used[i]) {
        used[i] = 1;
        loop.push(keep[i].a);
        const k = key(keep[i].b);
        if (k === startKey) { i = undefined; break; }
        const cand = (from.get(k) || []).filter(c => !used[c]);
        if (!cand.length) { i = undefined; break; }
        if (cand.length > 1) { // vértice com mais de uma saída: pega a curva mais à direita (contorno simples)
          const din = Math.atan2(keep[i].b[1] - keep[i].a[1], keep[i].b[0] - keep[i].a[0]);
          let best = cand[0], bestA = Infinity;
          for (const c of cand) {
            let d = Math.atan2(keep[c].b[1] - keep[c].a[1], keep[c].b[0] - keep[c].a[0]) - din;
            while (d <= -Math.PI) d += 2 * Math.PI; while (d > Math.PI) d -= 2 * Math.PI;
            if (d < bestA) { bestA = d; best = c; }
          }
          i = best;
        } else i = cand[0];
      }
      const cl = G.cleanPoly(loop, 1e-6);
      if (cl.length >= 3 && Math.abs(G.signedArea(cl)) > 1e-3) out.push(cl);
    }
    return out;
  };
  // separa contornos de G.boolean em regiões { outer (CCW), holes (CCW também, invertidos) }
  G.regions = function (loops) {
    const outers = loops.filter(l => G.signedArea(l) > 0).map(l => ({ outer: l, holes: [], area: G.signedArea(l) }));
    const islands = [];
    for (const l of loops) {
      if (G.signedArea(l) > 0) continue;
      const host = outers.filter(o => G.pointInPoly(l[0], o.outer)).sort((x, y) => x.area - y.area)[0];
      if (host) host.holes.push(l.slice().reverse()); else islands.push(l);
    }
    return outers;
  };
  function bboxOf(P) {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const q of P) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); }
    return [a, b, c, d];
  }
  function edgeNormal(a, b) { // normal externa de um polígono CCW
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [dy / l, -dx / l];
  }
  // Com tolerância: trechos quase alinhados e distantes (mesmo lado reto) não contam como cruzamento.
  G.segmentsIntersect = function (a, b, c, d) {
    const cr = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const L = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(d[0] - c[0], d[1] - c[1]), 1e-9);
    const eps = 1e-9 * L * L;
    const d1 = cr(c, d, a), d2 = cr(c, d, b), d3 = cr(a, b, c), d4 = cr(a, b, d);
    const opp = (x, y) => (x > eps && y < -eps) || (x < -eps && y > eps);
    if (opp(d1, d2) && opp(d3, d4)) return true;
    // ponta encostando na outra reta: só conta se estiver dentro do outro segmento
    const on = (p, q, r) => Math.min(p[0], q[0]) - 1e-9 <= r[0] && r[0] <= Math.max(p[0], q[0]) + 1e-9 &&
      Math.min(p[1], q[1]) - 1e-9 <= r[1] && r[1] <= Math.max(p[1], q[1]) + 1e-9;
    const z = (x) => Math.abs(x) <= eps;
    if (z(d1) && on(c, d, a) && (opp(d3, d4) || z(d3) || z(d4))) return true;
    if (z(d2) && on(c, d, b) && (opp(d3, d4) || z(d3) || z(d4))) return true;
    if (z(d3) && on(a, b, c) && (opp(d1, d2) || z(d1) || z(d2))) return true;
    if (z(d4) && on(a, b, d) && (opp(d1, d2) || z(d1) || z(d2))) return true;
    return false;
  };
  // Mesmo resultado da força bruta, mas só testa arestas de B que caem nas células da grade
  // que a caixa da aresta de A toca (contornos de centenas de pontos ficavam lentos: n × m testes).
  G.polysCross = function (A, B) {
    const na = A.length, nb = B.length;
    if (!na || !nb) return false;
    if (na * nb < 400) {
      for (let i = 0; i < na; i++) { const a = A[i], b = A[(i + 1) % na]; for (let j = 0; j < nb; j++) if (G.segmentsIntersect(a, b, B[j], B[(j + 1) % nb])) return true; }
      return false;
    }
    const E = 1e-7;
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    for (const q of B) { if (q[0] < bx0) bx0 = q[0]; if (q[0] > bx1) bx1 = q[0]; if (q[1] < by0) by0 = q[1]; if (q[1] > by1) by1 = q[1]; }
    bx0 -= E; by0 -= E; bx1 += E; by1 += E;
    const side = Math.max(1, Math.ceil(Math.sqrt(nb))), cw = Math.max((bx1 - bx0) / side, 1e-6), chh = Math.max((by1 - by0) / side, 1e-6);
    const cell = new Array(side * side);
    const cx = (x) => Math.min(side - 1, Math.max(0, Math.floor((x - bx0) / cw))), cy = (y) => Math.min(side - 1, Math.max(0, Math.floor((y - by0) / chh)));
    for (let j = 0; j < nb; j++) {
      const c = B[j], d = B[(j + 1) % nb];
      const i0 = cx(Math.min(c[0], d[0]) - E), i1 = cx(Math.max(c[0], d[0]) + E), j0 = cy(Math.min(c[1], d[1]) - E), j1 = cy(Math.max(c[1], d[1]) + E);
      for (let x = i0; x <= i1; x++) for (let y = j0; y <= j1; y++) { const k = x * side + y; (cell[k] || (cell[k] = [])).push(j); }
    }
    const mark = new Int32Array(nb).fill(-1);
    for (let i = 0; i < na; i++) {
      const a = A[i], b = A[(i + 1) % na];
      const x0 = Math.min(a[0], b[0]) - E, x1 = Math.max(a[0], b[0]) + E, y0 = Math.min(a[1], b[1]) - E, y1 = Math.max(a[1], b[1]) + E;
      if (x1 < bx0 || x0 > bx1 || y1 < by0 || y0 > by1) continue;
      for (let x = cx(x0), xe = cx(x1); x <= xe; x++) for (let y = cy(y0), ye = cy(y1); y <= ye; y++) {
        const L = cell[x * side + y];
        if (L) for (const j of L) { if (mark[j] === i) continue; mark[j] = i; if (G.segmentsIntersect(a, b, B[j], B[(j + 1) % nb])) return true; }
      }
    }
    return false;
  };
  G.selfIntersects = function (A) {
    const n = A.length;
    if (n > 40) {
      // grade, como em polysCross; pula as arestas vizinhas (e a primeira com a última)
      const E = 1e-7;
      let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
      for (const q of A) { if (q[0] < bx0) bx0 = q[0]; if (q[0] > bx1) bx1 = q[0]; if (q[1] < by0) by0 = q[1]; if (q[1] > by1) by1 = q[1]; }
      const side = Math.max(1, Math.ceil(Math.sqrt(n))), cw = Math.max((bx1 - bx0 + 2 * E) / side, 1e-6), chh = Math.max((by1 - by0 + 2 * E) / side, 1e-6);
      const cx = (x) => Math.min(side - 1, Math.max(0, Math.floor((x - bx0 + E) / cw))), cy = (y) => Math.min(side - 1, Math.max(0, Math.floor((y - by0 + E) / chh)));
      const cell = new Array(side * side), box = [];
      for (let j = 0; j < n; j++) {
        const c = A[j], d = A[(j + 1) % n];
        const b = [cx(Math.min(c[0], d[0]) - E), cx(Math.max(c[0], d[0]) + E), cy(Math.min(c[1], d[1]) - E), cy(Math.max(c[1], d[1]) + E)];
        box.push(b);
        for (let x = b[0]; x <= b[1]; x++) for (let y = b[2]; y <= b[3]; y++) { const k = x * side + y; (cell[k] || (cell[k] = [])).push(j); }
      }
      const mark = new Int32Array(n).fill(-1);
      for (let i = 0; i < n; i++) {
        const b = box[i];
        for (let x = b[0]; x <= b[1]; x++) for (let y = b[2]; y <= b[3]; y++) {
          const L = cell[x * side + y];
          if (L) for (const j of L) {
            if (j < i + 2 || mark[j] === i) continue;
            mark[j] = i;
            if (i === 0 && j === n - 1) continue;
            if (G.segmentsIntersect(A[i], A[(i + 1) % n], A[j], A[(j + 1) % n])) return true;
          }
        }
      }
      return false;
    }
    for (let i = 0; i < n; i++) {
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        if (G.segmentsIntersect(A[i], A[(i + 1) % n], A[j], A[(j + 1) % n])) return true;
      }
    }
    return false;
  };

  // ---------------------------------------------------------------- triangulação (algoritmo earcut, reescrito)
  // data = [x0, y0, x1, y1, ...], holeIndices = índice (em pontos) onde começa cada furo.
  G.earcut = function (data, holeIndices) {
    const hasHoles = holeIndices && holeIndices.length;
    const outerLen = hasHoles ? holeIndices[0] * 2 : data.length;
    let outer = linkedList(data, 0, outerLen, true);
    const tris = [];
    if (!outer || outer.next === outer.prev) return tris;
    if (hasHoles) outer = eliminateHoles(data, holeIndices, outer);
    earcutLinked(outer, tris, 0);
    return tris;
  };

  function Node(i, x, y) { this.i = i; this.x = x; this.y = y; this.prev = null; this.next = null; this.steiner = false; }
  function linkedList(data, start, end, clockwise) {
    let last;
    if (clockwise === (signedAreaFlat(data, start, end) > 0)) {
      for (let i = start; i < end; i += 2) last = insertNode(i / 2, data[i], data[i + 1], last);
    } else {
      for (let i = end - 2; i >= start; i -= 2) last = insertNode(i / 2, data[i], data[i + 1], last);
    }
    if (last && equals(last, last.next)) { removeNode(last); last = last.next; }
    return last;
  }
  function signedAreaFlat(data, start, end) {
    let sum = 0;
    for (let i = start, j = end - 2; i < end; i += 2) { sum += (data[j] - data[i]) * (data[i + 1] + data[j + 1]); j = i; }
    return sum;
  }
  function filterPoints(start, end) {
    if (!start) return start;
    if (!end) end = start;
    let p = start, again;
    do {
      again = false;
      if (!p.steiner && (equals(p, p.next) || area(p.prev, p, p.next) === 0)) {
        removeNode(p);
        p = end = p.prev;
        if (p === p.next) break;
        again = true;
      } else p = p.next;
    } while (again || p !== end);
    return end;
  }
  function earcutLinked(ear, tris, pass) {
    if (!ear) return;
    let stop = ear;
    while (ear.prev !== ear.next) {
      const prev = ear.prev, next = ear.next;
      if (isEar(ear)) {
        tris.push(prev.i, ear.i, next.i);
        removeNode(ear);
        ear = next.next;
        stop = next.next;
        continue;
      }
      ear = next;
      if (ear === stop) {
        if (!pass) earcutLinked(filterPoints(ear), tris, 1);
        else if (pass === 1) { ear = cureLocalIntersections(filterPoints(ear), tris); earcutLinked(ear, tris, 2); }
        else if (pass === 2) splitEarcut(ear, tris);
        break;
      }
    }
  }
  function isEar(ear) {
    const a = ear.prev, b = ear, c = ear.next;
    if (area(a, b, c) >= 0) return false;
    const x0 = Math.min(a.x, b.x, c.x), y0 = Math.min(a.y, b.y, c.y), x1 = Math.max(a.x, b.x, c.x), y1 = Math.max(a.y, b.y, c.y);
    let p = c.next;
    while (p !== a) {
      if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 &&
        pointInTriangle(a.x, a.y, b.x, b.y, c.x, c.y, p.x, p.y) && area(p.prev, p, p.next) >= 0) return false;
      p = p.next;
    }
    return true;
  }
  function cureLocalIntersections(start, tris) {
    let p = start;
    do {
      const a = p.prev, b = p.next.next;
      if (!equals(a, b) && intersects(a, p, p.next, b) && locallyInside(a, b) && locallyInside(b, a)) {
        tris.push(a.i, p.i, b.i);
        removeNode(p);
        removeNode(p.next);
        p = start = b;
      }
      p = p.next;
    } while (p !== start);
    return filterPoints(p);
  }
  function splitEarcut(start, tris) {
    let a = start;
    do {
      let b = a.next.next;
      while (b !== a.prev) {
        if (a.i !== b.i && isValidDiagonal(a, b)) {
          let c = splitPolygon(a, b);
          a = filterPoints(a, a.next);
          c = filterPoints(c, c.next);
          earcutLinked(a, tris, 0);
          earcutLinked(c, tris, 0);
          return;
        }
        b = b.next;
      }
      a = a.next;
    } while (a !== start);
  }
  function eliminateHoles(data, holeIndices, outer) {
    const queue = [];
    for (let i = 0; i < holeIndices.length; i++) {
      const start = holeIndices[i] * 2;
      const end = i < holeIndices.length - 1 ? holeIndices[i + 1] * 2 : data.length;
      const list = linkedList(data, start, end, false);
      if (!list) continue;
      if (list === list.next) list.steiner = true;
      queue.push(getLeftmost(list));
    }
    queue.sort((a, b) => a.x - b.x);
    for (const q of queue) outer = eliminateHole(q, outer);
    return outer;
  }
  function eliminateHole(hole, outer) {
    const bridge = findHoleBridge(hole, outer);
    if (!bridge) return outer;
    const bridgeReverse = splitPolygon(bridge, hole);
    filterPoints(bridgeReverse, bridgeReverse.next);
    return filterPoints(bridge, bridge.next);
  }
  function findHoleBridge(hole, outer) {
    let p = outer, qx = -Infinity, m;
    const hx = hole.x, hy = hole.y;
    do {
      if (hy <= p.y && hy >= p.next.y && p.next.y !== p.y) {
        const x = p.x + ((hy - p.y) * (p.next.x - p.x)) / (p.next.y - p.y);
        if (x <= hx && x > qx) {
          qx = x;
          m = p.x < p.next.x ? p : p.next;
          if (x === hx) return m;
        }
      }
      p = p.next;
    } while (p !== outer);
    if (!m) return null;
    const stop = m, mx = m.x, my = m.y;
    let tanMin = Infinity;
    p = m;
    do {
      if (hx >= p.x && p.x >= mx && hx !== p.x &&
        pointInTriangle(hy < my ? hx : qx, hy, mx, my, hy < my ? qx : hx, hy, p.x, p.y)) {
        const tan = Math.abs(hy - p.y) / (hx - p.x);
        if (locallyInside(p, hole) && (tan < tanMin || (tan === tanMin && (p.x > m.x || (p.x === m.x && sectorContainsSector(m, p)))))) {
          m = p;
          tanMin = tan;
        }
      }
      p = p.next;
    } while (p !== stop);
    return m;
  }
  function sectorContainsSector(m, p) { return area(m.prev, m, p.prev) < 0 && area(p.next, m, m.next) < 0; }
  function getLeftmost(start) {
    let p = start, left = start;
    do { if (p.x < left.x || (p.x === left.x && p.y < left.y)) left = p; p = p.next; } while (p !== start);
    return left;
  }
  function pointInTriangle(ax, ay, bx, by, cx, cy, px, py) {
    return (cx - px) * (ay - py) >= (ax - px) * (cy - py) &&
      (ax - px) * (by - py) >= (bx - px) * (ay - py) &&
      (bx - px) * (cy - py) >= (cx - px) * (by - py);
  }
  function isValidDiagonal(a, b) {
    return a.next.i !== b.i && a.prev.i !== b.i && !intersectsPolygon(a, b) &&
      ((locallyInside(a, b) && locallyInside(b, a) && middleInside(a, b) && (area(a.prev, a, b.prev) || area(a, b.prev, b))) ||
        (equals(a, b) && area(a.prev, a, a.next) > 0 && area(b.prev, b, b.next) > 0));
  }
  function area(p, q, r) { return (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y); }
  function equals(a, b) { return a.x === b.x && a.y === b.y; }
  function intersects(p1, q1, p2, q2) {
    const o1 = sign(area(p1, q1, p2)), o2 = sign(area(p1, q1, q2)), o3 = sign(area(p2, q2, p1)), o4 = sign(area(p2, q2, q1));
    if (o1 !== o2 && o3 !== o4) return true;
    if (o1 === 0 && onSegment(p1, p2, q1)) return true;
    if (o2 === 0 && onSegment(p1, q2, q1)) return true;
    if (o3 === 0 && onSegment(p2, p1, q2)) return true;
    if (o4 === 0 && onSegment(p2, q1, q2)) return true;
    return false;
  }
  function onSegment(p, q, r) {
    return q.x <= Math.max(p.x, r.x) && q.x >= Math.min(p.x, r.x) && q.y <= Math.max(p.y, r.y) && q.y >= Math.min(p.y, r.y);
  }
  function sign(n) { return n > 0 ? 1 : n < 0 ? -1 : 0; }
  function intersectsPolygon(a, b) {
    let p = a;
    do {
      if (p.i !== a.i && p.next.i !== a.i && p.i !== b.i && p.next.i !== b.i && intersects(p, p.next, a, b)) return true;
      p = p.next;
    } while (p !== a);
    return false;
  }
  function locallyInside(a, b) {
    return area(a.prev, a, a.next) < 0
      ? area(a, b, a.next) >= 0 && area(a, a.prev, b) >= 0
      : area(a, b, a.prev) < 0 || area(a, a.next, b) < 0;
  }
  function middleInside(a, b) {
    let p = a, inside = false;
    const px = (a.x + b.x) / 2, py = (a.y + b.y) / 2;
    do {
      if ((p.y > py) !== (p.next.y > py) && p.next.y !== p.y && px < ((p.next.x - p.x) * (py - p.y)) / (p.next.y - p.y) + p.x) inside = !inside;
      p = p.next;
    } while (p !== a);
    return inside;
  }
  function splitPolygon(a, b) {
    const a2 = new Node(a.i, a.x, a.y), b2 = new Node(b.i, b.x, b.y), an = a.next, bp = b.prev;
    a.next = b; b.prev = a;
    a2.next = an; an.prev = a2;
    b2.next = a2; a2.prev = b2;
    bp.next = b2; b2.prev = bp;
    return b2;
  }
  function insertNode(i, x, y, last) {
    const p = new Node(i, x, y);
    if (!last) { p.prev = p; p.next = p; } else { p.next = last.next; p.prev = last; last.next.prev = p; last.next = p; }
    return p;
  }
  function removeNode(p) { p.next.prev = p.prev; p.prev.next = p.next; }

  // ---------------------------------------------------------------- troca de diagonais (Delaunay restrito)
  // Troca a diagonal de cada par de triângulos se o 4º ponto cai no círculo do outro: some com os
  // triângulos finos e compridos que causam faixas no sombreamento. Arestas de contorno nunca mudam.
  G.delaunayFlip = function (pts, tris, boundary) {
    const key = (a, b) => (a < b ? a + "," + b : b + "," + a);
    const T = tris;
    const edges = new Map();
    const addTri = (t) => {
      for (let k = 0; k < 3; k++) {
        const kk = key(T[3 * t + k], T[3 * t + ((k + 1) % 3)]);
        let l = edges.get(kk);
        if (!l) edges.set(kk, (l = []));
        l.push(t);
      }
    };
    const delTri = (t) => {
      for (let k = 0; k < 3; k++) {
        const kk = key(T[3 * t + k], T[3 * t + ((k + 1) % 3)]);
        const l = edges.get(kk);
        if (l) { const i = l.indexOf(t); if (i >= 0) l.splice(i, 1); }
      }
    };
    const nt = T.length / 3;
    for (let t = 0; t < nt; t++) addTri(t);
    const orient = (a, b, c) => (pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[b][1] - pts[a][1]) * (pts[c][0] - pts[a][0]);
    const inCircle = (a, b, c, d) => {
      const ax = pts[a][0] - pts[d][0], ay = pts[a][1] - pts[d][1];
      const bx = pts[b][0] - pts[d][0], by = pts[b][1] - pts[d][1];
      const cx = pts[c][0] - pts[d][0], cy = pts[c][1] - pts[d][1];
      return (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay);
    };
    const stack = [...edges.keys()].filter(k => !boundary.has(k));
    let guard = stack.length * 30 + 1000;
    while (stack.length && guard-- > 0) {
      const kk = stack.pop();
      if (boundary.has(kk)) continue;
      const l = edges.get(kk);
      if (!l || l.length !== 2) continue;
      const [t1, t2] = l;
      // t1 = (a, b, c) com a aresta a->b; t2 percorre b->a com vértice oposto d
      let a, b, c, d = -1;
      for (let k = 0; k < 3; k++) {
        const x = T[3 * t1 + k], y = T[3 * t1 + ((k + 1) % 3)];
        if (key(x, y) === kk) { a = x; b = y; c = T[3 * t1 + ((k + 2) % 3)]; }
      }
      for (let k = 0; k < 3; k++) { const x = T[3 * t2 + k]; if (x !== a && x !== b) d = x; }
      const o = orient(a, b, c);
      if (o === 0 || d < 0) continue;
      if (inCircle(a, b, c, d) * Math.sign(o) <= 1e-9) continue;
      const o1 = orient(a, d, c), o2 = orient(d, b, c);
      if (Math.sign(o1) !== Math.sign(o) || Math.sign(o2) !== Math.sign(o) || Math.abs(o1) < 1e-12 || Math.abs(o2) < 1e-12) continue;
      delTri(t1); delTri(t2);
      T[3 * t1] = a; T[3 * t1 + 1] = d; T[3 * t1 + 2] = c;
      T[3 * t2] = d; T[3 * t2 + 1] = b; T[3 * t2 + 2] = c;
      addTri(t1); addTri(t2);
      stack.push(key(a, d), key(d, b), key(b, c), key(c, a));
    }
    return T;
  };

  // ---------------------------------------------------------------- refino da triangulação
  // Divide arestas internas longas (as de contorno nunca, para não criar T com as paredes).
  // pts: array [x,y] (cresce), tris: índices; boundary: Set "a,b" das arestas de contorno.
  // Refinamento graduado ("espalhar os leques"): o tamanho desejado num ponto q é
  // min(espaçamento do contorno no vértice i + g · distância(q, i)), até maxLen. Todo triângulo cujo círculo
  // é maior que esse tamanho no centro ganha um ponto no circuncentro (Chew/Ruppert); depois as arestas
  // são viradas para Delaunay. Um ponto onde muitos triângulos finos chegavam passa a ligar em poucos
  // pontos novos, que se abrem para longe do trecho denso. Contorno (boundary) nunca é dividido.
  G.gradedRefine = function (pts, tris, boundary, nContour, maxLen, g, maxRounds) {
    g = g || 0.45;
    const key = (a, b) => (a < b ? a + "," + b : b + "," + a);
    // espaçamento do contorno em cada vértice (média das duas arestas de contorno que encostam)
    const hsum = new Float64Array(nContour), hcnt = new Float64Array(nContour);
    for (const k of boundary) {
      const [a, b] = k.split(",").map(Number);
      if (a >= nContour || b >= nContour) continue;
      const d = dist(pts[a], pts[b]);
      hsum[a] += d; hcnt[a]++; hsum[b] += d; hcnt[b]++;
    }
    const src = [];
    for (let i = 0; i < nContour; i++) if (hcnt[i]) { const h = hsum[i] / hcnt[i]; if (h < maxLen) src.push([pts[i][0], pts[i][1], h]); }
    if (!src.length) return tris;
    // grade das fontes: o tamanho só depende das fontes perto (as longe já dão valor maior)
    const cs = Math.max(2, maxLen / 2), grid = new Map(), gk = (ix, iy) => ix * 1048576 + iy;
    let hmin = Infinity;
    for (const s of src) { const k = gk(Math.floor(s[0] / cs), Math.floor(s[1] / cs)); let L = grid.get(k); if (!L) grid.set(k, (L = [])); L.push(s); if (s[2] < hmin) hmin = s[2]; }
    const reach = Math.ceil(maxLen / g / cs);
    // anéis de células em volta de q, do mais perto ao mais longe; para quando nenhuma fonte mais longe
    // pode dar valor menor (mesmo resultado da busca completa)
    const size = (q) => {
      let best = maxLen;
      const ix = Math.floor(q[0] / cs), iy = Math.floor(q[1] / cs);
      for (let r = 0; r <= reach; r++) {
        if (r >= 2 && hmin + g * (r - 1) * cs >= best) break;
        for (let dx = -r; dx <= r; dx++) {
          const edge = dx === -r || dx === r;
          for (let dy = -r; dy <= r; dy += edge ? 1 : 2 * r) {
            const L = grid.get(gk(ix + dx, iy + dy));
            if (L) for (const s of L) { const v = s[2] + g * Math.hypot(q[0] - s[0], q[1] - s[1]); if (v < best) best = v; }
          }
        }
      }
      return best;
    };
    for (let round = 0; round < (maxRounds || 8); round++) {
      const nt = tris.length / 3;
      // grade dos triângulos (para achar onde cai cada circuncentro) e dos vértices (distância mínima)
      const tg = new Map(), vg = new Map(), tcs = cs;
      const add = (M, x0, y0, x1, y1, v) => { for (let i = Math.floor(x0 / tcs); i <= Math.floor(x1 / tcs); i++) for (let j = Math.floor(y0 / tcs); j <= Math.floor(y1 / tcs); j++) { const k = i + "," + j; let L = M.get(k); if (!L) M.set(k, (L = [])); L.push(v); } };
      for (let t = 0; t < nt; t++) {
        const a = pts[tris[3 * t]], b = pts[tris[3 * t + 1]], c = pts[tris[3 * t + 2]];
        add(tg, Math.min(a[0], b[0], c[0]), Math.min(a[1], b[1], c[1]), Math.max(a[0], b[0], c[0]), Math.max(a[1], b[1], c[1]), t);
      }
      for (let i = 0; i < pts.length; i++) add(vg, pts[i][0], pts[i][1], pts[i][0], pts[i][1], i);
      const inside = (t, q) => {
        const a = pts[tris[3 * t]], b = pts[tris[3 * t + 1]], c = pts[tris[3 * t + 2]];
        const d1 = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
        const d2 = (c[0] - b[0]) * (q[1] - b[1]) - (c[1] - b[1]) * (q[0] - b[0]);
        const d3 = (a[0] - c[0]) * (q[1] - c[1]) - (a[1] - c[1]) * (q[0] - c[0]);
        return (d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0);
      };
      const near = (q, r) => {
        for (let i = Math.floor((q[0] - r) / tcs); i <= Math.floor((q[0] + r) / tcs); i++) for (let j = Math.floor((q[1] - r) / tcs); j <= Math.floor((q[1] + r) / tcs); j++) {
          for (const v of vg.get(i + "," + j) || []) if (dist(pts[v], q) < r) return true;
        }
        return false;
      };
      const segDist = (q, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy; let t = l2 ? ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(q[0] - a[0] - dx * t, q[1] - a[1] - dy * t); };
      const split = new Map(); // triângulo -> ponto novo
      for (let t = 0; t < nt; t++) {
        const A = pts[tris[3 * t]], B = pts[tris[3 * t + 1]], C = pts[tris[3 * t + 2]];
        const d = 2 * (A[0] * (B[1] - C[1]) + B[0] * (C[1] - A[1]) + C[0] * (A[1] - B[1]));
        if (Math.abs(d) < 1e-12) continue;
        const a2 = A[0] * A[0] + A[1] * A[1], b2 = B[0] * B[0] + B[1] * B[1], c2 = C[0] * C[0] + C[1] * C[1];
        const cc = [(a2 * (B[1] - C[1]) + b2 * (C[1] - A[1]) + c2 * (A[1] - B[1])) / d, (a2 * (C[0] - B[0]) + b2 * (A[0] - C[0]) + c2 * (B[0] - A[0])) / d];
        const R = dist(cc, A), sz = size(cc);
        if (R <= sz) continue;
        // triângulo que contém o circuncentro (fora do domínio: não insere)
        let host = -1;
        for (const u of tg.get(Math.floor(cc[0] / tcs) + "," + Math.floor(cc[1] / tcs)) || []) if (!split.has(u) && inside(u, cc)) { host = u; break; }
        if (host < 0) continue;
        if (near(cc, 0.5 * sz)) continue;
        // não encostar no contorno (as bordas são compartilhadas com outras áreas e não se dividem)
        let enc = false;
        for (let e = 0; e < 3 && !enc; e++) {
          const u = tris[3 * host + e], v = tris[3 * host + (e + 1) % 3];
          if (boundary.has(key(u, v)) && segDist(cc, pts[u], pts[v]) < 0.4 * sz) enc = true;
        }
        if (enc) continue;
        split.set(host, pts.length);
        pts.push(cc);
        add(vg, cc[0], cc[1], cc[0], cc[1], pts.length - 1);
      }
      if (!split.size) break;
      const out = [];
      for (let t = 0; t < nt; t++) {
        const a = tris[3 * t], b = tris[3 * t + 1], c = tris[3 * t + 2], p = split.get(t);
        if (p === undefined) out.push(a, b, c);
        else out.push(a, b, p, b, c, p, c, a, p);
      }
      tris = G.delaunayFlip(pts, out, boundary);
    }
    return tris;
  };

  G.refine = function (pts, tris, boundary, maxLen, maxLevels) {
    const key = (a, b) => (a < b ? a + "," + b : b + "," + a);
    for (let level = 0; level < maxLevels; level++) {
      const mids = new Map();
      let changed = false;
      const mid = (a, b) => {
        const k = key(a, b);
        if (boundary.has(k)) return -1;
        const pa = pts[a], pb = pts[b];
        if (dist(pa, pb) <= maxLen) return -1;
        let m = mids.get(k);
        if (m === undefined) {
          m = pts.length;
          pts.push([(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2]);
          mids.set(k, m);
        }
        return m;
      };
      const out = [];
      for (let t = 0; t < tris.length; t += 3) {
        const a = tris[t], b = tris[t + 1], c = tris[t + 2];
        const mab = mid(a, b), mbc = mid(b, c), mca = mid(c, a);
        const cnt = (mab >= 0) + (mbc >= 0) + (mca >= 0);
        if (cnt === 0) { out.push(a, b, c); continue; }
        changed = true;
        if (cnt === 3) {
          out.push(a, mab, mca, mab, b, mbc, mca, mbc, c, mab, mbc, mca);
        } else if (cnt === 1) {
          if (mab >= 0) out.push(a, mab, c, mab, b, c);
          else if (mbc >= 0) out.push(b, mbc, a, mbc, c, a);
          else out.push(c, mca, b, mca, a, b);
        } else {
          // duas arestas divididas: gira para que sejam (a,b) e (b,c)
          let A = a, B = b, C = c, m1 = mab, m2 = mbc;
          if (mab < 0) { A = b; B = c; C = a; m1 = mbc; m2 = mca; }
          else if (mbc < 0) { A = c; B = a; C = b; m1 = mca; m2 = mab; }
          out.push(m1, B, m2);
          // quadrilátero A, m1, m2, C: corta pela diagonal mais curta
          if (dist(pts[A], pts[m2]) < dist(pts[m1], pts[C])) out.push(A, m1, m2, A, m2, C);
          else out.push(A, m1, C, m1, m2, C);
        }
      }
      tris = out;
      if (!changed) break;
    }
    return tris;
  };

  root.WS = root.WS || {};
  root.WS.G = G;
})(typeof window !== "undefined" ? window : globalThis);
