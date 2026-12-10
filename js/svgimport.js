// Importação de SVG: lê os contornos fechados de um arquivo SVG e devolve cada um como lista de nós da caneta
// ({x, y, ix, iy, ox, oy}: ponto + alça de entrada/saída, curvas cúbicas). Sem biblioteca.
// Aceita path (M L H V C S Q T A Z, absolutos e relativos), rect (com cantos redondos), circle, ellipse, polygon,
// polyline fechada; transform em qualquer nível (matrix, translate, scale, rotate, skewX, skewY).
// Coordenadas no sistema do SVG (y para BAIXO); quem importa vira e escala (main.js).
(function (root) {
  "use strict";

  // ------------------------------------------------------------ atributo d → subcaminhos cúbicos
  // subcaminho = { start: [x, y], segs: [[c1x, c1y, c2x, c2y, x, y], ...], closed }
  function parseD(d) {
    d = String(d || "");
    const n = d.length, subs = [];
    let i = 0, cur = null, x = 0, y = 0, sx = 0, sy = 0, prevCmd = "", pcx = 0, pcy = 0, pqx = 0, pqy = 0;
    const ws = () => { while (i < n && /[\s,]/.test(d[i])) i++; };
    const num = () => {
      ws();
      const m = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/.exec(d.slice(i, i + 64));
      if (!m) throw new Error("número esperado em " + i);
      i += m[0].length;
      return +m[0];
    };
    const flag = () => { ws(); const c = d[i]; if (c !== "0" && c !== "1") throw new Error("flag esperada em " + i); i++; return c === "1"; };
    const seg = (c1x, c1y, c2x, c2y, ex, ey) => {
      if (!cur) { cur = { start: [x, y], segs: [], closed: false }; subs.push(cur); }
      cur.segs.push([c1x, c1y, c2x, c2y, ex, ey]);
      x = ex; y = ey;
    };
    const line = (ex, ey) => seg(x, y, ex, ey, ex, ey);
    while (true) {
      ws();
      if (i >= n) break;
      let c = d[i];
      if (/[A-Za-z]/.test(c)) i++;
      else if (prevCmd && prevCmd !== "Z" && prevCmd !== "z") c = prevCmd === "M" ? "L" : prevCmd === "m" ? "l" : prevCmd; // repetição implícita
      else throw new Error("comando esperado em " + i);
      const rel = c === c.toLowerCase(), C = c.toUpperCase();
      const ox = rel ? x : 0, oy = rel ? y : 0;
      let lastQ = false;
      switch (C) {
        case "M": {
          const nx = num() + ox, ny = num() + oy;
          x = nx; y = ny; sx = nx; sy = ny;
          cur = { start: [x, y], segs: [], closed: false }; subs.push(cur);
          break;
        }
        case "L": line(num() + ox, num() + oy); break;
        case "H": line(num() + (rel ? x : 0), y); break;
        case "V": line(x, num() + (rel ? y : 0)); break;
        case "C": {
          const a = num() + ox, b = num() + oy, e = num() + ox, f = num() + oy, g = num() + ox, h = num() + oy;
          seg(a, b, e, f, g, h); pcx = e; pcy = f; break;
        }
        case "S": {
          const wasC = /[CcSs]/.test(prevCmd);
          const a = wasC ? 2 * x - pcx : x, b = wasC ? 2 * y - pcy : y;
          const e = num() + ox, f = num() + oy, g = num() + ox, h = num() + oy;
          seg(a, b, e, f, g, h); pcx = e; pcy = f; break;
        }
        case "Q": case "T": {
          let qx, qy;
          if (C === "Q") { qx = num() + ox; qy = num() + oy; }
          else { const wasQ = /[QqTt]/.test(prevCmd); qx = wasQ ? 2 * x - pqx : x; qy = wasQ ? 2 * y - pqy : y; }
          const ex = num() + ox, ey = num() + oy;
          seg(x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), ex + (2 / 3) * (qx - ex), ey + (2 / 3) * (qy - ey), ex, ey);
          pqx = qx; pqy = qy; lastQ = true; break;
        }
        case "A": {
          const rx = num(), ry = num(), rot = num(), large = flag(), sweep = flag();
          const ex = num() + ox, ey = num() + oy;
          for (const s of arcToCubics(x, y, rx, ry, rot, large, sweep, ex, ey)) seg(s[0], s[1], s[2], s[3], s[4], s[5]);
          x = ex; y = ey;
          break;
        }
        case "Z": {
          if (cur) {
            if (Math.hypot(x - sx, y - sy) > 1e-9) line(sx, sy);
            cur.closed = true;
          }
          x = sx; y = sy; cur = null;
          break;
        }
        default: throw new Error("comando desconhecido " + c);
      }
      if (!lastQ && C !== "Q" && C !== "T") { pqx = x; pqy = y; }
      prevCmd = c;
    }
    return subs.filter(s => s.segs.length);
  }

  // arco elíptico do SVG → cúbicas de no máximo 90° (SVG 1.1, apêndice F.6.5)
  function arcToCubics(x1, y1, rx, ry, phiDeg, large, sweep, x2, y2) {
    if ((x1 === x2 && y1 === y2)) return [];
    rx = Math.abs(rx); ry = Math.abs(ry);
    if (!rx || !ry) return [[x1, y1, x2, y2, x2, y2]];
    const phi = (phiDeg * Math.PI) / 180, cp = Math.cos(phi), sp = Math.sin(phi);
    const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
    const x1p = cp * dx + sp * dy, y1p = -sp * dx + cp * dy;
    const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
    if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
    const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
    const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
    let co = Math.sqrt(Math.max(0, num / den));
    if (large === sweep) co = -co;
    const cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx;
    const cx = cp * cxp - sp * cyp + (x1 + x2) / 2, cy = sp * cxp + cp * cyp + (y1 + y2) / 2;
    const ang = (ux, uy, vx, vy) => { const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); return a; };
    const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
    let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
    if (!sweep && dt > 0) dt -= 2 * Math.PI;
    if (sweep && dt < 0) dt += 2 * Math.PI;
    const nSeg = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9));
    const h = dt / nSeg, k = (4 / 3) * Math.tan(h / 4);
    const P = (t) => [cx + rx * Math.cos(t) * cp - ry * Math.sin(t) * sp, cy + rx * Math.cos(t) * sp + ry * Math.sin(t) * cp];
    const D = (t) => [-rx * Math.sin(t) * cp - ry * Math.cos(t) * sp, -rx * Math.sin(t) * sp + ry * Math.cos(t) * cp];
    const out = [];
    for (let j = 0; j < nSeg; j++) {
      const a = t1 + j * h, b = a + h, pa = P(a), pb = P(b), da = D(a), db = D(b);
      const end = j === nSeg - 1 ? [x2, y2] : pb;
      out.push([pa[0] + k * da[0], pa[1] + k * da[1], end[0] - k * db[0], end[1] - k * db[1], end[0], end[1]]);
    }
    return out;
  }

  // ------------------------------------------------------------ matrizes [a b c d e f] (como no SVG)
  const IDM = [1, 0, 0, 1, 0, 0];
  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  function parseTransform(t) {
    let m = IDM.slice();
    const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
    let r;
    while ((r = re.exec(String(t || "")))) {
      const v = (r[2].match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || []).map(Number);
      let k = IDM;
      if (r[1] === "matrix" && v.length >= 6) k = v.slice(0, 6);
      else if (r[1] === "translate") k = [1, 0, 0, 1, v[0] || 0, v[1] || 0];
      else if (r[1] === "scale") k = [v[0], 0, 0, v.length > 1 ? v[1] : v[0], 0, 0];
      else if (r[1] === "rotate") {
        const a = ((v[0] || 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
        k = [c, s, -s, c, 0, 0];
        if (v.length >= 3) k = mul(mul([1, 0, 0, 1, v[1], v[2]], k), [1, 0, 0, 1, -v[1], -v[2]]);
      } else if (r[1] === "skewX") k = [1, 0, Math.tan(((v[0] || 0) * Math.PI) / 180), 1, 0, 0];
      else if (r[1] === "skewY") k = [1, Math.tan(((v[0] || 0) * Math.PI) / 180), 0, 1, 0, 0];
      m = mul(m, k);
    }
    return m;
  }
  const ap = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

  // subcaminho cúbico (já transformado) → nós da caneta
  function toNodes(sub, closeTol) {
    let segs = sub.segs;
    const nodes = [{ x: sub.start[0], y: sub.start[1], ix: 0, iy: 0, ox: 0, oy: 0 }];
    for (const s of segs) {
      const a = nodes[nodes.length - 1];
      // segmento de comprimento zero: ignora
      if (Math.hypot(s[4] - a.x, s[5] - a.y) < 1e-9 && Math.hypot(s[0] - a.x, s[1] - a.y) < 1e-9 && Math.hypot(s[2] - a.x, s[3] - a.y) < 1e-9) continue;
      a.ox = s[0] - a.x; a.oy = s[1] - a.y;
      nodes.push({ x: s[4], y: s[5], ix: s[2] - s[4], iy: s[3] - s[5], ox: 0, oy: 0 });
    }
    const f = nodes[0], l = nodes[nodes.length - 1];
    let closed = sub.closed;
    if (!closed && nodes.length > 2 && Math.hypot(l.x - f.x, l.y - f.y) <= closeTol) closed = true;
    if (!closed) return null;
    if (nodes.length > 1 && Math.hypot(l.x - f.x, l.y - f.y) <= Math.max(1e-9, closeTol)) { f.ix = l.ix; f.iy = l.iy; nodes.pop(); }
    // números limpos (o SVG traz muitas casas)
    for (const q of nodes) for (const k of ["x", "y", "ix", "iy", "ox", "oy"]) { q[k] = Math.round(q[k] * 1e6) / 1e6; }
    return nodes.length >= 3 ? nodes : null;
  }

  // forma básica → atributo d
  function shapeToD(el) {
    const g = (k) => parseFloat(el.getAttribute(k)) || 0;
    const tag = el.tagName.toLowerCase().replace(/^.*:/, "");
    if (tag === "path") return el.getAttribute("d");
    if (tag === "rect") {
      const x = g("x"), y = g("y"), w = g("width"), h = g("height");
      if (!(w > 0 && h > 0)) return null;
      let rx = el.hasAttribute("rx") ? g("rx") : null, ry = el.hasAttribute("ry") ? g("ry") : null;
      if (rx == null) rx = ry || 0; if (ry == null) ry = rx || 0;
      rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
      if (!rx || !ry) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
      return `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`;
    }
    if (tag === "circle" || tag === "ellipse") {
      const cx = g("cx"), cy = g("cy"), rx = tag === "circle" ? g("r") : g("rx"), ry = tag === "circle" ? g("r") : g("ry");
      if (!(rx > 0 && ry > 0)) return null;
      return `M${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx} ${cy + ry}A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}A${rx} ${ry} 0 0 1 ${cx} ${cy - ry}A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}Z`;
    }
    if (tag === "polygon" || tag === "polyline") {
      const v = (el.getAttribute("points") || "").match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || [];
      if (v.length < 6) return null;
      let d = `M${v[0]} ${v[1]}`;
      for (let i = 2; i + 1 < v.length; i += 2) d += `L${v[i]} ${v[i + 1]}`;
      return d + (tag === "polygon" ? "Z" : "");
    }
    return null;
  }

  const SKIP = new Set(["defs", "clippath", "mask", "symbol", "marker", "pattern", "lineargradient", "radialgradient", "filter", "style", "script", "title", "desc", "metadata", "text"]);
  // texto do arquivo → { paths: [nós...], open: n contornos abertos ignorados, total }
  function parse(text) {
    const doc = new DOMParser().parseFromString(text, "image/svg+xml");
    const svg = doc.documentElement;
    if (!svg || svg.nodeName.toLowerCase().replace(/^.*:/, "") !== "svg" || doc.getElementsByTagName("parsererror").length) throw new Error("O arquivo não é um SVG válido.");
    const out = [];
    let open = 0, total = 0, bad = 0;
    const raw = [];
    const walk = (el, m) => {
      const tag = el.nodeName.toLowerCase().replace(/^.*:/, "");
      if (SKIP.has(tag)) return;
      if (el.getAttribute && (el.getAttribute("display") === "none" || /display\s*:\s*none/.test(el.getAttribute("style") || ""))) return;
      const mm = el !== svg && el.getAttribute && el.getAttribute("transform") ? mul(m, parseTransform(el.getAttribute("transform"))) : m;
      const d = el.getAttribute ? shapeToD(el) : null;
      if (d) {
        let subs;
        try { subs = parseD(d); } catch (e) { bad++; subs = []; }
        for (const s of subs) {
          total++;
          const t = { start: ap(mm, s.start[0], s.start[1]), segs: s.segs.map(q => { const a = ap(mm, q[0], q[1]), b = ap(mm, q[2], q[3]), c = ap(mm, q[4], q[5]); return [a[0], a[1], b[0], b[1], c[0], c[1]]; }), closed: s.closed };
          raw.push(t);
        }
      }
      for (const ch of Array.from(el.children || [])) walk(ch, mm);
    };
    walk(svg, IDM);
    // tolerância para fechar um contorno "quase fechado": 0,2% do tamanho do desenho
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of raw) for (const q of [s.start].concat(s.segs.map(g => [g[4], g[5]]))) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
    const tol = 0.002 * Math.hypot(x1 - x0, y1 - y0) || 1e-6;
    for (const s of raw) { const nd = toNodes(s, tol); if (nd) out.push(nd); else open++; }
    return { paths: out, open, total, bad };
  }

  root.WS = root.WS || {};
  root.WS.SvgImport = { parse, parseD, arcToCubics, parseTransform, toNodes };
})(typeof window !== "undefined" ? window : globalThis);
