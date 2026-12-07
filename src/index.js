import { DurableObject } from "cloudflare:workers";

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };
const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "content-type, x-telegram-init-data"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...corsHeaders } });
}
function roomId() {
  return crypto.randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
}
function cleanName(value) {
  return String(value || "بازیکن").replace(/[<>]/g, "").trim().slice(0, 20) || "بازیکن";
}
async function resolveBotUsername(env) {
  if (env.BOT_USERNAME && env.BOT_USERNAME !== "YOUR_BOT_USERNAME") return env.BOT_USERNAME.replace(/^@/, "");
  if (!env.BOT_TOKEN) return "";
  try {
    const response = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/getMe`);
    const data = await response.json();
    return data.ok ? (data.result.username || "") : "";
  } catch { return ""; }
}
async function telegramSend(env, chatId, text) {
  return fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text })
  });
}
async function telegramUser(initData, token) {
  if (!initData || !token) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");
  const check = [...params.entries()].sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`).join("\n");
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode("WebAppData"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const secret = await crypto.subtle.sign("HMAC", key, enc.encode(token));
  const hkey = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", hkey, enc.encode(check)));
  const expected = [...digest].map(x => x.toString(16).padStart(2, "0")).join("");
  if (expected !== hash) return null;
  const authDate = Number(params.get("auth_date") || 0);
  if (!authDate || Math.abs(Date.now() / 1000 - authDate) > 86400) return null;
  try { return JSON.parse(params.get("user") || "null"); } catch { return null; }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

    if (url.pathname === "/api/config") {
      return json({ appName: env.APP_NAME || "CYRUS GAMES", botUsername: await resolveBotUsername(env) });
    }

    if (url.pathname === "/api/rooms" && request.method === "POST") {
      let body;
      try { body = await request.json(); } catch { return json({ error: "درخواست نامعتبر است." }, 400); }
      const game = String(body.game || "tictactoe");
      const supported = ["tictactoe", "quiz", "reaction"];
      if (!supported.includes(game)) return json({ error: "این بازی فعلاً فعال نیست." }, 400);
      const id = roomId();
      const name = cleanName(body.name);
      const stub = env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(id));
      await stub.fetch("https://room.internal/init", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, game, hostName: name })
      });
      if (env.DB) {
        await env.DB.prepare("INSERT INTO matches (id, game, room_id, created_at) VALUES (?, ?, ?, ?)")
          .bind(crypto.randomUUID(), game, id, Date.now()).run();
      }
      return json({ roomId: id, game, invitePath: `/g/${id}` }, 201);
    }

    if (url.pathname.startsWith("/api/rooms/") && request.method === "GET") {
      const id = url.pathname.split("/").pop().toUpperCase();
      const stub = env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(id));
      return stub.fetch("https://room.internal/info");
    }

    if (url.pathname.startsWith("/ws/") && request.headers.get("Upgrade") === "websocket") {
      const id = url.pathname.split("/").pop().toUpperCase();
      const stub = env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(id));
      const target = new URL(request.url);
      target.pathname = "/connect";
      return stub.fetch(new Request(target, request));
    }

    if (url.pathname === "/api/leaderboard") {
      if (!env.DB) return json([]);
      const { results = [] } = await env.DB.prepare(
        "SELECT player_id, game, MAX(score) AS best_score FROM scores GROUP BY player_id, game ORDER BY best_score DESC LIMIT 25"
      ).all();
      return json(results);
    }

    if (url.pathname === "/api/telegram/webhook" && request.method === "POST") {
      if (!env.BOT_TOKEN) return json({ ok: false, error: "Bot token is not configured" }, 503);
      if (env.WEBHOOK_SECRET && request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.WEBHOOK_SECRET) {
        return json({ ok: false, error: "Unauthorized" }, 401);
      }
      let update;
      try { update = await request.json(); } catch { return json({ ok: false }, 400); }
      const msg = update.message;
      const command = String(msg?.text || "").trim().split(/\\s+/)[0].split("@")[0];
      const isAdmin = Boolean(env.ADMIN_ID) && String(msg?.from?.id || "") === String(env.ADMIN_ID).trim();

      if (command === "/admin" || command === "/stats" || command === "/ping") {
        if (!isAdmin) {
          await telegramSend(env, msg.chat.id, "⛔ این دستور فقط برای مدیر اصلی فعال است.");
        } else if (command === "/ping") {
          await telegramSend(env, msg.chat.id, "✅ CYRUS GAMES آنلاین است و ربات به Cloudflare متصل است.");
        } else {
          await telegramSend(env, msg.chat.id,
            "👑 پنل مدیریت CYRUS GAMES\\n\\n✅ وضعیت Worker: آنلاین\\n✅ توکن ربات: تنظیم شده\\n✅ شناسه شما: مدیر اصلی\\n\\nدستورهای مدیر:\\n/admin - نمایش پنل\\n/stats - وضعیت سرویس\\n/ping - بررسی آنلاین بودن ربات"
          );
        }
      } else if (msg?.text?.startsWith("/start")) {
        const first = cleanName(msg.from?.first_name);
        const webUrl = new URL("/", request.url).toString();
        const keyboard = {
          inline_keyboard: [[{ text: "🎮 ورود به CYRUS GAMES", web_app: { url: webUrl } }]]
        };
        await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            chat_id: msg.chat.id,
            text: `سلام ${first}! 🎮\\nبه CYRUS GAMES خوش اومدی. بازی بساز، لینک دعوت بگیر و با دوستات رقابت کن.`,
            reply_markup: keyboard
          })
        });
      }
      return json({ ok: true });
    }

    if (url.pathname.startsWith("/g/") || url.pathname === "/") {
      return env.ASSETS.fetch(new Request(new URL("/index.html", request.url)));
    }
    return env.ASSETS.fetch(request);
  }
};

export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx;
    this.env = env;
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/init" && request.method === "POST") {
      const input = await request.json();
      const existing = await this.ctx.storage.get("room");
      if (!existing) {
        await this.ctx.storage.put("room", {
          id: input.id, game: input.game, createdAt: Date.now(),
          status: "waiting", players: [], board: Array(9).fill(null),
          turn: "X", winner: null, messages: []
        });
      }
      return json({ ok: true });
    }
    if (url.pathname === "/info") {
      const room = await this.ctx.storage.get("room");
      if (!room) return json({ error: "اتاق پیدا نشد." }, 404);
      return json({ id: room.id, game: room.game, status: room.status, players: room.players.map(p => ({ name: p.name, online: p.online })), count: room.players.length });
    }
    if (url.pathname === "/connect" && request.headers.get("Upgrade") === "websocket") {
      const room = await this.ctx.storage.get("room");
      if (!room) return json({ error: "اتاق وجود ندارد." }, 404);
      const name = cleanName(url.searchParams.get("name"));
      const pair = new WebSocketPair();
      const client = pair[0], server = pair[1];
      const playerId = crypto.randomUUID();
      const player = { id: playerId, name };
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment(player);
      room.players = room.players || [];
      if (room.players.length >= 2 && room.game === "tictactoe") {
        server.send(JSON.stringify({ type: "error", message: "ظرفیت این اتاق تکمیل شده است." }));
        server.close(1008, "Room full");
        return new Response(null, { status: 101, webSocket: client });
      }
      room.players.push({ ...player, online: true });
      if (room.players.length >= 2) room.status = "playing";
      await this.ctx.storage.put("room", room);
      server.send(JSON.stringify({ type: "welcome", playerId }));
      this.broadcast({ type: "state", room: this.publicState(room) });
      return new Response(null, { status: 101, webSocket: client });
    }
    return json({ error: "مسیر نامعتبر است." }, 404);
  }

  publicState(room) {
    return {
      id: room.id, game: room.game, status: room.status,
      players: (room.players || []).map(p => ({ id: p.id, name: p.name, online: p.online })),
      board: room.board, turn: room.turn, winner: room.winner,
      messages: (room.messages || []).slice(-20)
    };
  }

  broadcast(payload) {
    const data = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.send(data); } catch {}
    }
  }

  async webSocketMessage(ws, message) {
    let input;
    try { input = JSON.parse(message); } catch { return; }
    const attachment = ws.deserializeAttachment() || {};
    const room = await this.ctx.storage.get("room");
    if (!room) return;
    if (input.type === "chat") {
      const text = String(input.text || "").replace(/[<>]/g, "").trim().slice(0, 180);
      if (!text) return;
      room.messages = [...(room.messages || []), { name: attachment.name || "بازیکن", text, at: Date.now() }].slice(-30);
      await this.ctx.storage.put("room", room);
      this.broadcast({ type: "chat", message: room.messages.at(-1) });
      return;
    }
    if (room.game === "tictactoe" && input.type === "move") {
      if (room.status !== "playing" || room.winner) return;
      const playerIndex = (room.players || []).findIndex(p => p.id === attachment.id);
      if (playerIndex < 0 || !Number.isInteger(input.index) || input.index < 0 || input.index > 8) return;
      const symbol = playerIndex === 0 ? "X" : "O";
      if (room.turn !== symbol || room.board[input.index]) return;
      room.board[input.index] = symbol;
      const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
      const line = wins.find(([a,b,c]) => room.board[a] && room.board[a] === room.board[b] && room.board[a] === room.board[c]);
      if (line) { room.winner = symbol; room.status = "finished"; }
      else if (room.board.every(Boolean)) { room.winner = "draw"; room.status = "finished"; }
      else room.turn = symbol === "X" ? "O" : "X";
      await this.ctx.storage.put("room", room);
      this.broadcast({ type: "state", room: this.publicState(room) });
      return;
    }
    if (input.type === "rematch" && room.status === "finished") {
      room.board = Array(9).fill(null); room.turn = "X"; room.winner = null;
      room.status = room.players.filter(p => p.online).length >= 2 ? "playing" : "waiting";
      await this.ctx.storage.put("room", room);
      this.broadcast({ type: "state", room: this.publicState(room) });
    }
  }

  async webSocketClose(ws) {
    const attachment = ws.deserializeAttachment() || {};
    const room = await this.ctx.storage.get("room");
    if (!room) return;
    room.players = (room.players || []).filter(p => p.id !== attachment.id);
    if (room.status === "playing" && room.players.length < 2) room.status = "waiting";
    await this.ctx.storage.put("room", room);
    this.broadcast({ type: "state", room: this.publicState(room) });
    try { ws.close(); } catch {}
  }

  async webSocketError(ws) {
    try { ws.close(1011, "WebSocket error"); } catch {}
  }
}
