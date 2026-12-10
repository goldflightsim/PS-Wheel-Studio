// Exportação FBX binária (7.4), sem bibliotecas. Mesmo formato que Blender / 3ds Max gravam,
// aceito pelo importador do Unreal (Automation Workshop Tools).
// Unidades: centímetros (UnitScaleFactor 1). Eixos: Y para cima, Z para frente (padrão FBX).
// Com os eixos do app (x direita, y cima, z para fora da face), o eixo da roda fica em Z do FBX.
(function (root) {
  "use strict";
  const VERSION = 7400;
  const HEAD = "Kaydara FBX Binary  \x00\x1a\x00";
  // valores fixos que o próprio exportador do Blender usa (o FileId/CreationTime casam com o rodapé)
  const FILE_ID = [0x28, 0xb3, 0x2a, 0xeb, 0xb6, 0x24, 0xcc, 0xc2, 0xbf, 0xc8, 0xb0, 0x2a, 0xa9, 0x2b, 0xfc, 0xf1];
  const FOOT_ID = [0xfa, 0xbc, 0xab, 0x09, 0xd0, 0xc8, 0xd4, 0x66, 0xb1, 0x76, 0xfb, 0x83, 0x1c, 0xf7, 0x26, 0x7e];
  const FOOT_MAGIC = [0xf8, 0x5a, 0x8c, 0x6a, 0xde, 0xf5, 0xd9, 0x7e, 0xec, 0xe9, 0x0c, 0xe3, 0x75, 0x8f, 0x29, 0x0b];

  // ---- valores tipados ----
  const I = v => ({ t: "I", v }), L = v => ({ t: "L", v }), D = v => ({ t: "D", v }), C = v => ({ t: "C", v });
  const S = v => ({ t: "S", v }), R = v => ({ t: "R", v });
  const Ad = v => ({ t: "d", v }), Ai = v => ({ t: "i", v });
  const N = (name, props, children) => ({ name, props: (props || []).map(p => (typeof p === "string" ? S(p) : typeof p === "number" ? I(p) : p)), children: children || [] });
  const nameClass = (name, cls) => S(name + "\x00\x01" + cls);

  // linha de Properties70
  const P = (name, type, type2, flags, ...vals) => N("P", [S(name), S(type), S(type2), S(flags), ...vals]);

  // ---- escrita ----
  function Writer() {
    let buf = new Uint8Array(1 << 20), dv = new DataView(buf.buffer), n = 0;
    const need = k => {
      if (n + k <= buf.length) return;
      let sz = buf.length * 2; while (sz < n + k) sz *= 2;
      const nb = new Uint8Array(sz); nb.set(buf); buf = nb; dv = new DataView(buf.buffer);
    };
    return {
      get pos() { return n; },
      u8(v) { need(1); buf[n++] = v; },
      u32(v) { need(4); dv.setUint32(n, v, true); n += 4; },
      i32(v) { need(4); dv.setInt32(n, v, true); n += 4; },
      i64(v) { need(8); dv.setBigInt64(n, BigInt(v), true); n += 8; },
      f64(v) { need(8); dv.setFloat64(n, v, true); n += 8; },
      bytes(a) { need(a.length); buf.set(a, n); n += a.length; },
      zeros(k) { need(k); buf.fill(0, n, n + k); n += k; },
      patch32(at, v) { dv.setUint32(at, v, true); },
      result() { return buf.slice(0, n); },
    };
  }
  const latin1 = s => { const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; };
  const utf8 = s => (typeof TextEncoder !== "undefined" ? new TextEncoder().encode(s) : Uint8Array.from(Buffer.from(s, "utf8")));

  function writeProp(w, p) {
    w.u8(p.t.charCodeAt(0));
    switch (p.t) {
      case "I": w.i32(p.v); break;
      case "L": w.i64(p.v); break;
      case "D": w.f64(p.v); break;
      case "C": w.u8(p.v ? 1 : 0); break;
      case "S": { const b = utf8(p.v); w.u32(b.length); w.bytes(b); break; }
      case "R": w.u32(p.v.length); w.bytes(p.v); break;
      case "d": w.u32(p.v.length); w.u32(0); w.u32(p.v.length * 8); for (const x of p.v) w.f64(x); break;
      case "i": w.u32(p.v.length); w.u32(0); w.u32(p.v.length * 4); for (const x of p.v) w.i32(x); break;
      default: throw new Error("tipo FBX " + p.t);
    }
  }

  function writeNode(w, node) {
    const start = w.pos;
    w.u32(0); w.u32(node.props.length); w.u32(0);
    const nm = latin1(node.name); w.u8(nm.length); w.bytes(nm);
    const ps = w.pos;
    for (const p of node.props) writeProp(w, p);
    w.patch32(start + 8, w.pos - ps);
    for (const c of node.children) writeNode(w, c);
    // lista aninhada termina com registro nulo; nós sem propriedades também levam (como o SDK)
    if (node.children.length || !node.props.length) w.zeros(13);
    w.patch32(start, w.pos);
  }

  function serialize(nodes) {
    const w = Writer();
    w.bytes(latin1(HEAD)); w.u32(VERSION);
    for (const nd of nodes) writeNode(w, nd);
    w.zeros(13);
    w.bytes(FOOT_ID); w.zeros(4);
    const pad = ((w.pos + 15) & ~15) - w.pos;
    w.zeros(pad === 0 ? 16 : pad);
    w.u32(VERSION); w.zeros(120); w.bytes(FOOT_MAGIC);
    return w.result();
  }

  // ---- cena ----
  // Uma malha só ("name"), com um material por slot de pintura, na ordem de slots[]:
  // cada triângulo usa o slot de mesh.mat. É o formato de uma static mesh com vários materiais no Unreal.
  // parts: [{ mesh }]; slots: [{ name, color: [r,g,b] }]; creaseDeg: ângulo de quina das normais.
  function toFBX(parts, creaseDeg, opts) {
    const { cornerData } = root.WS.MeshOut;
    opts = opts || {};
    const slots = opts.slots || [{ name: "Primary", color: [0.8, 0.8, 0.8] }];
    const name = opts.name || "Rim";
    let nextId = 1000000;
    const objects = [], conns = [];
    let rMax = 1;
    for (const { mesh } of parts) for (let i = 0; i < mesh.pos.length; i += 3) rMax = Math.max(rMax, Math.hypot(mesh.pos[i], mesh.pos[i + 1]));

    // junta as partes numa malha só (normais por canto calculadas em cada parte)
    const Pm = [], T = [], norAll = [], matAll = [];
    for (const { mesh } of parts) {
      const base = Pm.length / 3, d = cornerData(mesh, creaseDeg), nt = mesh.tris.length / 3;
      for (const v of mesh.pos) Pm.push(v);
      for (const v of mesh.tris) T.push(v + base);
      for (let i = 0; i < d.count * 3; i++) norAll.push(d.nor[i]);
      for (let t = 0; t < nt; t++) matAll.push(mesh.mat && mesh.mat.length === nt ? Math.min(slots.length - 1, mesh.mat[t]) : 0);
    }
    {
      const nt = T.length / 3;
      const d = { nor: norAll, count: T.length };
      const geoId = nextId++, modelId = nextId++;

      const verts = new Array(Pm.length);
      for (let i = 0; i < Pm.length; i++) verts[i] = Pm[i] / 10; // mm -> cm
      const pvi = new Array(T.length);
      for (let t = 0; t < T.length; t += 3) { pvi[t] = T[t]; pvi[t + 1] = T[t + 1]; pvi[t + 2] = -T[t + 2] - 1; }
      const normals = new Array(d.count * 3);
      for (let i = 0; i < d.count * 3; i++) normals[i] = Math.round(d.nor[i] * 1e6) / 1e6;
      // UV: projeção frontal (vista da face), 0..1 cobrindo o diâmetro externo
      const uv = new Array(Pm.length / 3 * 2);
      for (let v = 0; v < Pm.length / 3; v++) {
        uv[2 * v] = 0.5 + Pm[3 * v] / (2 * rMax);
        uv[2 * v + 1] = 0.5 + Pm[3 * v + 1] / (2 * rMax);
      }

      objects.push(N("Geometry", [L(geoId), nameClass(name, "Geometry"), S("Mesh")], [
        N("Properties70"),
        N("GeometryVersion", [I(124)]),
        N("Vertices", [Ad(verts)]),
        N("PolygonVertexIndex", [Ai(pvi)]),
        N("LayerElementNormal", [I(0)], [
          N("Version", [I(101)]), N("Name", [S("")]),
          N("MappingInformationType", [S("ByPolygonVertex")]), N("ReferenceInformationType", [S("Direct")]),
          N("Normals", [Ad(normals)]),
        ]),
        N("LayerElementSmoothing", [I(0)], [
          N("Version", [I(102)]), N("Name", [S("")]),
          N("MappingInformationType", [S("ByPolygon")]), N("ReferenceInformationType", [S("Direct")]),
          N("Smoothing", [Ai(new Array(nt).fill(1))]),
        ]),
        N("LayerElementUV", [I(0)], [
          N("Version", [I(101)]), N("Name", [S("UVMap")]),
          N("MappingInformationType", [S("ByPolygonVertex")]), N("ReferenceInformationType", [S("IndexToDirect")]),
          N("UV", [Ad(uv)]), N("UVIndex", [Ai(Array.from(T))]),
        ]),
        N("LayerElementMaterial", [I(0)], [
          N("Version", [I(101)]), N("Name", [S("")]),
          N("MappingInformationType", [S("ByPolygon")]), N("ReferenceInformationType", [S("IndexToDirect")]),
          N("Materials", [Ai(matAll)]),
        ]),
        N("Layer", [I(0)], [
          N("Version", [I(100)]),
          ...["LayerElementNormal", "LayerElementSmoothing", "LayerElementUV", "LayerElementMaterial"].map(t =>
            N("LayerElement", [], [N("Type", [S(t)]), N("TypedIndex", [I(0)])])),
        ]),
      ]));
      objects.push(N("Model", [L(modelId), nameClass(name, "Model"), S("Mesh")], [
        N("Version", [I(232)]),
        N("Properties70", [], [
          P("DefaultAttributeIndex", "int", "Integer", "", I(0)),
          P("Lcl Translation", "Lcl Translation", "", "A", D(0), D(0), D(0)),
          P("Lcl Rotation", "Lcl Rotation", "", "A", D(0), D(0), D(0)),
          P("Lcl Scaling", "Lcl Scaling", "", "A", D(1), D(1), D(1)),
        ]),
        N("Shading", [C(true)]),
        N("Culling", [S("CullingOff")]),
      ]));
      conns.push(N("C", [S("OO"), L(modelId), L(0)]));
      conns.push(N("C", [S("OO"), L(geoId), L(modelId)]));
      // materiais na ordem dos slots (índice do material = índice do slot)
      for (const sl of slots) {
        const matId = nextId++, col = sl.color || [0.8, 0.8, 0.8];
        objects.push(N("Material", [L(matId), nameClass(sl.name, "Material"), S("")], [
          N("Version", [I(102)]),
          N("ShadingModel", [S("phong")]),
          N("MultiLayer", [I(0)]),
          N("Properties70", [], [
            P("DiffuseColor", "Color", "", "A", D(col[0]), D(col[1]), D(col[2])),
            P("SpecularColor", "Color", "", "A", D(0.5), D(0.5), D(0.5)),
            P("Shininess", "double", "Number", "", D(40)),
          ]),
        ]));
        conns.push(N("C", [S("OO"), L(matId), L(modelId)]));
      }
    }

    // miniatura embutida (opts.thumb = { name: "thumb_....png", png: Uint8Array }): objeto Video com os bytes do PNG
    // em Content, sem ligação com material (não muda a aparência). Quem importa acha pelo nome "thumb_".
    const thumb = opts.thumb && opts.thumb.png && opts.thumb.png.length ? opts.thumb : null;
    if (thumb) {
      const vid = nextId++;
      objects.push(N("Video", [L(vid), nameClass(thumb.name, "Video"), S("Clip")], [
        N("Type", [S("Clip")]),
        N("Properties70", [], [P("Path", "KString", "XRefUrl", "", S(thumb.name))]),
        N("UseMipMap", [I(0)]),
        N("Filename", [S(thumb.name)]),
        N("RelativeFilename", [S(thumb.name)]),
        N("Content", [R(thumb.png)]),
      ]));
    }

    const now = new Date();
    const header = N("FBXHeaderExtension", [], [
      N("FBXHeaderVersion", [I(1003)]),
      N("FBXVersion", [I(VERSION)]),
      N("EncryptionType", [I(0)]),
      N("CreationTimeStamp", [], [
        N("Version", [I(1000)]), N("Year", [I(now.getFullYear())]), N("Month", [I(now.getMonth() + 1)]),
        N("Day", [I(now.getDate())]), N("Hour", [I(now.getHours())]), N("Minute", [I(now.getMinutes())]),
        N("Second", [I(now.getSeconds())]), N("Millisecond", [I(0)]),
      ]),
      N("Creator", [S("PS Wheel Studio")]),
    ]);
    const n = 1;
    const nodes = [
      header,
      N("FileId", [R(Uint8Array.from(FILE_ID))]),
      N("CreationTime", [S("1970-01-01 10:00:00:000")]),
      N("Creator", [S("PS Wheel Studio")]),
      N("GlobalSettings", [], [
        N("Version", [I(1000)]),
        N("Properties70", [], [
          P("UpAxis", "int", "Integer", "", I(1)), P("UpAxisSign", "int", "Integer", "", I(1)),
          P("FrontAxis", "int", "Integer", "", I(2)), P("FrontAxisSign", "int", "Integer", "", I(1)),
          P("CoordAxis", "int", "Integer", "", I(0)), P("CoordAxisSign", "int", "Integer", "", I(1)),
          P("OriginalUpAxis", "int", "Integer", "", I(1)), P("OriginalUpAxisSign", "int", "Integer", "", I(1)),
          P("UnitScaleFactor", "double", "Number", "", D(1)), P("OriginalUnitScaleFactor", "double", "Number", "", D(1)),
        ]),
      ]),
      N("Documents", [], [
        N("Count", [I(1)]),
        N("Document", [L(999999), S("Scene"), S("Scene")], [
          N("Properties70", [], [P("SourceObject", "object", "", ""), P("ActiveAnimStackName", "KString", "", "", S(""))]),
          N("RootNode", [L(0)]),
        ]),
      ]),
      N("References"),
      N("Definitions", [], [
        N("Version", [I(100)]),
        N("Count", [I(1 + 2 * n + slots.length + (thumb ? 1 : 0))]),
        N("ObjectType", [S("GlobalSettings")], [N("Count", [I(1)])]),
        N("ObjectType", [S("Geometry")], [N("Count", [I(n)])]),
        N("ObjectType", [S("Model")], [N("Count", [I(n)])]),
        N("ObjectType", [S("Material")], [N("Count", [I(slots.length)])]),
        ...(thumb ? [N("ObjectType", [S("Video")], [N("Count", [I(1)])])] : []),
      ]),
      N("Objects", [], objects),
      N("Connections", [], conns),
      N("Takes", [], [N("Current", [S("")])]),
    ];
    return serialize(nodes);
  }

  root.WS = root.WS || {};
  root.WS.FBX = { toFBX };
})(typeof window !== "undefined" ? window : globalThis);
