// node test/test_geometry.js  — gera rodas de exemplo e confere se a malha é fechada (sem bordas abertas).
require("../js/geometry.js");
require("../js/wheel.js");
const { Wheel } = globalThis.WS;
const sample = require("../js/sample.js");

let fails = 0;
function check(label, params, shapes) {
  const t0 = Date.now();
  const res = Wheel.build(params, shapes);
  const ms = Date.now() - t0;
  const f = Wheel.stats(res.face), b = Wheel.stats(res.barrel), x = Wheel.stats(res.misc);
  const matOk = [res.face, res.barrel, res.misc].every(m => m.mat.length === m.tris.length / 3 && m.mat.every(v => v >= 0 && v <= 5));
  const bad = f.open || f.nonManifold || b.open || b.nonManifold || x.open || x.nonManifold || !matOk || res.face.pos.some(Number.isNaN) || res.misc.pos.some(Number.isNaN);
  if (bad) fails++;
  console.log(`${bad ? "FAIL" : "ok  "} ${label}: face ${f.tris} tris open=${f.open} nm=${f.nonManifold} | tala open=${b.open} nm=${b.nonManifold} | parafusos/calota ${x.tris} tris open=${x.open} | ${ms} ms | concavidade ${res.dims.D.toFixed(1)} mm` +
    (res.warnings.length ? `\n      avisos: ${[...new Set(res.warnings.map(w => w.text))].join(" / ")}` : ""));
  return res;
}

const shapes = sample.shapes();
check("exemplo sem aba (flush), 5 raios", { rimStyle: "flush" }, shapes);
check("exemplo com aba", { rimStyle: "lip" }, shapes);
check("6 raios, aro 19 tala 8.5", { spokes: 6, aro: 19, tala: 8.5, et: 35 }, shapes.map(s => ({ ...s, nodes: s.nodes.map(n => ({ ...n, x: n.x * 0.8, y: n.y * 0.8 })) })));
check("sem formas", {}, []);
// relevo dentro de relevo com furo dentro
const box = (cx, cy, w, h) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: cx + a * w, y: cy + b * h }));
check("relevo > relevo > furo", { spokes: 3 }, [
  { id: "a", type: "relief", height: 6, chamfer: 3, nodes: box(0, 140, 50, 40) },
  { id: "b", type: "relief", height: -4, chamfer: 2, nodes: box(0, 140, 30, 25) },
  { id: "c", type: "hole", height: 0, chamfer: 2, nodes: box(0, 140, 12, 10) },
]);
// chanfro grande: o contorno chanfrado nunca pode cruzar a si mesmo nem sair da forma
const G = globalThis.WS.G;
const tri = [{ x: -60, y: 200 }, { x: 0, y: 212 }, { x: 60, y: 200 }, { x: 40, y: 170 }, { x: 15, y: 135 }, { x: 0, y: 115 }, { x: -30, y: 160 }];
const thin = [{ x: -70, y: 150 }, { x: 70, y: 150 }, { x: 70, y: 158 }, { x: -70, y: 158 }];
const notch = [{ x: -40, y: 110 }, { x: 40, y: 110 }, { x: 40, y: 170 }, { x: 5, y: 170 }, { x: 0, y: 125 }, { x: -5, y: 170 }, { x: -40, y: 170 }];
for (const [name, nodes] of [["triângulo", tri], ["faixa fina", thin], ["entalhe", notch]]) {
  const poly = G.ccw(G.samplePath(nodes.map(n => ({ ix: 0, iy: 0, ox: 0, oy: 0, ...n })), 4));
  for (const c of [2, 4.5, 7.5, 10, 25, 60]) {
    for (const sgn of [-1, 1]) {
      const r = G.chamferRing(poly, sgn * c);
      const u = r.pts;
      const inside = sgn < 0 ? u.every(q => G.pointInPoly(q, poly)) : poly.every(q => G.pointInPoly(q, u));
      const bad = G.selfIntersects(u) || !(G.signedArea(u) > 0) || !inside || r.group.length !== r.srcOf.length || new Set(r.srcOf).size !== poly.length;
      if (bad) { fails++; console.log(`FAIL chanfro ${name} ${sgn * c}: usado ${r.used.toFixed(2)}`); }
    }
  }
  for (const c of [4.5, 7.5, 10, 40]) {
    check(`${name} rebaixo -4, chanfro ${c}`, { aro: 19, et: 50 }, [{ id: "t", name, type: "relief", height: -4, chamfer: c, nodes }]);
    check(`${name} furo, chanfro ${c}`, { aro: 19 }, [{ id: "t", name, type: "hole", height: 0, chamfer: c, nodes }]);
  }
}
// unir cópias (anel), contornar parafusos e cortar na borda
const arc = (r0, r1, a0, a1, n) => {
  const pts = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push({ x: r1 * Math.cos(a), y: r1 * Math.sin(a) }); }
  for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; pts.push({ x: r0 * Math.cos(a), y: r0 * Math.sin(a) }); }
  return pts;
};
const deg = Math.PI / 180;
for (const [h, ch] of [[-4, 2], [3, 1.5]]) {
  const r = check(`anel unido (altura ${h}, chanfro ${ch})`, {}, [{ id: "band", name: "faixa", type: "relief", height: h, chamfer: ch, join: true, nodes: arc(185, 205, 50 * deg, 130 * deg, 8) }]);
  if (r.warnings.some(w => !w.soft)) { fails++; console.log("FAIL aviso inesperado"); }
}
{ // furo marcado para unir que fecharia um anel: tem de ser recusado sem quebrar a malha
  const r = check("furo em anel recusado", { spokes: 6 }, [{ id: "w", name: "janela", type: "hole", chamfer: 2, join: true, nodes: arc(120, 170, 60 * deg, 125 * deg, 6) }]);
  if (!r.warnings.length) { fails++; console.log("FAIL: furo em anel deveria avisar"); }
}
{
  const r = check("rebaixo contornando parafusos", {}, [{ id: "p", name: "bolsão", type: "relief", height: -5, chamfer: 2, avoidLugs: true, lugGap: 4,
    nodes: [{ x: -14, y: 42 }, { x: 14, y: 42 }, { x: 40, y: 110 }, { x: -40, y: 110 }] }]);
  if (r.warnings.some(w => !w.soft)) { fails++; console.log("FAIL: forma cruzou o parafuso", r.warnings); }
}
check("forma passando da borda (cortada)", {}, [{ id: "e", name: "borda", type: "relief", height: -3, chamfer: 1, nodes: [{ x: -40, y: 180 }, { x: 40, y: 180 }, { x: 40, y: 300 }, { x: -40, y: 300 }] }]);
for (const q of ["medium", "game"]) {
  const Q = { medium: { sampleStep: 8, maxEdge: 50, barrelSegs: 80, curveTol: 8, circleSegs: 20 }, game: { sampleStep: 18, maxEdge: 90, barrelSegs: 56, curveTol: 15, circleSegs: 12 } }[q];
  check(`exemplo em qualidade ${q}`, Q, shapes);
}
// edição avançada: contorno do buraco + contorno do chanfro (largo de um lado, estreito do outro)
{
  const nd = (arr) => arr.map(([x, y]) => ({ x, y, ix: 0, iy: 0, ox: 0, oy: 0 }));
  const inner = nd([[-20, 150], [20, 150], [25, 200], [-15, 205]]);
  const outer = nd([[-40, 125], [24, 138], [32, 214], [-20, 211]]);
  for (const type of ["hole", "relief"]) {
    const r = check(`avançada (${type})`, { lugD: 23 }, [{ id: "a", name: "avançada", type, height: -6, chamfer: 4, chamferDepth: 5, adv: true, nodes: inner, outerNodes: outer }]);
    if (r.warnings.length) { fails++; console.log("FAIL avisos", r.warnings); }
    // chanfro avançado com normais exatas, perto das normais dos triângulos (superfície lisa, sem dobras)
    const m = r.face, P = m.pos; let worst = 0;
    for (let t = 0; t < m.tris.length / 3; t++) for (let k = 0; k < 3; k++) {
      const n = m.gnrm.get(m.grp[t] + ":" + m.tris[3 * t + k]); if (!n) continue;
      const [A, B, C] = [0, 1, 2].map(j => 3 * m.tris[3 * t + j]);
      const u = [P[B] - P[A], P[B + 1] - P[A + 1], P[B + 2] - P[A + 2]], v = [P[C] - P[A], P[C + 1] - P[A + 1], P[C + 2] - P[A + 2]];
      const fn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...fn);
      worst = Math.max(worst, Math.acos(Math.min(1, Math.abs(fn[0] * n[0] + fn[1] * n[1] + fn[2] * n[2]) / l)) * 180 / Math.PI);
    }
    if (!m.gnrm.size || worst > 25) { fails++; console.log(`FAIL normais do chanfro avançado: ${m.gnrm.size} normais, desvio máx ${worst.toFixed(1)}°`); }
    else console.log(`      normais do chanfro: ${m.gnrm.size}, desvio máx ${worst.toFixed(1)}°`);
  }
  // filho dentro do topo do relevo avançado
  check("avançada com furo dentro", {}, [
    { id: "a", name: "avançada", type: "relief", height: -6, adv: true, nodes: inner, outerNodes: outer },
    { id: "b", name: "furo", type: "hole", chamfer: 1, nodes: nd([[-5, 165], [8, 165], [8, 185], [-5, 185]]) },
  ]);
  // contorno do chanfro que não envolve o buraco: recusado com aviso
  const r = check("avançada inválida", {}, [{ id: "a", name: "avançada", type: "hole", adv: true, nodes: outer, outerNodes: inner }]);
  if (!r.warnings.length) { fails++; console.log("FAIL: deveria avisar"); }
}
// rampas: altura por ponto. Valores de um plano nos cantos -> topo plano (rampa reta)
{
  const nd = (arr) => arr.map(([x, y, h]) => ({ x, y, ix: 0, iy: 0, ox: 0, oy: 0, h }));
  const ramp = { id: "r", name: "rampa", type: "relief", height: 2, chamfer: 1, nodes: nd([[-20, 120, 0], [20, 120, 0], [20, 180, 6], [-20, 180, 6]]) };
  const r = check("rampa (altura por ponto)", {}, [ramp]);
  if (r.warnings.length) { fails++; console.log("FAIL avisos", r.warnings); }
  // no topo (|x| < 15, 125 < y < 175) a altura sobre a concavidade deve seguir o plano h = (y - 120) / 10
  const R = Wheel.build({}, [ramp]), { dishZ } = Wheel._fns({});
  const P = R.face.pos; let worst = 0, n = 0;
  const dz = (x, y) => dishZ(Math.hypot(x, y));
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1];
    if (Math.abs(x) < 15 && y > 125 && y < 175 && P[i + 2] > dz(x, y) - 0.5) { n++; worst = Math.max(worst, Math.abs(P[i + 2] - dz(x, y) - (y - 120) / 10)); }
  }
  if (!n || worst > 0.6) { fails++; console.log(`FAIL rampa fora do plano: ${n} pontos, desvio ${worst.toFixed(2)} mm`); }
  else console.log(`      rampa: ${n} pontos no topo, desvio do plano ${worst.toFixed(2)} mm`);
  // furo dentro da rampa
  check("furo dentro da rampa", {}, [ramp, { id: "f", name: "furo", type: "hole", chamfer: 1, nodes: nd([[-5, 140], [5, 140], [5, 160], [-5, 160]]) }]);
}
// camadas: tampar por cima de um furo; relevo por cima de um furo; tampar dentro de um relevo
{
  const nd = (arr) => arr.map(([x, y]) => ({ x, y, ix: 0, iy: 0, ox: 0, oy: 0 }));
  const hole = { id: "h", name: "furo", type: "hole", chamfer: 2, nodes: nd([[-25, 110], [25, 110], [25, 190], [-25, 190]]) };
  const fill = { id: "t", name: "tampa", type: "fill", layer: 1, nodes: nd([[-35, 140], [35, 140], [35, 160], [-35, 160]]) };
  let r = check("camada: tampar cortando um furo", {}, [hole, fill]);
  if (r.warnings.length) { fails++; console.log("FAIL avisos", r.warnings); }
  const nHoles = Wheel.build({}, [hole]).face.tris.length;
  const relief = { id: "p", name: "ponte", type: "relief", height: 3, chamfer: 1, layer: 1, nodes: nd([[-35, 140], [35, 140], [35, 160], [-35, 160]]) };
  r = check("camada: relevo por cima de um furo", {}, [hole, relief]);
  if (r.warnings.length) { fails++; console.log("FAIL avisos", r.warnings); }
  r = check("camada: mesma camada continua avisando", {}, [hole, Object.assign({}, relief, { layer: 0 })]);
  if (!r.warnings.length) { fails++; console.log("FAIL deveria avisar cruzamento"); }
  const big = { id: "b", name: "rebaixo", type: "relief", height: -4, chamfer: 2, nodes: nd([[-30, 100], [30, 100], [30, 200], [-30, 200]]) };
  r = check("camada: tampar dentro de um rebaixo (vira anel)", {}, [big, Object.assign({}, fill, { nodes: nd([[-10, 140], [10, 140], [10, 160], [-10, 160]]) })]);
  if (r.warnings.length) { fails++; console.log("FAIL avisos", r.warnings); }
  r = check("camada: tampar dentro de um furo (soltaria o miolo)", {}, [hole, Object.assign({}, fill, { nodes: nd([[-10, 140], [10, 140], [10, 160], [-10, 160]]) })]);
  if (!r.warnings.length) { fails++; console.log("FAIL deveria recusar"); }
}
// parafusos cobertos por calota grande: sem furos de parafuso nem parafusos; só a calota em misc
{
  const P = { lugCovered: true, capD: Wheel.capCoverD({}) };
  const r = check("parafusos cobertos pela calota", P, []);
  if (r.misc.mat.some(v => v !== 4)) { fails++; console.log("FAIL: sobrou parafuso na malha"); }
  if (r.warnings.length) { fails++; console.log("FAIL avisos", r.warnings); }
  const open = Wheel.build({}, []).face.tris.length, cov = r.face.tris.length;
  if (cov >= open) { fails++; console.log("FAIL: os furos de parafuso continuam na face"); }
  const small = Wheel.build({ lugCovered: true, capLink: false, capD: 60 }, []);
  if (!small.warnings.length) { fails++; console.log("FAIL: calota pequena deveria avisar"); }
}
// formas em cima da faixa do chanfro avançado (acompanham a inclinação)
{
  const nd = (arr) => arr.map(([x, y]) => ({ x, y, ix: 0, iy: 0, ox: 0, oy: 0 }));
  const inner = nd([[-20, 150], [20, 150], [25, 200], [-15, 205]]);
  const outer = nd([[-40, 125], [24, 138], [32, 214], [-20, 211]]);
  const pocket = { id: "a", name: "cavidade", type: "relief", height: -6, adv: true, nodes: inner, outerNodes: outer };
  const kid = { id: "k", name: "na faixa", type: "relief", height: 2, chamfer: 0.5, nodes: nd([[-14, 137], [-6, 139], [-6, 145], [-14, 145]]) };
  let r = check("relevo na faixa do chanfro avançado", {}, [pocket, kid]);
  if (r.warnings.length) { fails++; console.log("FAIL avisos", r.warnings); }
  r = check("furo na faixa do chanfro avançado", {}, [pocket, Object.assign({}, kid, { type: "hole", chamfer: 0.5 })]);
  if (r.warnings.length) { fails++; console.log("FAIL avisos", r.warnings); }
  r = check("forma cruzando o contorno interno (avisa)", {}, [pocket, Object.assign({}, kid, { nodes: nd([[-14, 140], [-6, 140], [-6, 160], [-14, 160]]) })]);
  if (!r.warnings.length) { fails++; console.log("FAIL deveria avisar"); }
  // o relevo na faixa fica entre o nível da face e o fundo: z do topo acompanha o chanfro
  const { dishZ } = Wheel._fns({});
  const R = Wheel.build({}, [pocket, kid]).face.pos; let n = 0, bad = 0;
  for (let i = 0; i < R.length; i += 3) {
    const x = R[i], y = R[i + 1];
    if (x > -14.1 && x < -5.9 && y > 136.9 && y < 145.1) { const h = R[i + 2] - dishZ(Math.hypot(x, y)); if (h < -20) continue; n++; if (!(h > -6 - 0.01 && h < 2 + 0.01)) bad++; }
  }
  if (!n || bad) { fails++; console.log(`FAIL altura do relevo na faixa: ${n} pontos, ${bad} fora`); }
}
// miolo: forma que entra no furo central é recortada em volta dele; center lock decorativo
{
  const nd = (arr) => arr.map(([x, y]) => ({ x, y, ix: 0, iy: 0, ox: 0, oy: 0 }));
  const rib = { id: "n", name: "nervura", type: "relief", height: 4, chamfer: 1.5, nodes: nd([[-7, 15], [7, 15], [9, 85], [-9, 85]]) };
  let r = check("forma recortada em volta do furo central", { lugCovered: true, capOn: false }, [rib]);
  if (!r.warnings.some(w => /furo central/.test(w.text))) { fails++; console.log("FAIL: deveria recortar no furo central"); }
  if (r.warnings.some(w => !w.soft)) { fails++; console.log("FAIL: não deveria ignorar a forma", r.warnings); }
  for (const q of ["high", "game"]) for (const P of [{ clNotches: 10 }, { clNotches: 0, clRingH: 0 }, { lugCovered: false, capLink: false, capD: 80 }]) {
    const res = check(`center lock (${q}, ${JSON.stringify(P)})`, Object.assign({}, Wheel.QUALITY[q], { capStyle: "lock", lugCovered: true, capD: 133 }, P), []);
    const mats = new Set(res.misc.mat);
    if (!mats.has(3) || !mats.has(4)) { fails++; console.log("FAIL: center lock sem os slots esperados", [...mats]); }
  }
}
// slot Misc1: só entra no export se alguma forma usar
{
  const nd = (arr) => arr.map(([x, y]) => ({ x, y, ix: 0, iy: 0, ox: 0, oy: 0 }));
  const base = { id: "m", name: "misc", type: "relief", height: 3, chamfer: 1, nodes: nd([[-15, 120], [15, 120], [15, 170], [-15, 170]]) };
  const off = Wheel.build({}, [base]);
  if (Wheel.slotsUsed(off).length !== 5) { fails++; console.log("FAIL: Misc1 não deveria ir para o export"); }
  for (const [k, v] of [["paint", 5], ["paintWalls", 5]]) {
    const r = check(`Misc1 em ${k}`, {}, [Object.assign({}, base, { [k]: v })]);
    if (Wheel.slotsUsed(r).length !== 6 || !r.face.mat.includes(5)) { fails++; console.log("FAIL: Misc1 deveria aparecer"); }
  }
  const h = check("Misc1 dentro do furo", {}, [Object.assign({}, base, { type: "hole", paintInside: 5 })]);
  if (!h.face.mat.includes(5)) { fails++; console.log("FAIL: Misc1 dentro do furo"); }
  const cl = Wheel.build({ capStyle: "lock", lugCovered: true, capD: 133, paintClRing: 5 }, []);
  if (Wheel.slotsUsed(cl).length !== 6) { fails++; console.log("FAIL: Misc1 no anel do center lock"); }
}
// topo plano: não acompanha a concavidade nem a faixa do chanfro avançado embaixo
{
  const nd = (arr) => arr.map(([x, y]) => ({ x, y, ix: 0, iy: 0, ox: 0, oy: 0 }));
  const { dishZ } = Wheel._fns({});
  const G = globalThis.WS.G;
  // pontos do topo: dentro do contorno, a mais de 0,25 mm dele (fora da borda do chanfro) e na frente da face
  const topZs = (res, poly) => { const P = res.face.pos, out = []; for (let i = 0; i < P.length; i += 3) { const q = [P[i], P[i + 1]]; if (G.pointInPoly(q, poly) && G.distToPoly(q, poly) > 0.25 && P[i + 2] - dishZ(Math.hypot(q[0], q[1])) > -10) out.push(P[i + 2]); } return out; };
  // relevo plano numa área onde a concavidade inclina bastante (raio 80 a 200)
  const pad = { id: "p", name: "plano", type: "relief", height: 2, chamfer: 1, flat: true, nodes: nd([[-15, 80], [15, 80], [15, 200], [-15, 200]]) };
  const r1 = check("relevo de topo plano sobre a concavidade", {}, [pad]);
  const zs = topZs(r1, [[-15, 80], [15, 80], [15, 200], [-15, 200]]), zmax = Math.max(...[[-15, 80], [15, 80], [15, 200], [-15, 200]].map(q => dishZ(Math.hypot(q[0], q[1])))) + 2;
  if (!zs.length || zs.some(z => Math.abs(z - zmax) > 1e-6)) { fails++; console.log(`FAIL topo plano: ${zs.length} pontos, faixa ${Math.min(...zs).toFixed(2)}..${Math.max(...zs).toFixed(2)}, esperado ${zmax.toFixed(2)}`); }
  const r2 = check("rebaixo de fundo plano", {}, [Object.assign({}, pad, { height: -3 })]);
  // relevo plano em cima da faixa do chanfro avançado
  const pocket = { id: "a", name: "cavidade", type: "relief", height: -6, adv: true, nodes: nd([[-20, 150], [20, 150], [25, 200], [-15, 205]]), outerNodes: nd([[-40, 125], [24, 138], [32, 214], [-20, 211]]) };
  const kid = { id: "k", name: "na faixa", type: "relief", height: 1, chamfer: 0.5, flat: true, nodes: nd([[-14, 137], [-6, 139], [-6, 145], [-14, 145]]) };
  const r3 = check("relevo plano na faixa do chanfro avançado", {}, [pocket, kid]);
  const z3 = topZs(r3, [[-14, 137], [-6, 139], [-6, 145], [-14, 145]]);
  if (!z3.length || Math.max(...z3) - Math.min(...z3) > 1e-6) { fails++; console.log("FAIL plano na faixa", z3.length, Math.min(...z3), Math.max(...z3)); }
  check("cavidade avançada de fundo plano", {}, [Object.assign({}, pocket, { flat: true })]);
  // altura da base: o plano desce; topo = ponto mais alto embaixo + base + altura (parte do contorno fica abaixo)
  for (const [bh, chf] of [[-3, 1], [-8, 1], [-8, 0], [2, 0.5]]) {
    const rb = check(`topo plano com base ${bh} (chanfro ${chf})`, {}, [Object.assign({}, pad, { height: 1, chamfer: chf, flatBase: true, flatBaseH: bh })]);
    const zb = topZs(rb, [[-15, 80], [15, 80], [15, 200], [-15, 200]]), zexp = zmax - 2 + bh + 1;
    if (!zb.length || zb.some(z => Math.abs(z - zexp) > 1e-6)) { fails++; console.log("FAIL base", bh, zb.length, Math.min(...zb), zexp); }
    if (!(rb.flatInfo.p > 1)) { fails++; console.log("FAIL flatInfo", rb.flatInfo); }
  }
  check("cavidade avançada de fundo plano com base", {}, [Object.assign({}, pocket, { flat: true, flatBase: true, flatBaseH: 3 })]);
}
// calota ligada ao furo central (padrão): Ø = furo + 4; com parafusos cobertos, cobre a furação; solta usa capD
{
  const capR = (P) => { const m = Wheel.build(P, []).misc; let r = 0; for (let i = 0; i < m.pos.length; i += 3) r = Math.max(r, Math.hypot(m.pos[i], m.pos[i + 1])); return r; };
  const near = (a, b, t, msg) => { if (Math.abs(a - b) > t) { fails++; console.log("FAIL " + msg, a.toFixed(2), b.toFixed(2)); } };
  near(capR({ boltOn: false, boreD: 57.1 }) * 2, 61.1, 0.05, "calota ligada (57.1)");
  near(capR({ boltOn: false, boreD: 66.6 }) * 2, 70.6, 0.05, "calota segue o furo (66.6)");
  near(capR({ boltOn: false, boreD: 66.6, capLink: false, capD: 50 }) * 2, 50, 0.05, "calota solta");
  if (Wheel.capAutoD({ lugCovered: true }) !== Math.ceil(Wheel.capCoverD({}))) { fails++; console.log("FAIL ligada + parafusos cobertos"); }
  if (Wheel.build({ lugCovered: true }, []).warnings.length) { fails++; console.log("FAIL ligada + cobertos não deveria avisar"); }
  console.log("ok  calota ligada ao furo central");
}
// parafuso dentro da área de chanfro (parafuso padrão em (0, 56), Ø 15, chanfro 2)
{
  const nd = (arr) => arr.map(([x, y]) => ({ x, y, ix: 0, iy: 0, ox: 0, oy: 0 }));
  const { dishZ } = Wheel._fns({});
  const lugTop = (res) => { const m = res.misc; let z = -Infinity; for (let t = 0; t < m.tris.length; t++) if (m.mat[(t / 3) | 0] === 3) { const i = m.tris[t]; if (Math.hypot(m.pos[3 * i], m.pos[3 * i + 1] - 56) < 9) z = Math.max(z, m.pos[3 * i + 2]); } return z; };
  const strict = (r) => { if (r.warnings.some(w => !w.soft)) { fails++; console.log("FAIL avisos", r.warnings); } };
  for (const [h, flat] of [[-6, false], [-6, true], [4, false]]) {
    const pk = { id: "p", name: "bolsão", type: "relief", height: h, chamfer: 5, flat, nodes: nd([[-25, 45], [25, 45], [25, 105], [-25, 105]]) };
    const r = check(`parafuso no chanfro de relevo ${h}${flat ? " plano" : ""}`, {}, [pk]);
    strict(r);
    if (r.warnings.some(w => /limitado/.test(w.text))) { fails++; console.log("FAIL: o chanfro não deveria ser limitado"); }
    // o parafuso fica no fundo/topo (assento), não no nível da face
    const want = flat ? null : dishZ(56) + h - Wheel.DEFAULTS.boltDepth;
    if (want != null && Math.abs(lugTop(r) - want) > 0.3) { fails++; console.log("FAIL altura do parafuso no assento", lugTop(r).toFixed(2), want.toFixed(2)); }
  }
  const win = { id: "w", name: "janela", type: "hole", chamfer: 8, nodes: nd([[-15, 70], [15, 70], [15, 110], [-15, 110]]) };
  const r = check("parafuso na rampa do chanfro de um furo", {}, [win]);
  strict(r);
  if (!(lugTop(r) < dishZ(56) - Wheel.DEFAULTS.boltDepth - 0.3)) { fails++; console.log("FAIL: parafuso deveria descer com a rampa", lugTop(r)); }
  check("parafuso na rampa, qualidade game", Wheel.QUALITY.game, [win]);
  check("parafuso no fundo de rebaixo com janela", {}, [{ id: "p", name: "bolsão", type: "relief", height: -5, chamfer: 4, nodes: nd([[-30, 42], [30, 42], [30, 150], [-30, 150]]) }, Object.assign({}, win, { chamfer: 3, nodes: nd([[-15, 80], [15, 80], [15, 140], [-15, 140]]) })]);
  // edição avançada: parafuso inteiro dentro da faixa do chanfro, e parafuso passando do contorno do chanfro
  for (const [label, outerY] of [["dentro da faixa", 40], ["passando do contorno", 58]]) {
    const adv = { id: "a", name: "janela avançada", type: "hole", adv: true, chamferDepth: 8, nodes: nd([[-14, 75], [14, 75], [24, 180], [-24, 180]]), outerNodes: nd([[-20, outerY], [20, outerY], [42, 195], [-42, 195]]) };
    const ra = check(`parafuso na faixa de furo avançado (${label})`, {}, [adv]);
    strict(ra);
    if (!(lugTop(ra) < dishZ(56) - Wheel.DEFAULTS.boltDepth - 0.3)) { fails++; console.log("FAIL: parafuso deveria descer com a faixa", lugTop(ra)); }
  }
  const close = check("furo encostando no parafuso (recusado)", {}, [Object.assign({}, win, { nodes: nd([[-15, 64], [15, 64], [15, 110], [-15, 110]]) })]);
  if (!close.warnings.some(w => !w.soft)) { fails++; console.log("FAIL: deveria recusar o furo"); }
}
// peça encaixada: rebaixo + relevo (camada acima, fit) cruzando a borda dele e entrando numa janela
check("peça encaixada no rebaixo", {}, [
  { id: "p", name: "rebaixo", type: "relief", height: -6, chamfer: 2, layer: 0, nodes: [[60, 120], [140, 120], [140, 200], [60, 200]].map(([x, y]) => ({ x, y, ix: 0, iy: 0, ox: 0, oy: 0 })) },
  { id: "w", name: "janela", type: "hole", height: 0, chamfer: 2, layer: 0, nodes: [[100, 135], [130, 135], [130, 185], [100, 185]].map(([x, y]) => ({ x, y, ix: 0, iy: 0, ox: 0, oy: 0 })) },
  { id: "a", name: "aleta", type: "relief", height: 1.5, chamfer: 0, layer: 1, fit: true, nodes: [[50, 140], [110, 140], [110, 175], [50, 175]].map(([x, y]) => ({ x, y, ix: 0, iy: 0, ox: 0, oy: 0 })) },
]);
// raio mínimo nas pontas: quadrado 10 mm com raio 3 perde 4·(9 − 9π/4) ≈ 7,7 mm² (menos a corda dos arcos)
{
  const G = globalThis.WS.G;
  const sq = G.filletCorners([[0, 0], [10, 0], [10, 10], [0, 10]], 3, 20), ar = G.signedArea(sq);
  const tri = G.filletCorners([[0, 0], [100, 0], [0, 50]], 5, 20);
  const ok = sq.length === 24 && ar > 91 && ar < 92.3 && !G.selfIntersects(sq) && !G.selfIntersects(tri) && tri.length > 3;
  console.log(`${ok ? "ok  " : "FALHA"} raio mínimo das pontas: quadrado ${sq.length} pts área ${ar.toFixed(2)}, triângulo ${tri.length} pts`);
  if (!ok) fails++;
}
console.log(fails ? `FALHAS: ${fails}` : "TUDO OK");
process.exit(fails ? 1 : 0);
