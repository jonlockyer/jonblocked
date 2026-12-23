// A local relay only. Never forward this port to the Internet.
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { WebSocketServer } from "ws";
import { games } from "../games/rooms/games.mjs";
const rooms = new Map();
const port = Number(process.env.PORT || 8787);
const addresses = [
  "localhost",
  "127.0.0.1",
  ...Object.values(networkInterfaces())
    .flat()
    .filter((n) => n.family === "IPv4" && !n.internal)
    .map((n) => n.address),
];
const validHost = (req) => addresses.includes(req.headers.host?.split(":")[0]);
const types = {
  ".js": "text/javascript",
  ".jpg": "image/jpeg",
  ".html": "text/html; charset=utf-8",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".webp": "image/webp",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".mp3": "audio/mpeg",
  ".woff2": "font/woff2",
};
const directories = [...Object.keys(games), "rooms", "studio", "radio"];
const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  try {
    if (!validHost(req) || req.method !== "GET") throw Error();
    let path = new URL(req.url, "http://localhost").pathname;
    if (path === "/rooms") {
      res.setHeader("Content-Type", "application/json");
      return res.end(
        JSON.stringify(
          [...rooms.values()].filter((h) => !h.other).map(({ game, code, version }) => ({ game, code, version })),
        ),
      );
    }
    if (path === "/") path = "/games/rooms/lan.html";
    const [, folder, dir] = path.split("/");
    if (!/^\/[\w./-]+$/.test(path) || path.includes("..") || !types[extname(path)]) throw Error();
    if (
      ![
        "/jb-mark.png",
        "/logo.png",
        "/site-navigation.css",
        "/games/site-game.css",
        "/games/arcade-studio.css",
        "/games/arcade-studio.mjs",
        "/games/arcade-backdrop.mjs",
      ].includes(path) &&
      (folder !== "games" || !directories.includes(dir))
    )
      throw Error();
    const data = await readFile(new URL(".." + path, import.meta.url));
    res.setHeader("Content-Type", types[extname(path)]);
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
});
const ws = new WebSocketServer({
  server,
  path: "/relay",
  maxPayload: 32768,
  verifyClient: ({ req, origin }) => validHost(req) && origin === "http://" + req.headers.host,
});
ws.on("connection", (s) => {
  s.alive = true;
  s.on("error", () => s.terminate());
  s.on("pong", () => (s.alive = true));
  s.on("close", () => {
    if (rooms.get(s.code) === s) rooms.delete(s.code);
    if (s.other) {
      const peer = s.other;
      peer.other = null;
      peer.close(4000, "Left");
    }
  });
  s.on("message", (bytes, binary) => {
    if (binary) return s.close(4000);
    if (s.other) {
      if (s.other.bufferedAmount > 512000) return s.close(4000);
      return s.other.send(bytes, { binary: false });
    }
    if (s.code) return s.close(4000);
    try {
      const { host, game, code, version } = JSON.parse(bytes);
      if (
        typeof game !== "string" ||
        typeof code !== "string" ||
        typeof version !== "string" ||
        typeof host !== "boolean" ||
        !Object.hasOwn(games, game) ||
        !/^[A-Z2-9]{8}$/.test(code) ||
        !/^\w{12}$/.test(version)
      )
        throw Error();
      const h = rooms.get(code);
      if (host) {
        if (h || rooms.size >= 64) throw Error();
        Object.assign(s, { game, code, version });
        rooms.set(code, s);
        s.send('{"relay":"ready"}');
      } else {
        if (!h || h.other || h.game !== game) throw Error();
        if (h.version !== version) {
          const notice = JSON.stringify({relay:"mismatch"});
          s.send(notice);
          h.send(notice);
          s.close(4002, "Update required");
          h.close(4002, "Update required");
          return;
        }
        h.other = s;
        s.other = h;
        s.code = code;
        h.send('{"relay":"paired"}');
        s.send('{"relay":"paired"}');
      }
    } catch {
      s.close(4001, "Room unavailable");
    }
  });
});
setInterval(() => {
  for (const s of ws.clients) {
    if (!s.alive) s.terminate();
    else {
      s.alive = false;
      s.ping();
    }
  }
}, 10000).unref();
server.listen(port, "0.0.0.0", () => {
  console.log("Jonblocked • share one of these addresses on trusted Wi-Fi only. Ctrl+C stops the lobby.");
  for (const address of addresses) console.log("http://" + address + ":" + port);
});
