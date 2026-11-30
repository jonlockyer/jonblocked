import {DurableObject} from "cloudflare:workers";
import {GameError, makeRoomCode, roomLifetime, runCommand} from "./rooms.mjs";

const validCode = /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/;

async function readInput(request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? "")) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  while (true) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 4096) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, {stream: true});
  }
  try {
    const body = JSON.parse(text + decoder.decode());
    return body && typeof body === "object" && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const headers = new Headers({"Cache-Control": "no-store", "Vary": "Origin"});
    if (origin === env.ALLOWED_ORIGIN) headers.set("Access-Control-Allow-Origin", origin);
    const reply = (body, status = 200) => Response.json(body, {status, headers});
    if (new URL(request.url).pathname !== "/poker-api") return reply({error: "Page not found."}, 404);
    if (origin && origin !== env.ALLOWED_ORIGIN) return reply({error: "Origin is not allowed."}, 403);
    if (request.method === "OPTIONS") {
      headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      headers.set("Access-Control-Allow-Headers", "Content-Type");
      headers.set("Access-Control-Max-Age", "600");
      return new Response(null, {status: 204, headers});
    }
    if (request.method === "GET") return reply({game: "jonblocked-poker"});
    if (request.method !== "POST") return reply({error: "Method not allowed."}, 405);

    const input = await readInput(request);
    if (!input) return reply({error: "Invalid or oversized request."}, 400);
    const creating = input.action === "create";
    const code = typeof input.code === "string" ? input.code.trim().toUpperCase() : "";
    if (!creating && !validCode.test(code)) return reply({error: "Enter a six-character room code."}, 400);
    for (let attempt = 0; attempt < (creating ? 4 : 1); attempt++) {
      const roomCode = creating ? makeRoomCode() : code;
      const response = await env.TABLES.getByName(roomCode).command(input, roomCode);
      if (response.status === 409 && creating) continue;
      return reply(response.body, response.status);
    }
    return reply({error: "Could not open a table. Try again."}, 503);
  }
};

export class PokerTable extends DurableObject {
  async command(input, code) {
    // The transaction serializes concurrent requests and persists deck and seat state.
    return this.ctx.storage.transaction(async transaction => {
      const now = Date.now();
      const saved = await transaction.get("table");
      const active = saved && now - saved.lastSeen <= roomLifetime;
      if (active && input.action === "create") return {status: 409};
      const storage = new Map(active ? [[code, saved]] : []);
      try {
        const body = runCommand(input, now, storage, code);
        const room = storage.get(code);
        await transaction.put("table", room);
        if (!active) await transaction.setAlarm(room.lastSeen + roomLifetime);
        return {status: 200, body};
      } catch (error) {
        if (!(error instanceof GameError)) throw error;
        return {status: 400, body: {error: error.message}};
      }
    });
  }

  async alarm() {
    await this.ctx.storage.transaction(async transaction => {
      const room = await transaction.get("table");
      if (!room) return;
      const expires = room.lastSeen + roomLifetime;
      if (expires <= Date.now()) await transaction.delete("table");
      else await transaction.setAlarm(expires);
    });
  }
}
