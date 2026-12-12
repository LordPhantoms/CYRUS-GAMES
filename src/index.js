export class GameRoom {
 constructor(state,env){this.state=state;this.env=env;this.players=new Map();this.started=false;this.ended=false;this.scores={};}
 sendAll(data){const msg=JSON.stringify(data);for(const ws of this.state.getWebSockets()){try{ws.send(msg)}catch{}}}
 async fetch(request){const u=new URL(request.url);if(u.pathname!=="/ws")return new Response("Not found",{status:404});const p=new WebSocketPair();const [client,server]=Object.values(p);this.state.acceptWebSocket(server);const id=u.searchParams.get("player")||crypto.randomUUID();server.serializeAttachment({player:id});return new Response(null,{status:101,webSocket:client});}
 async webSocketMessage(ws,message){let d;try{d=JSON.parse(message)}catch{return}const att=ws.deserializeAttachment()||{};const id=att.player;if(d.type==="join"){if(!this.players.has(id)&&this.players.size>=2){ws.send(JSON.stringify({type:"full"}));ws.close();return}if(!this.players.has(id))this.players.set(id,0);this.sendAll({type:"room",count:this.players.size});if(this.players.size===2&&!this.started&&!this.ended){this.started=true;this.sendAll({type:"start"});await this.state.storage.setAlarm(Date.now()+10000)}this.sendAll({type:"score",scores:Object.fromEntries(this.players)});}
 if(d.type==="tap"&&this.started&&!this.ended&&this.players.has(id)){this.players.set(id,this.players.get(id)+1);this.sendAll({type:"score",scores:Object.fromEntries(this.players)});}
 }
 async alarm(){if(this.started&&!this.ended){this.ended=true;this.sendAll({type:"end",scores:Object.fromEntries(this.players)});}}
 async webSocketClose(ws){const a=ws.deserializeAttachment()||{};if(a.player)this.players.delete(a.player);this.sendAll({type:"room",count:this.players.size});}
}
export default {async fetch(request,env){const u=new URL(request.url);
 if(u.pathname==="/api/health")return Response.json({ok:true,app:"CYRUS GAMES",games:10});
 if(u.pathname==="/api/room"&&request.method==="POST"){const id=env.GAME_ROOMS.newUniqueId();return Response.json({room:id.toString()});}
 if(u.pathname.startsWith("/api/room/")&&u.pathname.endsWith("/ws")){const room=u.pathname.split("/")[3];if(!room||room.length>128)return new Response("Invalid room",{status:400});return env.GAME_ROOMS.get(env.GAME_ROOMS.idFromString(room)).fetch(new Request("https://room/ws"+u.search,request));}
 if(u.pathname==="/api/telegram/webhook"&&request.method==="POST"){if(env.WEBHOOK_SECRET&&request.headers.get("X-Telegram-Bot-Api-Secret-Token")!==env.WEBHOOK_SECRET)return new Response("Unauthorized",{status:401});const data=await request.json().catch(()=>({})),m=data.message;if(m?.chat?.id&&env.BOT_TOKEN){const text="🎮 به CYRUS GAMES خوش آمدی!\\nبرای ورود به دنیای بازی‌ها از دکمه زیر استفاده کن.";const keyboard={inline_keyboard:[[{text:"🚀 ورود به بازی‌ها",web_app:{url:new URL("/",request.url).href}}]]};await fetch("https://api.telegram.org/bot"+env.BOT_TOKEN+"/sendMessage",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:m.chat.id,text,reply_markup:keyboard})});}return new Response("ok");}
 return env.ASSETS.fetch(request);
}};