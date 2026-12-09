// Visualizador 3D em WebGL puro: órbita (botão esquerdo), pan (direito/meio), zoom (roda).
(function (root) {
  "use strict";

  const VS = `
attribute vec3 aPos; attribute vec3 aNor;
uniform mat4 uProj, uView; varying vec3 vNor; varying vec3 vPos;
void main(){ vNor = aNor; vPos = aPos; gl_Position = uProj * uView * vec4(aPos, 1.0); }`;
  const FS = `
precision highp float;
varying vec3 vNor; varying vec3 vPos;
uniform vec3 uColor; uniform vec3 uEye; uniform float uSpec; uniform float uFlat;
void main(){
  vec3 n = normalize(vNor);
  if (uFlat > 0.5) { n = normalize(cross(dFdx(vPos), dFdy(vPos))); }
  vec3 v = normalize(uEye - vPos);
  if (dot(n, v) < 0.0) n = -n;
  vec3 L1 = normalize(vec3(0.5, 0.8, 0.9)), L2 = normalize(vec3(-0.7, -0.2, 0.6)), L3 = normalize(vec3(0.0, 0.3, -1.0));
  float d = max(dot(n, L1), 0.0) * 0.75 + max(dot(n, L2), 0.0) * 0.30 + max(dot(n, L3), 0.0) * 0.25;
  float s = pow(max(dot(n, normalize(L1 + v)), 0.0), 60.0) * uSpec + pow(max(dot(n, normalize(L2 + v)), 0.0), 30.0) * uSpec * 0.4;
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.25;
  vec3 c = uColor * (0.22 + d) + vec3(s) + vec3(rim);
  gl_FragColor = vec4(pow(c, vec3(1.0/1.15)), 1.0);
}`;
  const LVS = `attribute vec3 aPos; uniform mat4 uProj, uView; void main(){ gl_Position = uProj * uView * vec4(aPos, 1.0); }`;
  const LFS = `precision mediump float; uniform vec4 uColor; void main(){ gl_FragColor = uColor; }`;

  function Viewer(canvas) {
    const gl = canvas.getContext("webgl", { antialias: true }) || canvas.getContext("experimental-webgl");
    this.canvas = canvas;
    this.gl = gl;
    this.ok = !!gl;
    if (!gl) return;
    gl.getExtension("OES_standard_derivatives");
    this.prog = program(gl, VS, FS.replace("precision highp float;", "#extension GL_OES_standard_derivatives : enable\nprecision highp float;"));
    this.lprog = program(gl, LVS, LFS);
    this.objs = [];
    this.wire = false;
    this.flat = false;
    this.cam = { yaw: -0.55, pitch: 0.28, dist: 1100, target: [0, 0, -90] };
    this._bindMouse();
    // desenha só quando algo mudou (mouse, malha nova, vista, tamanho)
    this.dirty = true;
    const poke = () => { this.dirty = true; };
    ["pointermove", "pointerdown", "pointerup", "wheel", "click", "keydown", "resize"].forEach(ev => window.addEventListener(ev, poke, { passive: true, capture: true }));
    let lastW = 0, lastH = 0;
    const loop = () => {
      if (canvas.clientWidth !== lastW || canvas.clientHeight !== lastH) { lastW = canvas.clientWidth; lastH = canvas.clientHeight; this.dirty = true; }
      if (this.dirty) { this.dirty = false; this.draw(); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  Viewer.prototype.setMeshes = function (list) {
    const gl = this.gl;
    if (!gl) return;
    this.dirty = true;
    for (const o of this.objs) { gl.deleteBuffer(o.pb); gl.deleteBuffer(o.nb); if (o.lb) gl.deleteBuffer(o.lb); }
    this.objs = list.map(({ mesh, color, spec }) => {
      const d = root.WS.MeshOut.cornerData(mesh, 32);
      const pb = gl.createBuffer(), nb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, d.pos, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, d.nor, gl.STATIC_DRAW);
      // arestas para o modo arame
      const T = mesh.tris, P = mesh.pos, seen = new Set(), lines = [];
      for (let t = 0; t < T.length; t += 3) for (let k = 0; k < 3; k++) {
        const a = T[t + k], b = T[t + ((k + 1) % 3)], key = a < b ? a * 4194304 + b : b * 4194304 + a;
        if (seen.has(key)) continue;
        seen.add(key);
        lines.push(P[3 * a], P[3 * a + 1], P[3 * a + 2], P[3 * b], P[3 * b + 1], P[3 * b + 2]);
      }
      const lb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, lb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lines), gl.STATIC_DRAW);
      return { pb, nb, count: d.count, color, spec, lb, lcount: lines.length / 3 };
    });
  };

  Viewer.prototype.view = function (name) {
    const c = this.cam;
    if (name === "front") { c.yaw = 0; c.pitch = 0; }
    else if (name === "back") { c.yaw = Math.PI; c.pitch = 0; }
    else if (name === "side") { c.yaw = -Math.PI / 2; c.pitch = 0; }
    else { c.yaw = -0.55; c.pitch = 0.28; }
    c.target = [0, 0, -90];
  };

  Viewer.prototype.draw = function () {
    const gl = this.gl, cv = this.canvas;
    const w = cv.clientWidth, h = cv.clientHeight, dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0.071, 0.071, 0.078, 1); // = --view no style.css
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    const c = this.cam;
    const eye = [
      c.target[0] + c.dist * Math.cos(c.pitch) * Math.sin(c.yaw),
      c.target[1] + c.dist * Math.sin(c.pitch),
      c.target[2] + c.dist * Math.cos(c.pitch) * Math.cos(c.yaw),
    ];
    const proj = perspective(0.6, cv.width / Math.max(1, cv.height), 5, 20000);
    const view = lookAt(eye, c.target, [0, 1, 0]);
    gl.useProgram(this.prog.p);
    gl.uniformMatrix4fv(this.prog.u.uProj, false, proj);
    gl.uniformMatrix4fv(this.prog.u.uView, false, view);
    gl.uniform3fv(this.prog.u.uEye, eye);
    gl.uniform1f(this.prog.u.uFlat, this.flat ? 1 : 0);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1, 1);
    for (const o of this.objs) {
      gl.uniform3fv(this.prog.u.uColor, o.color);
      gl.uniform1f(this.prog.u.uSpec, o.spec);
      attrib(gl, this.prog, "aPos", o.pb);
      attrib(gl, this.prog, "aNor", o.nb);
      gl.drawArrays(gl.TRIANGLES, 0, o.count);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    if (this.wire) {
      gl.useProgram(this.lprog.p);
      gl.uniformMatrix4fv(this.lprog.u.uProj, false, proj);
      gl.uniformMatrix4fv(this.lprog.u.uView, false, view);
      gl.uniform4fv(this.lprog.u.uColor, [0.05, 0.05, 0.06, 1]);
      gl.disableVertexAttribArray(this.prog.a.aNor);
      for (const o of this.objs) { attrib(gl, this.lprog, "aPos", o.lb); gl.drawArrays(gl.LINES, 0, o.lcount); }
    }
  };

  Viewer.prototype._bindMouse = function () {
    const cv = this.canvas, c = this.cam;
    let drag = null;
    cv.addEventListener("contextmenu", e => e.preventDefault());
    cv.addEventListener("mousedown", e => { drag = { b: e.button, x: e.clientX, y: e.clientY }; });
    window.addEventListener("mouseup", () => { drag = null; });
    window.addEventListener("mousemove", e => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      if (drag.b === 0 && !e.shiftKey) {
        c.yaw -= dx * 0.008;
        c.pitch = Math.max(-1.5, Math.min(1.5, c.pitch + dy * 0.008));
      } else {
        const s = c.dist * 0.0011;
        const right = [Math.cos(c.yaw), 0, -Math.sin(c.yaw)];
        const up = [-Math.sin(c.pitch) * Math.sin(c.yaw), Math.cos(c.pitch), -Math.sin(c.pitch) * Math.cos(c.yaw)];
        for (let i = 0; i < 3; i++) c.target[i] += (-right[i] * dx + up[i] * dy) * s;
      }
    });
    cv.addEventListener("wheel", e => {
      e.preventDefault();
      c.dist = Math.max(80, Math.min(8000, c.dist * Math.exp(e.deltaY * 0.001)));
    }, { passive: false });
  };

  // ---------------------------------------------------------------- utilidades GL
  function program(gl, vs, fs) {
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, a = {};
    const nu = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < nu; i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    const na = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES);
    for (let i = 0; i < na; i++) { const n = gl.getActiveAttrib(p, i).name; a[n] = gl.getAttribLocation(p, n); }
    return { p, u, a };
  }
  function attrib(gl, prog, name, buf) {
    const loc = prog.a[name];
    if (loc === undefined || loc < 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
  }
  function perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
  }
  function lookAt(e, t, up) {
    let zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2];
    let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
      -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
  }

  root.WS = root.WS || {};
  root.WS.Viewer = Viewer;
})(window);
