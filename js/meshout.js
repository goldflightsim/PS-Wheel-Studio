// Normais por canto (com ângulo de quebra) e exportação OBJ.
(function (root) {
  "use strict";

  // Retorna arrays "soltos" (3 vértices por triângulo) com normais suaves só entre faces
  // com diferença de ângulo menor que creaseDeg; acima disso a quina fica marcada.
  function cornerData(mesh, creaseDeg) {
    const P = mesh.pos, T = mesh.tris, nt = T.length / 3;
    const fn = new Float64Array(nt * 3), fa = new Float64Array(nt);
    const byVert = new Map();
    for (let t = 0; t < nt; t++) {
      const a = 3 * T[3 * t], b = 3 * T[3 * t + 1], c = 3 * T[3 * t + 2];
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
      const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz);
      fa[t] = l / 2;
      if (l > 0) { nx /= l; ny /= l; nz /= l; }
      fn[3 * t] = nx; fn[3 * t + 1] = ny; fn[3 * t + 2] = nz;
      for (let k = 0; k < 3; k++) {
        const v = T[3 * t + k];
        let list = byVert.get(v);
        if (!list) byVert.set(v, (list = []));
        list.push(t);
      }
    }
    const cosC = Math.cos((creaseDeg * Math.PI) / 180);
    const pos = new Float32Array(nt * 9), nor = new Float32Array(nt * 9);
    for (let t = 0; t < nt; t++) {
      for (let k = 0; k < 3; k++) {
        const v = T[3 * t + k], o = 9 * t + 3 * k;
        pos[o] = P[3 * v]; pos[o + 1] = P[3 * v + 1]; pos[o + 2] = P[3 * v + 2];
        // superfícies da face têm normal exata calculada na geração: usa ela quando o triângulo
        // pertence àquela superfície (paredes e chanfros ficam com a normal calculada aqui)
        // só triângulos que pertencem à superfície (não as paredes de chanfro, mesmo quando são
        // quase planas) usam a normal exata; sem a marcação (malhas antigas) vale o teste de ângulo
        // normal própria deste canto de triângulo (canto vivo da faixa de chanfro)
        const cn = mesh.cnrm && mesh.cnrm.get(3 * t + k);
        if (cn) {
          const sg = fn[3 * t] * cn[0] + fn[3 * t + 1] * cn[1] + fn[3 * t + 2] * cn[2] < 0 ? -1 : 1;
          nor[o] = cn[0] * sg; nor[o + 1] = cn[1] * sg; nor[o + 2] = cn[2] * sg;
          continue;
        }
        const grp = mesh.grp && mesh.grp.length ? mesh.grp : null;
        const gn = grp && mesh.gnrm && mesh.gnrm.get(grp[t] + ":" + v);
        if (gn) {
          const sg = fn[3 * t] * gn[0] + fn[3 * t + 1] * gn[1] + fn[3 * t + 2] * gn[2] < 0 ? -1 : 1;
          nor[o] = gn[0] * sg; nor[o + 1] = gn[1] * sg; nor[o + 2] = gn[2] * sg;
          continue;
        }
        const ex = mesh.nrm && mesh.nrm.get(v);
        if (ex && (!grp || mesh.surf[t])) {
          const dd = fn[3 * t] * ex[0] + fn[3 * t + 1] * ex[1] + fn[3 * t + 2] * ex[2];
          if (Math.abs(dd) > (grp ? 0.5 : 0.9)) {
            const sgn = dd < 0 ? -1 : 1;
            nor[o] = ex[0] * sgn; nor[o + 1] = ex[1] * sgn; nor[o + 2] = ex[2] * sgn;
            continue;
          }
        }
        let sx = 0, sy = 0, sz = 0;
        for (const u of byVert.get(v)) {
          if (grp && grp[u] !== grp[t]) continue;
          const d = fn[3 * t] * fn[3 * u] + fn[3 * t + 1] * fn[3 * u + 1] + fn[3 * t + 2] * fn[3 * u + 2];
          if (d >= cosC) { const w = fa[u] + 1e-9; sx += fn[3 * u] * w; sy += fn[3 * u + 1] * w; sz += fn[3 * u + 2] * w; }
        }
        const l = Math.hypot(sx, sy, sz) || 1;
        nor[o] = sx / l; nor[o + 1] = sy / l; nor[o + 2] = sz / l;
      }
    }
    return { pos, nor, count: nt * 3 };
  }

  // OBJ em metros. Eixos: x direita, y cima, z para fora da face. O importador padrão do Blender
  // (Forward -Z, Up Y) deixa a roda de frente na vista frontal (eixo da roda = Y do Blender).
  function toOBJ(parts, creaseDeg) {
    const lines = ["# PS Wheel Studio", "# unidades: metros"];
    let vBase = 1, nBase = 1;
    for (const { name, mesh } of parts) {
      const d = cornerData(mesh, creaseDeg);
      const P = mesh.pos, T = mesh.tris;
      lines.push(`o ${name}`);
      for (let i = 0; i < P.length; i += 3) lines.push(`v ${(P[i] / 1000).toFixed(6)} ${(P[i + 1] / 1000).toFixed(6)} ${(P[i + 2] / 1000).toFixed(6)}`);
      // normais: deduplicadas por valor
      const nIndex = new Map(), nList = [], cornerN = new Int32Array(d.count);
      for (let c = 0; c < d.count; c++) {
        const key = `${d.nor[3 * c].toFixed(4)} ${d.nor[3 * c + 1].toFixed(4)} ${d.nor[3 * c + 2].toFixed(4)}`;
        let id = nIndex.get(key);
        if (id === undefined) { id = nList.length; nIndex.set(key, id); nList.push(key); }
        cornerN[c] = id;
      }
      for (const k of nList) lines.push(`vn ${k}`);
      lines.push("s off");
      // faces agrupadas por slot de pintura (usemtl Primary / Secondary / Lip / Bolts / CenterCap)
      const slots = (root.WS.Wheel && root.WS.Wheel.SLOTS) || ["Primary", "Secondary", "Lip", "Bolts", "CenterCap"];
      const nt = T.length / 3, hasMat = mesh.mat && mesh.mat.length === nt;
      for (let k = 0; k < slots.length; k++) {
        let started = false;
        for (let tt = 0; tt < nt; tt++) {
          if ((hasMat ? mesh.mat[tt] : 0) !== k) continue;
          if (!started) { lines.push(`usemtl ${slots[k]}`); started = true; }
          const t = 3 * tt;
          const f = [0, 1, 2].map(q => `${T[t + q] + vBase}//${cornerN[t + q] + nBase}`);
          lines.push(`f ${f.join(" ")}`);
        }
      }
      vBase += P.length / 3;
      nBase += nList.length;
    }
    return lines.join("\n") + "\n";
  }

  root.WS = root.WS || {};
  // separa uma malha por slot de pintura (mesmos vértices; só os triângulos daquele slot)
  function splitByMat(mesh) {
    const out = new Map(), nt = mesh.tris.length / 3, hasMat = mesh.mat && mesh.mat.length === nt;
    for (let t = 0; t < nt; t++) {
      const k = hasMat ? mesh.mat[t] : 0;
      let s = out.get(k);
      if (!s) out.set(k, (s = { pos: mesh.pos, nrm: mesh.nrm, gnrm: mesh.gnrm, cnrm: new Map(), tris: [], grp: [], surf: [], mat: [] }));
      if (mesh.cnrm) for (let c = 0; c < 3; c++) { const n = mesh.cnrm.get(3 * t + c); if (n) s.cnrm.set(s.tris.length + c, n); }
      s.tris.push(mesh.tris[3 * t], mesh.tris[3 * t + 1], mesh.tris[3 * t + 2]);
      if (mesh.grp && mesh.grp.length) { s.grp.push(mesh.grp[t]); s.surf.push(mesh.surf[t]); }
      s.mat.push(k);
    }
    return out;
  }

  root.WS.MeshOut = { cornerData, toOBJ, splitByMat };
})(typeof window !== "undefined" ? window : globalThis);
