const $=s=>document.querySelector(s), games=[
{id:"reaction",name:"ضربه واکنش",desc:"در لحظه درست لمس کن",cat:"speed",emoji:"⚡"},
{id:"tap",name:"شکار هدف",desc:"هدف‌ها را سریع پیدا کن",cat:"arcade",emoji:"🎯"},
{id:"memory",name:"حافظه نور",desc:"خانه‌های روشن را به خاطر بسپار",cat:"brain",emoji:"🧠"},
{id:"sequence",name:"ترتیب رنگ",desc:"الگو را تکرار کن",cat:"brain",emoji:"🌈"},
{id:"math",name:"حساب برق‌آسا",desc:"جواب محاسبه را سریع بده",cat:"speed",emoji:"➗"},
{id:"maze",name:"هزارتوی نئون",desc:"راه خروج را پیدا کن",cat:"brain",emoji:"🧩"},
{id:"stack",name:"برج تعادل",desc:"بلوک‌ها را دقیق روی هم بگذار",cat:"skill",emoji:"🏗️"},
{id:"dodge",name:"فرار نئونی",desc:"از موانع دوری کن",cat:"arcade",emoji:"💥"},
{id:"click",name:"سرعت انگشت",desc:"در زمان محدود بیشتر لمس کن",cat:"speed",emoji:"👆"},
{id:"orbit",name:"مدار خطر",desc:"در مدار بمان و برخورد نکن",cat:"skill",emoji:"🪐"}];
let scores=JSON.parse(localStorage.cyrusScores||"{}"), total=()=>Object.values(scores).reduce((a,b)=>a+b,0);
function stats(){$("#records").textContent=Object.keys(scores).length;$("#total").textContent=total();if(window.Telegram?.WebApp?.initDataUnsafe?.user?.first_name)$("#hello").textContent="خوش اومدی "+Telegram.WebApp.initDataUnsafe.user.first_name+"؛ وقت رکورد زدنه!"}
function render(filter="all"){$("#games").innerHTML=games.filter(g=>filter==="all"||g.cat===filter).map(g=>`<article class="game" data-id="${g.id}"><div class="emoji">${g.emoji}</div><h3>${g.name}</h3><p>${g.desc}</p><span class="tag">${{speed:"سرعتی",arcade:"آرکید",brain:"فکری",skill:"مهارتی"}[g.cat]}</span></article>`).join("");document.querySelectorAll(".game").forEach(e=>e.onclick=()=>start(e.dataset.id))}
document.querySelectorAll("[data-filter]").forEach(b=>b.onclick=()=>{document.querySelectorAll("[data-filter]").forEach(x=>x.classList.remove("active"));b.classList.add("active");render(b.dataset.filter)});
function save(id,n){scores[id]=Math.max(scores[id]||0,n);localStorage.cyrusScores=JSON.stringify(scores);stats()}
function open(title,desc){$("#modal").classList.remove("hidden");$("#gameContent").innerHTML=`<span class="eyebrow">مینی‌گیم اختصاصی CYRUS</span><h2>${title}</h2><p class="muted">${desc}</p><div class="playarea" id="area"></div><div class="scoreline" id="scoreline">رکورد: ${scores[title]||0}</div>`}
$("#close").onclick=()=>$("#modal").classList.add("hidden");$("#modal").onclick=e=>{if(e.target.id==="modal")$("#modal").classList.add("hidden")};
function start(id){let g=games.find(x=>x.id===id);open(g.name,g.desc);let a=$("#area"),line=$("#scoreline");const btn=(t,fn)=>{let b=document.createElement("button");b.className="action";b.textContent=t;b.onclick=fn;a.append(b);return b};const msg=t=>a.innerHTML=`<div><div class="big">✦</div><b>${t}</b></div>`;
if(id==="reaction"){msg("برای شروع آماده‌ای؟");btn("شروع",()=>{msg("صبر کن تا سبز بشه...");let wait=700+Math.random()*2400,done=false,t=setTimeout(()=>{if(!done){a.innerHTML='<button class="target" id="hit"></button><p>همین الان!</p>';let at=Date.now();$("#hit").onclick=()=>{done=true;let s=Math.max(1,1000-(Date.now()-at));save(id,s);msg("زمان واکنش: "+(Date.now()-at)+" میلی‌ثانیه")}}},wait);a.onclick=()=>{if(!done&&a.textContent.includes("صبر")){done=true;clearTimeout(t);msg("زود زدی! دوباره تلاش کن.")}}})}
else if(id==="tap"){let n=0;function next(){a.innerHTML='<button class="target" id="hit"></button><p>هدف را لمس کن · '+n+'</p>';$("#hit").onclick=()=>{n++;if(n>=15){save(id,n*10);msg("عالی! امتیاز: "+n*10);btn("دوباره",()=>start(id))}else next()}}btn("شروع شکار",next)}
else if(id==="click"){let n=0;a.innerHTML='<div class="big" id="count">۰</div><p>در ۱۰ ثانیه هرچقدر می‌تونی لمس کن</p>';btn("شروع",()=>{n=0;let end=Date.now()+10000;let b=btn("لمس کن!",()=>{if(Date.now()<end){n++;$("#count").textContent=n}else{save(id,n);msg("نتیجه: "+n+" لمس");btn("دوباره",()=>start(id))}});let timer=setInterval(()=>{if(Date.now()>=end){clearInterval(timer);b.disabled=true;save(id,n);line.textContent="امتیاز این دور: "+n}},100)})}
else if(id==="math"){let n=0,correct=0;function q(){if(n===10){save(id,correct*10);msg("نتیجه: "+correct+" از ۱۰");return}let x=2+Math.floor(Math.random()*18),y=1+Math.floor(Math.random()*12),ans=x+y;a.innerHTML=`<div class="big">${x} + ${y} = ؟</div><input class="field" id="answer" type="number" placeholder="جواب"><button class="action" id="check">ثبت جواب</button><p>${n+1} از ۱۰</p>` ;$("#check").onclick=()=>{if(Number($("#answer").value)===ans)correct++;n++;q()}}btn("شروع",q)}
else if(id==="memory"){let seq=Array.from({length:5},()=>Math.floor(Math.random()*9)),i=0;a.innerHTML='<p>این ترتیب را به خاطر بسپار:</p><div class="big">'+seq.map(x=>x+1).join(" · ")+'</div>';btn("حفظ کردم",()=>{a.innerHTML='<input class="field" id="seq" placeholder="اعداد را پشت سر هم بنویس"><button class="action" id="ok">بررسی</button>';$("#ok").onclick=()=>{let ok=$("#seq").value.replace(/\D/g,"")===seq.map(x=>x+1).join("");save(id,ok?100:20);msg(ok?"آفرین! درست بود":"این بار نشد؛ دوباره تلاش کن")}})}
else if(id==="sequence"){let seq=Array.from({length:4},()=>Math.floor(Math.random()*4));a.innerHTML='<p>الگو را به خاطر بسپار:</p><div class="big">'+seq.map(x=>"🟥🟦🟩🟨"[x]).join(" ")+'</div>';btn("شروع پاسخ",()=>{a.innerHTML='<div class="tiles">'+["🟥","🟦","🟩","🟨"].map((x,i)=>'<button class="tile" data-i="'+i+'">'+x+'</button>').join("")+'</div>';let chosen=[];document.querySelectorAll(".tile").forEach(b=>b.onclick=()=>{chosen.push(+b.dataset.i);if(chosen.length===seq.length){let ok=chosen.every((v,i)=>v===seq[i]);save(id,ok?100:20);msg(ok?"الگو را درست پیدا کردی!":"الگو اشتباه بود")}})})}
else if(id==="stack"){let n=0; a.innerHTML='<div class="big" id="height">▰</div><p>با هر لمس یک طبقه به برج اضافه کن</p>';btn("قرار دادن بلوک",()=>{n++;$("#height").textContent="▰".repeat(Math.min(n,12));if(n>=12){save(id,n*10);msg("برج "+n+" طبقه‌ای ساختی!");btn("دوباره",()=>start(id))}})}
else if(id==="dodge"){let n=0,alive=true;a.innerHTML='<div class="big" id="ship">🚀</div><p>هر بار لمس کن تا از مسیر خطر دور شوی</p>';let b=btn("حرکت!",()=>{if(!alive)return;n++;$("#ship").textContent=n%3===0?"💥":"🚀";if(Math.random()<.23||n>=20){alive=false;save(id,n*5);msg("پایان بازی · امتیاز "+n*5);btn("دوباره",()=>start(id))}})}
else if(id==="maze"){let walls=new Set([1,5,8,10,12,16,19,22,25,27,30,34,36,39,42,45]);let pos=0,goal=48;a.innerHTML='<p>با کلیدهای جهت‌دار یا دکمه‌ها به خانه سبز برس</p><div class="maze" id="maze"></div><div><button class="action" id="left">←</button><button class="action" id="up">↑</button><button class="action" id="down">↓</button><button class="action" id="right">→</button></div>';function draw(){let m=$("#maze");m.innerHTML=Array.from({length:49},(_,i)=>'<div class="cell '+(walls.has(i)?"wall ":"")+(i===pos?"player ":"")+(i===goal?"goal":"")+'"></div>').join("")}function move(dx,dy){let x=pos%7+dx,y=Math.floor(pos/7)+dy,p=y*7+x;if(x<0||x>6||y<0||y>6||walls.has(p))return;pos=p;draw();if(pos===goal){save(id,100);msg("از هزارتو خارج شدی!");btn("دوباره",()=>start(id))}}$("#left").onclick=()=>move(-1,0);$("#right").onclick=()=>move(1,0);$("#up").onclick=()=>move(0,-1);$("#down").onclick=()=>move(0,1);draw()}
else if(id==="orbit"){let n=0,alive=true;a.innerHTML='<div class="big" id="orb">🪐</div><p>برای حفظ مدار، به‌موقع لمس کن؛ هر بار سرعت بیشتر می‌شود.</p>';btn("شروع مدار",()=>{n=0;alive=true;let tick=()=>{if(!alive)return;n++;$("#orb").textContent=n%2?"🌑":"🪐";if(n>=15){alive=false;save(id,n*7);msg("مدار پایدار ماند! امتیاز "+n*7)}else setTimeout(tick,Math.max(180,700-n*30))};tick()})}
}
$("#createRoom").onclick=async()=>{let box=$("#roomInfo");box.textContent="در حال ساخت اتاق...";try{let r=await fetch("/api/room",{method:"POST"}).then(x=>x.json());let url=location.origin+"/?room="+encodeURIComponent(r.room);box.innerHTML="کد اتاق: "+r.room+"<br><button class='action' id='copy'>کپی لینک دعوت</button>";$("#copy").onclick=()=>navigator.clipboard.writeText(url)}catch{box.textContent="ساخت اتاق ممکن نشد؛ Worker را منتشر کن."}};
$("#profileBtn").onclick=$("#navProfile").onclick=()=>alert("رکوردهای ذخیره‌شده روی همین دستگاه: "+total());$("#navGames").onclick=()=>$("#games").scrollIntoView({behavior:"smooth"});
if(window.Telegram?.WebApp){Telegram.WebApp.ready();Telegram.WebApp.expand()}stats();render();
/* CYRUS GAMES - live two-player tap duel */
let duelSocket=null, duelRoom=null, duelPlayer=null, duelStarted=false;
function duelPanel(room, invite, status){
 const box=$("#roomInfo");
 box.innerHTML=`<div class="duelbox"><b>⚔️ رقابت زنده دونفره</b><p id="duelStatus">${status}</p><div class="duelscores"><span>تو: <b id="myTaps">0</b></span><span>حریف: <b id="theirTaps">0</b></span></div><button class="action" id="duelTap" disabled>هنوز شروع نشده</button><button class="action" id="duelCopy">کپی لینک دعوت</button><small>کد اتاق: ${room}</small></div>`;
 $("#duelCopy").onclick=()=>navigator.clipboard?.writeText(invite);
 $("#duelTap").onclick=()=>{if(duelSocket?.readyState===1)duelSocket.send(JSON.stringify({type:"tap"}))};
}
function connectDuel(room, isHost){
 duelRoom=room;duelPlayer=(crypto.randomUUID?.()||String(Math.random()).slice(2));
 const invite=location.origin+"/?room="+encodeURIComponent(room);
 duelPanel(room,invite,isHost?"اتاق ساخته شد؛ لینک را برای دوستت بفرست.":"در حال اتصال به اتاق...");
 const proto=location.protocol==="https:"?"wss:":"ws:";
 duelSocket=new WebSocket(proto+"//"+location.host+"/api/room/"+encodeURIComponent(room)+"/ws?player="+encodeURIComponent(duelPlayer));
 duelSocket.onopen=()=>duelSocket.send(JSON.stringify({type:"join",player:duelPlayer}));
 duelSocket.onmessage=e=>{let d;try{d=JSON.parse(e.data)}catch{return}
 if(d.type==="room"){ $("#duelStatus").textContent=d.count===2?"هر دو بازیکن وارد شدند؛ آماده رقابت!":"منتظر بازیکن دوم..."; }
 if(d.type==="start"){duelStarted=true;$("#duelTap").disabled=false;$("#duelTap").textContent="بزن!";$("#duelStatus").textContent="شروع شد! در ۱۰ ثانیه بیشترین لمس را ثبت کن.";}
 if(d.type==="score"){ $("#myTaps").textContent=d.scores?.[duelPlayer]||0; const other=Object.keys(d.scores||{}).find(k=>k!==duelPlayer);$("#theirTaps").textContent=other?d.scores[other]:0;}
 if(d.type==="end"){duelStarted=false;$("#duelTap").disabled=true;$("#duelTap").textContent="پایان رقابت";const mine=d.scores?.[duelPlayer]||0;const other=Object.keys(d.scores||{}).find(k=>k!==duelPlayer);const theirs=other?d.scores[other]:0;$("#duelStatus").textContent=mine>theirs?"🏆 برنده شدی!":mine<theirs?"این بار حریفت برنده شد.":"مساوی شدید!";}
 if(d.type==="full")$("#duelStatus").textContent="این اتاق پر است؛ فقط دو نفر می‌توانند وارد شوند.";
 if(d.type==="error")$("#duelStatus").textContent=d.message||"خطا در اتاق";
 };
 duelSocket.onclose=()=>{if($("#duelStatus"))$("#duelStatus").textContent="اتصال قطع شد؛ صفحه را تازه‌سازی کن."};
}
$("#createRoom").onclick=async()=>{const box=$("#roomInfo");box.textContent="در حال ساخت اتاق...";try{const r=await fetch("/api/room",{method:"POST"}).then(x=>x.json());if(!r.room)throw Error();history.replaceState(null,"","/?room="+encodeURIComponent(r.room));connectDuel(r.room,true)}catch{box.textContent="ساخت اتاق ناموفق بود."}};
const invitedRoom=new URLSearchParams(location.search).get("room");
if(invitedRoom)connectDuel(invitedRoom,false);
