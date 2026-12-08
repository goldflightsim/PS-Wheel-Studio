// Servidor local opcional (o app também abre com duplo clique no index.html).
// Uso: node serve.js  ->  http://localhost:5174   (--open abre o navegador)
const http = require("http");
const fs = require("fs");
const path = require("path");
const root = __dirname;
const port = +process.env.PORT || 5174;
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const url0 = `http://localhost:${port}`;
function openBrowser() {
  if (!process.argv.includes("--open")) return;
  const { exec } = require("child_process");
  exec(process.platform === "win32" ? `start "" "${url0}"` : process.platform === "darwin" ? `open ${url0}` : `xdg-open ${url0}`);
}
const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || "/").split("?")[0]);
  const file = path.normalize(path.join(root, url === "/" ? "index.html" : url));
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end("404"); }
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(data);
  });
});
server.on("error", e => {
  // já existe um servidor nessa porta (app aberto antes): só abre a página
  if (e.code === "EADDRINUSE") { console.log(`Já está rodando em ${url0}`); openBrowser(); setTimeout(() => process.exit(0), 1500); }
  else throw e;
});
server.listen(port, "127.0.0.1", () => { console.log(`PS Wheel Studio em ${url0}`); openBrowser(); });
