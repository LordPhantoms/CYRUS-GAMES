const tg = window.Telegram?.WebApp;
if (tg) { tg.ready(); tg.expand(); tg.setHeaderColor?.("#080808"); tg.setBackgroundColor?.("#080808"); }
const $ = id => document.getElementById(id);
let socket = null, activeRoom = null, myName = localStorage.getItem("cyrus_name") || tg?.initDataUnsafe?.user?.first_name || "";
let mySymbol = null, myPlayerId = null, roomState = null, botUsername = "";
const pathRoom = location.pathname.match(/^\/g\/([A-Z0-9]+)/i);
function modal(html){$("modalContent").innerHTML=html;$("modal").classList.remove("hidden");}
function closeModal(){if(socket){socket.close();socket=null;} $("modal").classList.add("hidden");}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function config(){try{const r=await fetch("/api/config");const d=await r.json();botUsername=d.botUsername||"";}catch{}}
function namePrompt(title, actionLabel, callback){modal(`<span class="kicker">PLAYER SETUP</span><h2>${title}</h2><p style="color:#aaa;font-size:12px">اسم نمایشی خودت رو وارد کن.</p><input class="field" id="nameInput" maxlength="20" placeholder="نام بازیکن" value="${escapeHtml(myName)}"><div class="room-actions"><button id="nameGo">${actionLabel}</button></div>`);$("nameGo").onclick=()=>{myName=($("nameInput").value||"بازیکن").trim().slice(0,20);localStorage.setItem("cyrus_name",myName);callback();};}
async function createRoom(game){
 if(game!=="tictactoe"){alert("این بازی در نسخه بعدی فعال می‌شود.");return;}
 namePrompt("ساخت اتاق جدید","ساخت اتاق",async()=>{
  try{const r=await fetch("/api/rooms",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({game,name:myName})});const d=await r.json();if(!r.ok)throw Error(d.error||"خطا در ساخت اتاق");history.pushState({}, "", `/g/${d.roomId}`);connectRoom(d.roomId);}
  catch(e){alert(e.message);}
 });
}
function openJoin(){modal(`<span class="kicker">JOIN ROOM</span><h2>ورود به اتاق</h2><input class="field" id="roomCode" placeholder="کد اتاق"><div class="room-actions"><button id="joinCode">ورود</button></div>`);$("joinCode").onclick=()=>{const id=$("roomCode").value.trim().toUpperCase();if(id)joinRoom(id);};}
function joinRoom(id){
 namePrompt("ورود به اتاق "+id,"ادامه",()=>connectRoom(id));
}
function connectRoom(id){
 activeRoom=id;const proto=location.protocol==="https:"?"wss:":"ws:";
 socket=new WebSocket(`${proto}//${location.host}/ws/${id}?name=${encodeURIComponent(myName)}`);
 modal(`<span class="kicker">MULTIPLAYER ROOM</span><h2>اتاق ${id}</h2><p class="room-status">در حال اتصال به سرور...</p><div class="room-actions"><button class="muted" onclick="copyInvite()">کپی لینک دعوت</button></div>`);
 socket.onopen=()=>{renderRoomShell();};
 socket.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return;}if(m.type==="error"){modal(`<h2>خطا</h2><p>${escapeHtml(m.message)}</p>`);return;}if(m.type==="welcome"){myPlayerId=m.playerId;}if(m.type==="state"){roomState=m.room;renderRoom();}if(m.type==="chat"){appendChat(m.message);}};
 socket.onclose=()=>{if($("roomStatus"))$("roomStatus").textContent="اتصال قطع شد؛ صفحه را تازه‌سازی کن."};
 socket.onerror=()=>{if($("roomStatus"))$("roomStatus").textContent="خطا در اتصال. دوباره تلاش کن."};
}
function renderRoomShell(){
 modal(`<span class="kicker">LIVE MULTIPLAYER</span><h2>اتاق بازی <span style="color:#ff555e">${activeRoom}</span></h2><div class="players" id="players"></div><div class="room-status" id="roomStatus">منتظر بازیکن دوم...</div><div class="room-board" id="roomBoard"></div><div class="room-actions" style="justify-content:center"><button onclick="copyInvite()">کپی لینک دعوت</button><button class="muted" onclick="copyTelegramInvite()">دعوت در تلگرام</button><button class="muted" onclick="sendRematch()">بازی دوباره</button></div><div class="chat" id="chat"></div><div style="display:flex;gap:7px"><input class="field" id="chatInput" placeholder="پیام برای دوستت..." style="margin:0"><button class="primary" onclick="sendChat()">ارسال</button></div>`);
}
function renderRoom(){
 if(!$("roomBoard"))renderRoomShell();
 const players=roomState.players||[];mySymbol=players.findIndex(p=>p.id===myPlayerId)===0?"X":"O";
 $("players").innerHTML=players.map((p,i)=>`<span class="player-chip">${i===0?"✕":"○"} ${escapeHtml(p.name)} ${p.online?"🟢":"⚪"}</span>`).join("");
 let status=roomState.status==="waiting"?"منتظر بازیکن دوم...":roomState.winner?(roomState.winner==="draw"?"بازی مساوی شد":`بازیکن ${roomState.winner==="X"?"اول":"دوم"} برنده شد!`):(roomState.turn===mySymbol?"نوبت توئه":"نوبت حریفه");
 $("roomStatus").textContent=status;
 $("roomBoard").innerHTML=(roomState.board||Array(9).fill(null)).map((v,i)=>`<button class="cell" onclick="move(${i})" ${roomState.status!=="playing"||v||roomState.turn!==mySymbol?"disabled":""}>${v==="X"?"×":v==="O"?"○":""}</button>`).join("");
 $("chat").innerHTML=(roomState.messages||[]).map(m=>`<div class="chat-line"><b>${escapeHtml(m.name)}:</b> ${escapeHtml(m.text)}</div>`).join("");$("chat").scrollTop=$("chat").scrollHeight;
}
function move(index){if(socket?.readyState===1)socket.send(JSON.stringify({type:"move",index}));}
function sendRematch(){if(socket?.readyState===1)socket.send(JSON.stringify({type:"rematch"}));}
function sendChat(){const input=$("chatInput");if(!input||!input.value.trim())return;if(socket?.readyState===1)socket.send(JSON.stringify({type:"chat",text:input.value}));input.value="";}
function appendChat(m){if(!$("chat"))return;const div=document.createElement("div");div.className="chat-line";div.textContent=`${m.name}: ${m.text}`;$("chat").appendChild(div);}
async function copyInvite(){const link=location.origin+`/g/${activeRoom}`;try{await navigator.clipboard.writeText(link);alert("لینک دعوت کپی شد!");}catch{prompt("لینک دعوت:",link);}}
async function copyTelegramInvite(){const link=location.origin+`/g/${activeRoom}`;const share= `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent("بیا تو CYRUS GAMES با هم بازی کنیم!")}`;if(tg?.openTelegramLink)tg.openTelegramLink(share);else window.open(share,"_blank");}
async function loadLeaders(){try{const r=await fetch("/api/leaderboard");const rows=await r.json();$("leaders").innerHTML=rows.length?rows.map((x,i)=>`<div class="leader-row"><span>${i+1}. ${escapeHtml(x.player_id)} · ${escapeHtml(x.game)}</span><b>${x.best_score}</b></div>`).join(""):"هنوز رکوردی ثبت نشده؛ اولین رکورد رو تو بساز!";}catch{}}
$("profileBtn").onclick=()=>namePrompt("پروفایل بازیکن","ذخیره",()=>{modal(`<h2>پروفایل ذخیره شد</h2><p>${escapeHtml(myName)}</p>`);});
window.addEventListener("popstate",()=>{if(socket){socket.close();socket=null;}});
window.createRoom=createRoom;window.openJoin=openJoin;window.closeModal=closeModal;window.joinRoom=joinRoom;window.move=move;window.copyInvite=copyInvite;window.copyTelegramInvite=copyTelegramInvite;window.sendRematch=sendRematch;window.sendChat=sendChat;
config();loadLeaders();
if(pathRoom){joinRoom(pathRoom[1].toUpperCase());}
