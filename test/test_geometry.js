// node test/test_geometry.js  — gera rodas de exemplo e confere se a malha é fechada (sem bordas abertas).
require("../js/geometry.js");
require("../js/wheel.js");
const { Wheel } = globalThis.WS;
// o app abre em Jogo; os testes de forma medem em Alta (os casos por qualidade escolhem a deles)
Object.assign(Wheel.DEFAULTS, Wheel.QUALITY.high, { meshQuality: "high" });
// e o Jogo como padrão de verdade: uma roda montada só com o padrão fecha
{ const r = Wheel.build({ meshQuality: "game", ...Wheel.QUALITY.game }, require("../js/sample.js").shapes()); const s = Wheel.stats(r.face); if (s.open || s.nonManifold) { console.log("FAIL: padrão Jogo abriu a malha"); process.exitCode = 1; } }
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
// chanfro avançado com profundidade por ponto (rampa que aplana para o centro) e sub-chanfro saindo do furo
{
  const nd = (a, h) => a.map(([x, y], i) => ({ x, y, ix: 0, iy: 0, ox: 0, oy: 0, h: h ? h[i] : null }));
  // sub-chanfro desenhado (contorno amarelo, subNodes): área amarelo ∩ faixa desce tan(ângulo) × distância até a linha
  const win = (h, Y) => Object.assign({ id: "s", name: "janela rampa", type: "hole", adv: true, chamferDepth: 6,
    nodes: nd([[-14, 95], [14, 95], [24, 180], [-24, 180]], h), outerNodes: nd([[-34, 78], [34, 78], [52, 200], [-52, 200]]) }, Y ? { subNodes: nd(Y) } : {});
  const DH = [1, 1, 10, 10], U = [[-26, 86], [26, 86], [26, 125], [-26, 125]];
  const base = check("chanfro avançado: profundidade por ponto", {}, [win(DH)]);
  const subR = check("chanfro avançado: profundidade por ponto + sub-chanfro desenhado", {}, [win(DH, U)]);
  if (!(subR.face.tris.length > base.face.tris.length)) { fails++; console.log("FAIL: o sub-chanfro deveria dividir a faixa na linha amarela"); }
  if (subR.warnings.some(w => /Rampa extra/.test(w.text))) { fails++; console.log("FAIL: o sub-chanfro deveria caber", subR.warnings.map(w => w.text)); }
  // borda do furo perto do centro (y = 95), no meio do trecho dentro do amarelo: desce ~4 mm (padrão) a mais
  const rim = (res) => { const P = res.face.pos, m = new Map();
    for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i + 1] - 95) < 0.01 && Math.abs(P[i]) < 6) { const k = P[i].toFixed(2); m.set(k, Math.max(m.has(k) ? m.get(k) : -1e9, P[i + 2])); }
    return m; };
  const m0 = rim(base), m1 = rim(subR), ks = [...m0.keys()].filter(k => m1.has(k)), want = 4;
  if (!ks.length || ks.some(k => { const d = m0.get(k) - m1.get(k); return d < 0.9 * want || d > want + 0.05; })) { fails++; console.log("FAIL: na borda perto do centro o sub-chanfro deveria descer " + want.toFixed(2) + " mm a mais", ks.map(k => (m0.get(k) - m1.get(k)).toFixed(2))); }
  check("sub-chanfro: faixa comprida que só encosta na ponta do furo", {}, [win(DH, [[-6, 100], [6, 100], [8, 80], [-8, 80]])]);
  check("sub-chanfro só de um lado do furo", {}, [win(DH, [[10, 105], [30, 105], [34, 150], [14, 150]])]);
  check("sub-chanfro em volta do furo todo (linha fechada)", {}, [win(null, [[-30, 84], [30, 84], [46, 192], [-46, 192]])]);
  const outY = check("sub-chanfro passando do laranja (recusado com aviso)", {}, [win(DH, [[-40, 70], [40, 70], [40, 120], [-40, 120]])]);
  if (!outY.warnings.some(w => /Rampa extra.*laranja/.test(w.text))) { fails++; console.log("FAIL: deveria avisar que o amarelo passa do laranja"); }
  const farY = check("sub-chanfro longe do furo (recusado com aviso)", {}, [win(DH, [[30, 100], [33, 100], [33, 110]])]);
  if (!farY.warnings.some(w => /Rampa extra.*encostar/.test(w.text))) { fails++; console.log("FAIL: deveria avisar que o amarelo não encosta no furo"); }
  check("profundidade por ponto + sub-chanfro, qualidade game", Wheel.QUALITY.game, [win(DH, U)]);
  // forma avançada passando da borda da face: é cortada na borda (antes era ignorada)
  for (const [label, yIn] of [["só o laranja passa", 222], ["laranja e vermelho passam", 240]]) {
    const edge = { id: "e", name: "na borda", type: "hole", adv: true, chamferDepth: 4, nodes: nd([[-12, 190], [12, 190], [16, yIn], [-16, yIn]]), outerNodes: nd([[-24, 178], [24, 178], [34, 250], [-34, 250]]) };
    const re = check(`forma avançada passando da borda (${label})`, {}, [edge]);
    if (re.warnings.some(w => /ignorada/.test(w.text)) || !re.warnings.some(w => /cortada na borda/.test(w.text))) { fails++; console.log("FAIL: deveria cortar na borda, não ignorar", re.warnings.map(w => w.text)); }
  }
  const rel = { id: "r", name: "relevo rampa", type: "relief", height: -6, adv: true, nodes: nd([[-14, 95], [14, 95], [24, 180], [-24, 180]], [-1, -1, -8, -8]), outerNodes: nd([[-30, 80], [30, 80], [48, 198], [-48, 198]]) };
  check("rebaixo avançado com altura por ponto", {}, [rel]);
}
// perfil desenhado da face: degraus, curva e anel vazado que os raios atravessam
{
  const nd = (arr) => arr.map(([x, y]) => ({ x, y, ix: 0, iy: 0, ox: 0, oy: 0 }));
  const spoke = { id: "sp", name: "Raio", type: "relief", height: 6, chamfer: 1.5, nodes: nd([[-6, 110], [6, 110], [16, 224], [-16, 224]]) };
  const prof = { pts: [{ u: 0, z: -6 }, { u: 0.22, z: -6 }, { u: 0.26, z: 1 }, { u: 0.58, z: -2 }, { u: 0.62, z: 0 }, { u: 1, z: 0 }],
    segs: [{ b: 0, paint: 4 }, { b: 0, paint: 1 }, { b: -1.5, paint: 1 }, { b: 0, paint: "hole" }, { b: 0, paint: "auto" }] };
  for (const q of ["game", "medium", "high"]) {
    const res = check(`perfil desenhado com anel vazado e raios (${q})`, Object.assign({ spokes: 10, faceProfile: "drawn", profile: prof }, Wheel.QUALITY[q]), [spoke]);
    if (res.warnings.some(w => /Buraco do perfil/.test(w.text))) { fails++; console.log("FAIL: os raios atravessam o anel, não deveria avisar"); }
    // a quina do degrau fica numa linha da malha: há vértices da frente em cima do círculo, na altura do perfil
    const f = res.face, d = res.dims, rr = 0.26 * d.Rface, fz = Wheel._fns(res.params).dishZ;
    let on = 0, bad = 0;
    for (let i = 0; i < f.pos.length; i += 3) {
      const r = Math.hypot(f.pos[i], f.pos[i + 1]);
      if (Math.abs(r - rr) < 1e-3 && Math.abs(f.pos[i + 2] - fz(r)) < 0.05) on++;
    }
    if (on < 24) { fails++; console.log(`FAIL: a quina do perfil deveria virar um círculo de vértices (achei ${on})`); }
    // pintura por trecho: o fundo do copo vai para o slot 4
    if (!f.mat.some(v => v === 4)) { fails++; console.log("FAIL: trecho pintado de CenterCap não apareceu"); }
  }
  // raio com altura medida a partir da borda: o topo não tem o degrau do perfil (sobre o anel e o disco o topo
  // fica na concavidade automática + altura)
  {
    const res = check("perfil + raio com altura a partir da borda", { spokes: 10, faceProfile: "drawn", profile: prof }, [Object.assign({}, spoke, { fromEdge: true })]);
    const f = res.face, base = Wheel._fns(res.params).dishBase, top = [];
    for (let i = 0; i < f.pos.length; i += 3) { const x = f.pos[i], y = f.pos[i + 1], r = Math.hypot(x, y); if (Math.abs(x) < 2 && y > 130 && y < 150) top.push(f.pos[i + 2] - base(r)); }
    const hi = Math.max(...top);
    if (!(Math.abs(hi - 6) < 0.05)) { fails++; console.log("FAIL: topo do raio deveria ficar 6 mm acima da concavidade automática sobre o anel", hi); }
  }
  // perfil próprio da peça: a ponta de dentro desce 5 mm e o meio é uma quina
  {
    const spP = Object.assign({}, spoke, { fromEdge: true, profOn: true, profile: { pts: [{ u: 0, z: -5 }, { u: 0.35, z: 0 }, { u: 1, z: 0 }], segs: [{ b: 1.5 }, { b: -2 }] } });
    for (const q of ["game", "high"]) {
      const res = check(`raio com perfil próprio (${q})`, Object.assign({ spokes: 10, faceProfile: "drawn", profile: prof }, Wheel.QUALITY[q]), [spP]);
      const f = res.face, base = Wheel._fns(res.params).dishBase, rg = Wheel.shapeRange(res.params, spP);
      // vértices do topo (bem dentro da peça) perto da ponta de dentro: altura = 6 + perfil naquele raio
      const SP = Wheel.shapeProfileOf(spP), ev = Wheel.profileCurves(res.params).eval;
      let worst = 0, n = 0;
      for (let i = 0; i < f.pos.length; i += 3) {
        const x = f.pos[i], y = f.pos[i + 1], r = Math.hypot(x, y);
        if (y < 0 || Math.abs(x) > 6 + (y - 110) * (10 / 114) - 1.4 || r < rg[0] + 3 || r > rg[0] + 60) continue;
        const want = 6 + ev(SP, (r - rg[0]) / (rg[1] - rg[0]))[0], got = f.pos[i + 2] - base(r);
        if (got < want - 3) continue; // ponto da parede / da face
        n++; worst = Math.max(worst, Math.abs(got - want));
      }
      if (!n || worst > 0.15) { fails++; console.log("FAIL: o topo do raio deveria seguir o perfil próprio", n, worst); }
    }
  }
  // altura 0 + perfil próprio: o topo tem que ter altura própria (antes virava "só divide a área" e serrilhava)
  {
    const z0 = Object.assign({}, spoke, { height: 0, fromEdge: true, profOn: true, profile: { pts: [{ u: 0, z: 0 }, { u: 1, z: 0 }], segs: [{ b: 10, m: 0.3 }] } });
    const res = check("raio com altura 0 e perfil próprio", { spokes: 10, faceProfile: "drawn", profile: prof }, [z0]);
    const base = Wheel._fns(res.params).dishBase, f = res.face;
    let hi = -Infinity;
    for (let i = 0; i < f.pos.length; i += 3) { const x = f.pos[i], y = f.pos[i + 1]; if (Math.abs(x) < 3 && y > 150 && y < 180) hi = Math.max(hi, f.pos[i + 2] - base(Math.hypot(x, y))); }
    if (!(hi > 4)) { fails++; console.log("FAIL: com altura 0 o perfil próprio deveria levantar o topo do raio", hi); }
  }
  // perfil fundo demais: a frente para 2 mm acima do fundo (antes atravessava o fundo e engolia a calota)
  {
    const deep = { pts: [{ u: 0, z: -95 }, { u: 0.3, z: -40 }, { u: 1, z: 0 }], segs: [{ b: 0 }, { b: 0 }] };
    const res = check("perfil passando do fundo", { spokes: 10, faceProfile: "drawn", profile: deep }, []);
    const F = Wheel._fns(res.params);
    let bad = 0; for (let r = 0; r < 200; r += 2) if (F.dishZ(r) < F.zBack(r) + 1.99) bad++;
    if (bad) { fails++; console.log("FAIL: frente abaixo do fundo + 2 mm em", bad, "raios"); }
    if (!res.warnings.some((w) => /passa do fundo/.test(w.text))) { fails++; console.log("FAIL: faltou o aviso do perfil passando do fundo"); }
  }
  // "Preservar parafusos e cubo": recorte centrado que pega quase a roda inteira
  {
    const n = (x, y) => ({ x, y, ix: 0, iy: 0, ox: 0, oy: 0 });
    const ring = Array.from({ length: 32 }, (_, i) => n(225 * Math.cos(i * Math.PI / 16), 225 * Math.sin(i * Math.PI / 16)));
    const sp = { id: "sp", name: "Raio", type: "relief", height: 3, chamfer: 1.5, layer: 1, nodes: [n(14, -55), n(-14, -55), n(-18, -228), n(18, -228)] };
    for (const q of ["game", "high"]) {
      const P = Object.assign({ spokes: 5, meshQuality: q }, Wheel.QUALITY[q]);
      const a = check(`preservar cubo: furo grande + raios (${q})`, P, [{ id: "h", name: "Recorte", type: "hole", chamfer: 2, keepHub: true, nodes: ring }, sp]);
      if (a.warnings.some(w => /ignorad/.test(w.text))) { fails++; console.log("FAIL: preservar cubo com raios não deveria ignorar nada"); }
      // sem raios: o furo vale assim mesmo, com o miolo solto (ilha), e avisa
      const lone = check(`preservar cubo: furo sem raios, miolo solto (${q})`, P, [{ id: "h", name: "Recorte", type: "hole", chamfer: 2, keepHub: true, nodes: ring }]);
      if (!lone.warnings.some(w => /centro ficou solto/.test(w.text)) || lone.warnings.some(w => /ignorad/.test(w.text))) { fails++; console.log("FAIL: furo com miolo solto deveria valer e avisar"); }
      check(`preservar cubo: miolo solto com rebaixo dentro (${q})`, P, [{ id: "h", name: "Recorte", type: "hole", chamfer: 2, keepHub: true, keepR: 90, nodes: ring },
        { id: "pk", name: "Rebaixo", type: "relief", height: -2, chamfer: 1, nodes: [{ x: 33, y: -4, ix: 0, iy: 0, ox: 0, oy: 0 }, { x: 43, y: -4, ix: 0, iy: 0, ox: 0, oy: 0 }, { x: 43, y: 4, ix: 0, iy: 0, ox: 0, oy: 0 }, { x: 33, y: 4, ix: 0, iy: 0, ox: 0, oy: 0 }] }]);
      check(`preservar cubo: rebaixo quase inteiro (${q})`, P, [{ id: "h", name: "Rebaixo", type: "relief", height: -6, chamfer: 2, keepHub: true, keepR: 100, nodes: ring }]);
    }
  }
  const lone = check("perfil com anel vazado e nenhum raio (fecha com aviso)", { faceProfile: "drawn", profile: prof }, []);
  if (!lone.warnings.some(w => /Buraco do perfil/.test(w.text))) { fails++; console.log("FAIL: sem raios o anel soltaria o centro: deveria avisar"); }
  // perfil plano = a mesma face do automático
  const a = Wheel.build({}, sample.shapes()), b = Wheel.build({ faceProfile: "drawn", profile: { pts: [{ u: 0, z: 0 }, { u: 1, z: 0 }], segs: [{ b: 0, paint: "auto" }] } }, sample.shapes());
  if (a.face.tris.length !== b.face.tris.length) { fails++; console.log("FAIL: perfil plano deveria dar a mesma face do automático", a.face.tris.length, b.face.tris.length); }
}
// raio mínimo nas pontas: quadrado 10 mm com raio 3 perde 4·(9 − 9π/4) ≈ 7,7 mm² (menos a corda dos arcos)
{
  const G = globalThis.WS.G;
  const sq = G.filletCorners([[0, 0], [10, 0], [10, 10], [0, 10]], 3, 20), ar = G.signedArea(sq);
  const tri = G.filletCorners([[0, 0], [100, 0], [0, 50]], 5, 20);
  const ok = sq.length === 24 && ar > 91 && ar < 92.3 && !G.selfIntersects(sq) && !G.selfIntersects(tri) && tri.length > 3;
  console.log(`${ok ? "ok  " : "FALHA"} raio mínimo das pontas: quadrado ${sq.length} pts área ${ar.toFixed(2)}, triângulo ${tri.length} pts`);
  if (!ok) fails++;
}
// "Referência" (contorno de SVG importado sem função) não vira malha
{
  const s = sample.shapes(), a = Wheel.build({}, s);
  const ref = { id: "r1", name: "ref", type: "ref", height: 0, chamfer: 2, nodes: s[0].nodes.map(n => Object.assign({}, n, { x: n.x + 3 })) };
  const b = Wheel.build({}, s.concat([ref]));
  const ok = a.face.tris.length === b.face.tris.length && !b.warnings.some(w => w.id === "r1");
  console.log(`${ok ? "ok  " : "FALHA"} referência não vira malha`);
  if (!ok) fails++;
}
// face funda (com aba, recuo 70): fecha, o poço não entra na faixa da face e a parede da frente é Lip
for (const q of ["game", "high"]) {
  const res = check(`face funda dentro do aro (${q})`, { rimStyle: "lip", faceRecess: 70, et: 11, meshQuality: q, ...Wheel.QUALITY[q] }, shapes);
  const P = res.barrel.pos, d = res.dims, rIn = d.R - Wheel.DEFAULTS.wall;
  let minR = 1e9, lipFront = 0, lipBack = 0;
  for (let i = 0; i < P.length; i += 3) { const z = P[i + 2]; if (z <= -70 + 0.01 && z >= -70 - 22 - 0.01) minR = Math.min(minR, Math.hypot(P[i], P[i + 1])); }
  for (let t = 0; t < res.barrel.tris.length / 3; t++) {
    let x = 0, y = 0, z = 0;
    for (let k = 0; k < 3; k++) { const v = res.barrel.tris[3 * t + k]; x += P[3 * v] / 3; y += P[3 * v + 1] / 3; z += P[3 * v + 2] / 3; }
    if (Math.hypot(x, y) < rIn + 0.5) { if (z > -70) lipFront += res.barrel.mat[t] === 2; else lipBack += res.barrel.mat[t] === 2; }
  }
  const big = Wheel.build({ rimStyle: "lip", faceRecess: 400 }, shapes);
  const ok = minR > d.Rface - 1.5 && lipFront > 0 && lipBack === 0 && Math.abs(d.D) < 1 && big.warnings.some(w => w.id === "recess") && big.dims.recess < 400;
  console.log(`${ok ? "ok  " : "FALHA"} face funda: menor raio da tala na faixa da face ${minR.toFixed(1)} (face ${d.Rface.toFixed(1)}), Lip na frente ${lipFront} / atrás ${lipBack}, recuo 400 → ${big.dims.recess.toFixed(0)}`);
  if (!ok) fails++;
}
// repetir em menos raios: 12 janelas + 3 raios grossos por cima (camada 1) + 1 forma única
{
  const P = (r, g) => ({ x: r * Math.cos((g * Math.PI) / 180), y: r * Math.sin((g * Math.PI) / 180) });
  const a = (105 * Math.PI) / 180, u = [Math.cos(a), Math.sin(a)], nn = [-u[1], u[0]], bar = (r0, r1, w) => [[r0, -w], [r1, -w], [r1, w], [r0, w]].map(([r, s]) => ({ x: u[0] * r + nn[0] * s, y: u[1] * r + nn[1] * s }));
  const win = { id: "w", name: "janela", type: "hole", height: 0, chamfer: 2, nodes: [P(92, 99), P(92, 111), P(200, 109.5), P(200, 100.5)] };
  const thick = { id: "g", name: "grosso", type: "relief", height: 3, chamfer: 2.5, layer: 1, rep: 3, nodes: bar(70, 220, 22) };
  const one = { id: "u", name: "logo", type: "relief", height: -1.5, chamfer: 0.5, layer: 2, rep: 1, nodes: bar(120, 170, 6) };
  for (const q of ["game", "high"]) {
    const res = check(`repetir em menos raios (${q})`, { spokes: 12, meshQuality: q, ...Wheel.QUALITY[q] }, [win, thick, one]);
    const c = (sh) => Wheel.copyCount({ spokes: 12 }, sh);
    // sem o raio grosso a face tem 12 janelas; com ele, 3 viram pedaços menores. A forma única fica 1 vez.
    const ok = c(win) === 12 && c(thick) === 3 && c(one) === 1 && c({ rep: "" }) === 12 && !res.warnings.some(w => !w.soft);
    console.log(`${ok ? "ok  " : "FALHA"} cópias por forma: janela ${c(win)}, grosso ${c(thick)}, único ${c(one)}`);
    if (!ok) fails++;
  }
}
// perfil com âncoras de Bézier: ponto suave (alças alinhadas) não vira quina; malha fecha; alça em pé é limitada
{
  const prof = { pts: [{ u: 0, z: -10 }, { u: 0.45, z: 6, hi: [-0.15, -4], ho: [0.18, 4.8] }, { u: 1, z: 0, hi: [-0.2, 3] }], segs: [{}, {}] };
  const C = Wheel.profileCurves({ faceProfile: "drawn", profile: prof }), P = C.norm({ faceProfile: "drawn", profile: prof });
  const sl = (u) => C.eval(P, u)[1], jump = Math.abs(Math.atan(sl(0.45 - 1e-6) / 200) - Math.atan(sl(0.45 + 1e-6) / 200)) * 180 / Math.PI;
  const steep = C.norm({ faceProfile: "drawn", profile: { pts: [{ u: 0, z: 0, ho: [0, 30] }, { u: 1, z: 0 }], segs: [{}] } });
  const ok1 = P.segs.every(s => s.cub) && jump < 0.2 && steep.segs[0].cub[1] > 0.09;
  for (const q of ["game", "high"]) check(`perfil com âncoras de Bézier (${q})`, { faceProfile: "drawn", profile: prof, meshQuality: q, ...Wheel.QUALITY[q] }, shapes);
  console.log(`${ok1 ? "ok  " : "FALHA"} âncora suave sem quina (salto ${jump.toFixed(3)}°), alça em pé limitada (u ${steep.segs[0].cub[1].toFixed(2)})`);
  if (!ok1) fails++;
}
// miniatura embutida no FBX: nó Video "thumb_..." com os bytes em Content
require("../js/meshout.js"); require("../js/fbx.js");
{
  const r = Wheel.build({}, sample.shapes());
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 1, 2, 3, 4]);
  const f = Buffer.from(globalThis.WS.FBX.toFBX([{ mesh: r.face }], 32, { name: "Rim", thumb: { name: "thumb_teste.png", png } }));
  const ok = f.indexOf(Buffer.from("thumb_teste.png\u0000\u0001Video")) > 0 && f.indexOf(Buffer.from(png)) > 0 && f.indexOf(Buffer.from("Content")) > 0;
  console.log(`${ok ? "ok  " : "FALHA"} miniatura embutida no FBX`);
  if (!ok) fails++;
}
// relevo simples dentro da faixa do chanfro de um furo avançado (roda GWM): fica na rampa, malha fechada
{
  const band = [{"id":"f3","name":"Forma 3","type":"hole","height":0,"chamfer":2,"nodes":[{"x":104.83,"y":78.36,"ix":7.86,"iy":5.76,"ox":-9.73,"oy":-7.13},{"x":71.81,"y":41.71,"ix":5.26,"iy":11.21,"ox":-3.18,"oy":-6.78},{"x":84.63,"y":1.79,"ix":-4.1,"iy":1.9,"ox":11.24,"oy":-5.21},{"x":131.86,"y":-10.39,"ix":-11.27,"iy":0.2,"ox":10.29,"oy":-0.19},{"x":183.26,"y":8.19,"ix":-10.8,"iy":-7.01,"ox":3.73,"oy":2.42},{"x":159.21,"y":91.87,"ix":16.48,"iy":-13.02,"ox":-3.57,"oy":2.82}],"outerNodes":[{"x":33.39,"y":24.8,"ix":-3.39,"iy":-3.35,"ox":12.5,"oy":12.32},{"x":102.5,"y":88.86,"ix":-11.85,"iy":-5.87,"ox":10.56,"oy":5.23},{"x":189.06,"y":105.96,"ix":-8.79,"iy":5.96,"ox":14.63,"oy":-9.92},{"x":217.36,"y":16,"ix":5.18,"iy":10.83,"ox":-5.11,"oy":-10.68},{"x":134.26,"y":-19.78,"ix":28.31,"iy":1.54,"ox":-18.39,"oy":-1},{"x":43.52,"y":-5.41,"ix":10.83,"iy":-1.95,"ox":-8.65,"oy":1.56}],"chamferDepth":24,"adv":true,"join":false,"avoidLugs":false,"rep":null,"paint":null,"paintWalls":null,"paintInside":null},{"id":"f8","name":"Forma 8","type":"relief","height":4,"chamfer":2,"nodes":[{"x":191.97,"y":15.98,"ix":-2.96,"iy":0.15,"ox":2.96,"oy":-0.15},{"x":206.68,"y":17.66,"ix":-2.91,"iy":-0.69,"ox":2.91,"oy":0.69},{"x":209.46,"y":20.1,"ix":0,"iy":0,"ox":0,"oy":0},{"x":209.29,"y":24.73,"ix":0,"iy":0,"ox":0,"oy":0},{"x":205.81,"y":27.1,"ix":2.96,"iy":-0.13,"ox":-2.96,"oy":0.13},{"x":191.51,"y":25.54,"ix":2.87,"iy":0.69,"ox":-2.87,"oy":-0.69},{"x":188.62,"y":22.93,"ix":0,"iy":0,"ox":0,"oy":0},{"x":188.85,"y":17.95,"ix":0,"iy":0,"ox":0,"oy":0}],"adv":false,"layer":1,"fit":true,"join":false,"flatBase":true,"flatBaseH":-3.5,"flat":false}];
  for (const q of ["game", "high"]) {
    const P = Object.assign({ spokes: 5, pcd: 104, lugD: 25, boreD: 65, meshQuality: q }, Wheel.QUALITY[q]);
    const r = check(`relevo na faixa do furo avançado (${q})`, P, band);
    if (r.warnings.some(w => /ignorad/i.test(w.text))) { fails++; console.log("FAIL: o relevo na faixa não deveria ser ignorado"); }
    // sem "Encaixar" o topo segue a roda (alto); com ele, acompanha a rampa da faixa (mais fundo)
    const topZ = (res) => { let z = -1e9; const P = res.face.pos; for (let i = 0; i < P.length; i += 3) if (P[i] > 193 && P[i] < 205 && P[i + 1] > 19 && P[i + 1] < 24) z = Math.max(z, P[i + 2]); return z; };
    const zFit = topZ(r), zFree = topZ(check(`relevo na faixa sem encaixar (${q})`, P, band.map(s => s.id === "f8" ? { ...s, fit: false } : s)));
    if (!(zFree > zFit + 3)) { fails++; console.log("FAIL: sem encaixar o topo deveria seguir a roda, não a rampa", zFree, zFit); }
    // dentro do furo (vermelho): ignorado com aviso
    const inHole = band.map(s => s.id === "f8" ? { ...s, nodes: s.nodes.map(n => ({ ...n, x: n.x - 70, y: n.y + 20 })) } : s);
    const r2 = check(`relevo solto dentro do furo avançado (${q})`, P, inHole);
    if (!r2.warnings.some(w => /solta dentro do furo/.test(w.text))) { fails++; console.log("FAIL: relevo dentro do furo deveria avisar"); }
  }
}
console.log(fails ? `FALHAS: ${fails}` : "TUDO OK");
process.exit(fails ? 1 : 0);
