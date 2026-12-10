// Miniatura da roda no estilo das do Automation: vista de frente, roda inteira num metal cromado,
// fundo cinza em degradê oval. Sai um PNG 256×256 (embutido no FBX como "thumb_<nome>.png").
// Desenha num canvas próprio, fora da tela (não mexe no 3D do app). Sem biblioteca.
(function (root) {
  "use strict";

  const VS = `
attribute vec3 aPos; attribute vec3 aNor;
uniform mat4 uProj, uView; varying vec3 vNor; varying vec3 vPos;
void main(){ vNor = aNor; vPos = aPos; gl_Position = uProj * uView * vec4(aPos, 1.0); }`;
  // cromo: a cor é o "estúdio" refletido (céu claro em cima, chão médio, faixa escura no horizonte,
  // dois painéis de luz dos lados) + um escurecimento pela profundidade (fundo das janelas mais escuro)
  const FS = `
precision highp float;
varying vec3 vNor; varying vec3 vPos;
uniform vec3 uEye; uniform vec2 uZ;
float env(vec3 r){
  // estúdio de cromo (alto contraste): céu branco em cima, faixa escura no horizonte, chão médio,
  // caixa de luz atrás da câmera (o que a face reta reflete) e duas faixas de luz verticais dos lados
  float y = r.y;
  float e = mix(0.40, 1.18, smoothstep(-0.02, 0.30, y));          // escuro embaixo do horizonte → céu claro
  e = mix(e, 0.58, smoothstep(-0.25, -0.75, y));                    // chão rebate um pouco de luz
  e = min(e, 0.30 + 2.6 * abs(y + 0.03));                           // linha escura do horizonte
  e += 0.70 * exp(-pow((abs(r.x) - 0.72) / 0.09, 2.0)) * smoothstep(-0.3, 0.3, y); // faixas laterais
  float box = 1.0 - smoothstep(0.16, 0.42, length(r.xy));           // caixa de luz de frente
  e = mix(e, 0.90 - 0.20 * length(r.xy) / 0.42, box * smoothstep(0.0, 0.5, r.z));
  return e;
}
void main(){
  vec3 n = normalize(vNor);
  vec3 v = normalize(uEye - vPos);
  if (dot(n, v) < 0.0) n = -n;
  vec3 r = reflect(-v, n);
  float fres = 0.80 + 0.20 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  float depth = smoothstep(uZ.x, uZ.y, vPos.z);
  float c = env(r) * fres * mix(0.78, 1.0, depth);
  // brilhos pequenos de duas luzes
  vec3 L1 = normalize(vec3(-0.45, 0.6, 1.0)), L2 = normalize(vec3(0.55, -0.35, 1.0));
  c += 0.55 * pow(max(dot(r, L1), 0.0), 220.0) + 0.30 * pow(max(dot(r, L2), 0.0), 160.0);
  vec3 col = c * vec3(1.0, 0.995, 0.985); // neutro, um tico quente (medido no Automation: azul ≈ vermelho)
  gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 1.1)), 1.0);
}`;

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  // fundo: degradê oval medido nas miniaturas do Automation (centro embaixo mais claro, cantos escuros)
  function background(ctx, S) {
    ctx.save();
    ctx.fillStyle = "rgb(38,38,37)";
    ctx.fillRect(0, 0, S, S);
    ctx.translate(S * 0.5, S * 0.8);
    ctx.scale(0.47 * S, 0.77 * S);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.4);
    // cinza neutro (o Automation não puxa para o azul)
    g.addColorStop(0, "rgb(64,63,62)");
    g.addColorStop(0.36, "rgb(57,56,55)");
    g.addColorStop(0.72, "rgb(48,47,46)");
    g.addColorStop(1, "rgb(38,38,37)");
    ctx.fillStyle = g;
    ctx.fillRect(-2, -2, 4, 4);
    ctx.restore();
  }

  // meshes: [mesh] (as do Wheel.build). Devolve um canvas size×size.
  function renderCanvas(meshes, size) {
    size = size || 256;
    const S = size * 4; // desenha 4× maior e reduz (bordas lisas)
    const cv = document.createElement("canvas");
    cv.width = S; cv.height = S;
    const gl = cv.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error("WebGL indisponível para a miniatura.");
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    gl.useProgram(p);
    const loc = (n) => gl.getUniformLocation(p, n);
    // enquadramento: raio externo e profundidade
    let rMax = 1, zMin = Infinity, zMax = -Infinity;
    const objs = [];
    for (const m of meshes) {
      if (!m || !m.tris || !m.tris.length) continue;
      for (let i = 0; i < m.pos.length; i += 3) { rMax = Math.max(rMax, Math.hypot(m.pos[i], m.pos[i + 1])); zMin = Math.min(zMin, m.pos[i + 2]); zMax = Math.max(zMax, m.pos[i + 2]); }
      const d = root.WS.MeshOut.cornerData(m, 32);
      const pb = gl.createBuffer(), nb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, d.pos, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, d.nor, gl.STATIC_DRAW);
      objs.push({ pb, nb, count: d.count });
    }
    // câmera de frente, quase ortográfica (longe e com ângulo fechado), roda ocupando ~92% da largura
    const fov = 0.18, half = rMax * 1.09, dist = half / Math.tan(fov / 2), eye = [0, 0, zMax + dist];
    const f = 1 / Math.tan(fov / 2), near = dist * 0.5, far = dist + (zMax - zMin) * 2 + 100;
    const proj = new Float32Array([f, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
    const view = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -eye[0], -eye[1], -eye[2], 1]);
    gl.viewport(0, 0, S, S);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(loc("uProj"), false, proj);
    gl.uniformMatrix4fv(loc("uView"), false, view);
    gl.uniform3fv(loc("uEye"), eye);
    gl.uniform2f(loc("uZ"), zMin + (zMax - zMin) * 0.15, zMax);
    const aP = gl.getAttribLocation(p, "aPos"), aN = gl.getAttribLocation(p, "aNor");
    for (const o of objs) {
      gl.bindBuffer(gl.ARRAY_BUFFER, o.pb); gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, o.nb); gl.enableVertexAttribArray(aN); gl.vertexAttribPointer(aN, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, o.count);
    }
    // reduz pela metade duas vezes (melhor que reduzir 4× de uma vez)
    let src = cv, s = S;
    while (s > size) {
      const t = document.createElement("canvas"); s = Math.max(size, s / 2); t.width = s; t.height = s;
      const c2 = t.getContext("2d"); c2.imageSmoothingQuality = "high"; c2.drawImage(src, 0, 0, s, s);
      src = t;
    }
    const out = document.createElement("canvas");
    out.width = size; out.height = size;
    const ctx = out.getContext("2d");
    background(ctx, size);
    ctx.drawImage(src, 0, 0);
    for (const o of objs) { gl.deleteBuffer(o.pb); gl.deleteBuffer(o.nb); }
    const lose = gl.getExtension("WEBGL_lose_context"); if (lose) lose.loseContext();
    return out;
  }

  // PNG em bytes (Promise<Uint8Array>)
  function renderPNG(meshes, size) {
    const cv = renderCanvas(meshes, size);
    return new Promise((ok, fail) => cv.toBlob(b => (b ? b.arrayBuffer().then(a => ok(new Uint8Array(a)), fail) : fail(new Error("PNG vazio"))), "image/png"));
  }

  root.WS = root.WS || {};
  root.WS.Thumb = { renderCanvas, renderPNG };
})(window);
