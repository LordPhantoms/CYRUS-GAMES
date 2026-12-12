export class GameRoom {
  constructor(state, env) { this.state = state; this.env = env; }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname !== "/ws") return new Response("Not found", {status:404});
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.state.acceptWebSocket(server);
    server.send(JSON.stringify({type:"hello", room: this.state.id.toString()}));
    return new Response(null, {status:101, webSocket:client});
  }
  async webSocketMessage(ws, message) {
    let data;
    try { data = JSON.parse(message); } catch { return; }
    if (data.type === "ping") ws.send(JSON.stringify({type:"pong"}));
    if (data.type === "chat" && typeof data.text === "string") {
      const safe = data.text.slice(0,160);
      for (const socket of this.state.getWebSockets()) {
        try { socket.send(JSON.stringify({type:"chat", text:safe, at:Date.now()})); } catch {}
      }
    }
    if (data.type === "presence") {
      for (const socket of this.state.getWebSockets()) {
        try { socket.send(JSON.stringify({type:"presence", count:this.state.getWebSockets().length})); } catch {}
      }
    }
  }
  async webSocketClose(ws) {
    try { ws.close(); } catch {}
    for (const socket of this.state.getWebSockets()) {
      try { socket.send(JSON.stringify({type:"presence", count:this.state.getWebSockets().length})); } catch {}
    }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/health") return Response.json({ok:true, app:"CYRUS GAMES"});
    if (url.pathname === "/api/room" && request.method === "POST") {
      const id = env.GAME_ROOMS.newUniqueId();
      return Response.json({room:id.toString()});
    }
    if (url.pathname.startsWith("/api/room/") && url.pathname.endsWith("/ws")) {
      const room = url.pathname.split("/")[3];
      if (!room || room.length > 128) return new Response("Invalid room",{status:400});
      const id = env.GAME_ROOMS.idFromString(room);
      return env.GAME_ROOMS.get(id).fetch(new Request("https://room/ws", request));
    }
    if (url.pathname === "/api/telegram/webhook" && request.method === "POST") {
      if (env.WEBHOOK_SECRET) {
        const supplied = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
        if (supplied !== env.WEBHOOK_SECRET) return new Response("Unauthorized",{status:401});
      }
      const update = await request.json().catch(()=>({}));
      const msg = update.message;
      if (msg?.chat?.id && env.BOT_TOKEN) {
        const base = `https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`;
        const text = "🎮 به CYRUS GAMES خوش آمدی!\nبرای ورود به دنیای بازی‌ها از دکمه زیر استفاده کن.";
        const keyboard = {inline_keyboard:[[{text:"🚀 ورود به بازی‌ها",web_app:{url:new URL("/",request.url).href}}]]};
        await fetch(base,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:msg.chat.id,text,reply_markup:keyboard})});
      }
      return new Response("ok");
    }
    return env.ASSETS.fetch(request);
  }
};