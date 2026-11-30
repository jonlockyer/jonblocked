import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {networkInterfaces} from "node:os";
import {GameError, runCommand} from "./rooms.mjs";

const port = Number(process.env.PORT ?? 8787);
const bindAddress = process.env.POKER_BIND ?? "0.0.0.0";
const addresses = Object.values(networkInterfaces()).flat()
  .filter(info => info.family === "IPv4" && !info.internal)
  .map(info => info.address);
const home = "http://localhost:" + port;
const links = addresses.map(address => "http://" + address + ":" + port);
const hosts = new Set(["localhost", "127.0.0.1", ...addresses]);

const files = new Map([
  ["/", ["index.html", "text/html"]],
  ["/index.html", ["index.html", "text/html"]],
  ["/logo.png", ["logo.png", "image/png"]],
  ["/games/blackjack.html", ["games/blackjack.html", "text/html"]],
  ["/games/cash.js", ["games/cash.js", "text/javascript"]],
  ["/games/poker.html", ["games/poker.html", "text/html"]],
  ["/games/poker.css", ["games/poker.css", "text/css"]],
  ["/games/poker.js", ["games/poker.js", "text/javascript"]]
]);

function json(response, status, value) {
  response.writeHead(status, {"Content-Type": "application/json; charset=utf-8"});
  response.end(JSON.stringify(value));
}

async function command(request, response) {
  if (!/^application\/json(?:;|$)/i.test(request.headers["content-type"] ?? "")) {
    return json(response, 415, {error: "Send a JSON request."});
  }
  if (Number(request.headers["content-length"]) > 4096) {
    return json(response, 413, {error: "Request is too large."});
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 4096) return json(response, 413, {error: "Request is too large."});
    chunks.push(chunk);
  }
  let input;
  try { input = JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch {}
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return json(response, 400, {error: "Invalid request."});
  }
  try {
    json(response, 200, runCommand(input));
  } catch (error) {
    if (!(error instanceof GameError)) throw error;
    json(response, 400, {error: error.message});
  }
}

const server = createServer(async (request, response) => {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "no-referrer");
  try {
    const origin = "http://" + request.headers.host;
    const hostname = new URL(origin).hostname;
    if (!hosts.has(hostname) || (request.headers.origin && request.headers.origin !== origin)) {
      return json(response, 403, {error: "Open the table using the host’s LAN link."});
    }
    const path = new URL(request.url, home).pathname;
    if (path === "/poker-api" && request.method === "GET") {
      return json(response, 200, {game: "jonblocked-poker", links});
    }
    if (path === "/poker-api" && request.method === "POST") return await command(request, response);
    const file = files.get(path);
    if (!file || request.method !== "GET") return json(response, 404, {error: "Page not found."});
    const [name, type] = file;
    const content = await readFile(new URL("../" + name, import.meta.url));
    response.writeHead(200, {"Content-Type": type.startsWith("text/") ? type + "; charset=utf-8" : type});
    response.end(content);
  } catch (error) {
    if (!response.headersSent && !response.destroyed) json(response, 500, {error: "The table server had a problem."});
    console.error(error.message);
  }
});

server.requestTimeout = 10_000;
server.listen(port, bindAddress, () => {
  console.log("Jonblocked LAN Poker");
  console.log("Host Poker: " + home + "/games/poker.html");
  console.log("Both games: " + home + "/");
  for (const link of links) console.log("Share on your Wi-Fi: " + link + "/games/poker.html");
});
