export class GameRoom {
 constructor(state,env){this.state=state;this.env=env}
 sendAll(data){for(const s of this.state.getWebSockets())try{s.send(JSON.stringify(data))}catch{}}
 async fetch(request){const u=new URL(request.url);if(u.pathname!=="/ws")return new Response("Not found",{status:404});const p=new WebSocketPair();const [client,server]=Object.values(p);this.state.acceptWebSocket(server);const id=u.searchParams.get("player")||crypto.randomUUID();server.serializeAttachment({player:id});return new Response(null,{status:101,webSocket:client})}
 async webSocketMessage(ws,message){let d;try{d=JSON.parse(message)}catch{return}const id=(ws.deserializeAttachment()||{}).player;if(d.type==="join"){const room=await this.state.storage.get("room")||{players:{},started:false,ended:false};if(!room.players[id]&&Object.keys(room.players).length>=2){ws.send(JSON.stringify({type:"full"}));ws.close();return}if(!room.players[id])room.players[id]=0;const count=Object.keys(room.players).length;if(count===2&&!room.started&&!room.ended){room.started=true;await this.state.storage.setAlarm(Date.now()+10000);this.sendAll({type:"start"})}await this.state.storage.put("room",room);this.sendAll({type:"room",count});this.sendAll({type:"score",scores:room.players})}if(d.type==="tap"){const room=await this.state.storage.get("room");if(!room||!room.started||room.ended||!(id in room.players))return;room.players[id]++;await this.state.storage.put("room",room);this.sendAll({type:"score",scores:room.players})}}
 async alarm(){const room=await this.state.storage.get("room");if(room?.started&&!room.ended){room.ended=true;await this.state.storage.put("room",room);this.sendAll({type:"end",scores:room.players})}}
 async webSocketClose(ws){const id=(ws.deserializeAttachment()||{}).player;if(!id)return;const room=await this.state.storage.get("room");if(room?.players?.[id]!==undefined&&!room.started){delete room.players[id];await this.state.storage.put("room",room)}this.sendAll({type:"room",count:Object.keys(room?.players||{}).length})}
}
export default {
 async fetch(request, env) {
  const url = new URL(request.url);

  if (url.pathname === "/api/health") {
   return Response.json({ ok: true, app: "CYRUS GAMES", games: 10, telegram: Boolean(env.BOT_TOKEN && env.WEBHOOK_SECRET) });
  }

  if (url.pathname === "/api/room" && request.method === "POST") {
   return Response.json({ room: env.GAME_ROOMS.newUniqueId().toString() });
  }

  if (url.pathname.startsWith("/api/room/") && url.pathname.endsWith("/ws")) {
   const room = url.pathname.split("/")[3];
   if (!room || room.length > 128) return new Response("Invalid room", { status: 400 });
   return env.GAME_ROOMS.get(env.GAME_ROOMS.idFromString(room)).fetch(new Request("https://room/ws" + url.search, request));
  }

  // Register Telegram's webhook once BOT_TOKEN and WEBHOOK_SECRET have been added as Worker Secrets.
  if (url.pathname === "/api/telegram/register" && request.method === "POST") {
   if (!env.BOT_TOKEN || !env.WEBHOOK_SECRET) {
    return Response.json({ ok: false, error: "Missing BOT_TOKEN or WEBHOOK_SECRET Worker Secret." }, { status: 503 });
   }
   if (request.headers.get("Authorization") !== "Bearer " + env.WEBHOOK_SECRET) {
    return new Response("Unauthorized", { status: 401 });
   }
   const webhookUrl = new URL("/api/telegram/webhook", request.url).href;
   const telegramResponse = await fetch("https://api.telegram.org/bot" + env.BOT_TOKEN + "/setWebhook", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
     url: webhookUrl,
     secret_token: env.WEBHOOK_SECRET,
     allowed_updates: ["message"]
    })
   });
   const result = await telegramResponse.json().catch(() => ({}));
   return Response.json({ ok: Boolean(result.ok), telegram: result }, { status: telegramResponse.ok && result.ok ? 200 : 502 });
  }

  if (url.pathname === "/api/telegram/webhook" && request.method === "POST") {
   if (!env.BOT_TOKEN || !env.WEBHOOK_SECRET) {
    return new Response("Bot is not configured", { status: 503 });
   }
   if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.WEBHOOK_SECRET) {
    return new Response("Unauthorized", { status: 401 });
   }

   const update = await request.json().catch(() => ({}));
   const message = update.message;
   if (message?.chat?.id) {
    const incoming = String(message.text || "").trim();
    const isStart = incoming === "/start" || incoming.startsWith("/start ");
    const isHelp = incoming === "/help";
    const text = isStart
     ? "🎮 به CYRUS GAMES خوش آمدی!\\nبرای شروع بازی روی دکمه زیر بزن."
     : isHelp
      ? "راهنمای CYRUS GAMES\\n/start - ورود به بازی‌ها\\n/help - راهنما"
      : "پیامت دریافت شد! برای ورود به بازی‌ها از دکمه زیر استفاده کن.";

    const keyboard = {
     inline_keyboard: [[{
      text: "🚀 ورود به بازی‌ها",
      web_app: { url: new URL("/", request.url).href }
     }]]
    };

    await fetch("https://api.telegram.org/bot" + env.BOT_TOKEN + "/sendMessage", {
     method: "POST",
     headers: { "content-type": "application/json" },
     body: JSON.stringify({
      chat_id: message.chat.id,
      text,
      reply_markup: keyboard
     })
    });
   }
   return new Response("ok");
  }

  return env.ASSETS.fetch(request);
 }
};