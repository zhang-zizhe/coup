'use strict';
const $=s=>document.querySelector(s), main=$('main'),modal=$('#modal');
const phone=$('meta[name="phone"]')?.content;
const web=window.CoupWeb;
const icons={
  swap:'M3 7h18l-5-5M21 17H3l5 5',
  coin:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7l4 5-4 5-4-5z',
  aid:'M4 20h16M6 17V9m6 8V9m6 8V9M2 7l10-5 10 5z',
  coup:'M5 21l5-5m-6-5 9 9M8 15 18 4l4-1-1 4-10 10M4 18l3 3',
  history:'M3 10a9 9 0 1 1 1 7M3 4v6h6m3-3v5l4 2',
  hide:'M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  check:'M4 12l5 5L20 6',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  wifi:'M2 8a16 16 0 0 1 20 0 M5 12a11 11 0 0 1 14 0 M8.5 15.8a5.5 5.5 0 0 1 7 0 M12 19h.01',
  dice:'M4 5l12-3q2-.5 2.5 1.5L22 16q.5 2-1.5 2.5L8 22q-2 .5-2.5-1.5L2 8q-.5-2 2-3ZM7 8.8l.2.7m7-2.7.2.7m-5 8.7.2.7m7-2.7.2.7M12 11.5l.2.7',
  user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0',
  group:'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20a8 6 0 0 1 16 0M17 5q6 3 0 6m2 4q3 1 3 5',
  time:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2',
  plus:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 7v10M7 12h10',
  enter:'M11 4h9v16h-9M3 12h12m-5-5 5 5-5 5',
  close:'M5 5l14 14M5 19 19 5',
  sound:'M3 9h4l6-5v16l-6-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  mute:'M3 9h4l6-5v16l-6-5H3zM16 9l6 6m-6 0 6-6',
  mask:'M2 5q10 4 20 0v6q0 4-6 6l-4-2-4 2q-6-2-6-6zM6 10l3 1m6 0 3-1',
  copy:'M9 8h11v13H9zM5 16H3V3h11v2',
  bot:'M3 9q0-2 2-2h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2zM12 7V3h-2M8 12v2m8-2v2',
  eye:'M2 12q10-15 20 0-10 15-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  cards:'M9 6h11v15H9zM6 18l-3-14 10-2 .4 1',
  sand:'M5 3h14M5 21h14M7 3q-1 6 5 9-6 3-5 9m10-18q1 6-5 9 6 3 5 9',
  full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
};
const icon=n=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[n]}"/></svg>`;
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(action,label,cls='',disabled=false)=>`<button type="button" class="${cls}" data-do="${action}" ${disabled?'disabled':''}>${label}</button>`;
function pick(a){return a[Math.floor(Math.random()*a.length)]}
const randomName=()=>pick(['夜','流金','零号','暮色','静默','黑','银','赤','孤','霜'])+pick(['伯爵','猎人','公子','访客','信使','玫瑰','骑士','诗人','先生','旅者']);
let name=localStorage.coupAlias||randomName();
let code=new URL(location.href).searchParams.get('room')||'';
let session=web?web.resume:JSON.parse(sessionStorage.coupSeat||'null');
if(code&&session?.code!==code) session=null;
let st=null,net=null,ip,connected=false,polling=false,busy=false,sound=localStorage.coupSound!=='0';
const hotspotIP='172.20.10.1';
let manualIP=false;
let hidden=false,selected=[],toastTimer,ctx;
function toast(msg) {
  if(modal.open){
    let status=modal.querySelector('[role=status]');
    if(!status) {
      status=document.createElement('p');
      status.setAttribute('role','status');
      status.style.color='#ffbe95';
      modal.querySelector('.inside').append(status);
    }
    status.textContent=msg;
    return;
  }
  const t=$('#toast');
  t.textContent=msg;t.classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),3200);
}
function soundFx(freq=520) {
  if(!sound) return;
  try {
    ctx??=new AudioContext();
    const osc=ctx.createOscillator(),vol=ctx.createGain();
    osc.frequency.value=freq;
    vol.gain.value=.035;
    vol.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.23);
    osc.connect(vol).connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.24);
  }catch{}
}
async function api(payload) {
  if(web)return web.api(payload);
  const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout?.(6000)});
  if(!r.ok) throw Error();
  const data=await r.json();
  if(!connected) {connected=true;bar()}
  return data;
}
function clearRoom() {
  session=st=null;if(!web)sessionStorage.removeItem('coupSeat');
  cleanURL();
  code='';modal.close();render();
}
function cleanURL(){
  if(location.protocol!=='file:')history.replaceState(null,'',location.pathname);
}
async function request(type,params={}) {
  if(type==='poll'?(busy||polling):busy) return;
  if(type==='poll') polling=true;else busy=true;
  const old=session;
  const opening=web&&['join','create','solo'].includes(type);
  const submit=opening&&$('[data-do="'+type+'"]');
  if(submit){submit.disabled=true;submit.textContent=type==='solo'?'正在准备…':'正在连接 '+web.lines[web.route][0]+'…'}
  try {
    const data=await api({...session,type,serial:st?.serial,rev:st?.rev,...params});
    if(type==='poll'&&old!==session) return;
    if(data.left||(data.expired&&session)) clearRoom();
    if(data.error) {toast(data.error);return}
    if(!data.state||st&&data.state.rev<st.rev) return;
    const s=data.state;
    if(data.token) {
      session={code:s.code,token:data.token};if(!web)sessionStorage.coupSeat=JSON.stringify(session);
      if(['create','join','solo'].includes(type)) {localStorage.coupAlias=name;modal.close();cleanURL()}
    }
    const phaseChanged=st?.serial!==s.serial||st?.phase!==s.phase;
    if(phaseChanged) {
      selected=[];
      if(s.phase==='lobby') hidden=false;
      if(st&&s.actions?.length) soundFx(860);
      if(st?.phase==='lobby'||s.phase==='lobby'||modal.dataset.decision==='1')modal.close();
    }
    st=s;
    render();
    if(phaseChanged&&window.innerWidth<=820&&(s.actions?.length||s.winner||s.round===1||s.phase==='lobby'))window.scrollTo(0,0);
  }catch(e){
    if(!(e instanceof TypeError||e.name==='TimeoutError')) console.error(e);
    connected=false;bar();
    if(type!=='poll') toast(web?e.message:phone?'无法连接，请确认开房手机保持游戏界面，所有人连接同一 Wi-Fi。':'无法连接牌桌，请检查网络后重试');
  }finally {
    if(submit?.isConnected){
      submit.disabled=false;
      submit.innerHTML=type==='join'?'进入房间':type==='create'?icon('plus')+'创建房间':icon('bot')+'本机试玩';
    }
    if(type==='poll') polling=false;else busy=false;
  }
}
function webOptions(){
  if(web.onlyLocal)return btn('solo',icon('bot')+'开始本机游戏','hero gold')+'<p class="phoneHint">本机离线 · 与电脑玩家同桌</p>';
  return btn('create',icon('plus')+'创建房间','hero gold')+
    btn('joinOpen',icon('enter')+'加入房间','hero navy')+
    `<div class="webActions">${btn('solo',icon('bot')+'本机试玩','plain')}${btn('downloads',icon('download')+'下载本地版','plain')}</div>`;
}
function downloads(){
  openModal('下载本地版',`<p>有网时，大家用 Safari 打开当前网页即可联机。没有互联网时，选一种本地玩法。</p>
    <a href="downloads/coup.zip?v=1.1.1" download class="download">${icon('download')} iPhone 局域网版</a>
    <p class="small">仅房主需要安装 <a href="https://apps.apple.com/cn/app/a-shell-mini/id1543537943" target="_blank" rel="noopener noreferrer">a-Shell mini</a>。在「文件」中解压，移动 coup.py 到「我的 iPhone → a-Shell mini」。打开应用，粘贴运行下面这行命令。</p>
    <code class="launch">python3 ~/Documents/coup.py</code>
    <p class="small">允许访问本地网络，保持开房页面在前台，其他人连同一 Wi-Fi 后扫码加入。若开房手机同时开个人热点，让朋友先连上热点，再在房间点「本机开热点」。</p>
    <a class="download" download href="downloads/coup-lan.zip">${icon('download')} 电脑局域网版</a>
    <p class="small">电脑安装 Node.js 18 或更新版本，解压后运行 start.bat 或 start.command。手机连同一 Wi-Fi 扫码即可玩。</p>
    <a class="download" download href="downloads/coup-offline.zip">${icon('download')} 单机版 HTML 压缩包</a>
    <p class="small">解压后在电脑浏览器打开 coup.html，可离线与电脑玩家对局。也可<a href="downloads/coup.html">直接打开单机版</a>。</p>`);
}
function connectionSettings(){
  openModal('连接设置',`<p>所有人选同一条线路，扫码时自动匹配。开房和加入房间需要互联网。</p>
    ${web.lines.map(([label],i)=>btn('route:'+i,(i===web.route?'✓ ':'')+label,'block '+(i===web.route?'gold':'outline'))).join('')}
    <p class="small">由房主的浏览器主持游戏。公共 MQTT 服务转发加密消息。房号和连接信息可能公开，建议扫码入房，只与认识的玩家同桌。</p>`);
}
function openModal(title,body,wide=false) {
  modal.dataset.decision='';modal.className=wide?'wide':'';
  modal.innerHTML=`<div class="modalhead"><h2>${title}</h2>${btn('close',icon('close')+'<span class="sr">关闭</span>','plain')}</div><div class="inside">${body}</div>`;
  modal.showModal();modal.scrollTop=0;
}
function joinOpen(){
  openModal('加入房间',`<label for="joinName">玩家昵称</label><input id="joinName" maxlength="10" value="${esc(name)}" placeholder="输入昵称">
    <label for="code">房间号</label><input id="code" inputmode="numeric" maxlength="4" placeholder="0000" value="${esc(code)}">
    ${btn('join','进入房间','gold block')}<p class="small">${web?'当前线路为 '+web.lines[web.route][0]+'，请和房主保持一致。':'请使用房主分享的局域网地址，并连接同一网络。'}</p>`);
  $('#code').focus();
}
const inviteURL=()=>web?web.invite():`http://${ip}:${net?.port||location.port}/?room=${st.code}`;
async function loadQR() {
  const qr=$('#qr');
  if(!qr||(!web&&!ip))return;
  try{const r=await api({type:'qr',url:inviteURL()});if(r.svg) qr.innerHTML=r.svg}catch{}
}
function webInvite() {
  if(web.solo)return `<div class="practice">${icon('bot')}<h2>本机试玩</h2><p class="small">已加入电脑玩家。<br>可调整人数后开局。</p></div>`;
  return `<div class="small">房 间 号</div><strong>${st.code}</strong>
    <div id="qr"></div><h3>扫码加入牌桌</h3>
    <p class="small">线路 ${web.route+1} · ${web.lines[web.route][0]}</p>
    ${btn('copy',icon('copy')+' 复制邀请链接','outline')}
    <p class="small">${host()?'保持网页在前台，开局前核对昵称。':'房主暂离时请等对方回到页面。'}</p>
    ${web.noSave?'<p class="small">当前浏览器无法保存进度，请勿刷新。</p>':''}`;
}
function phoneAddress(){
  const hotspot=ip===hotspotIP;
  return `<div class="addressTools">
    ${btn('hotspot',icon('wifi')+'本机开热点',hotspot?'gold':'outline')}
    ${btn('editIP','手动填 IP','outline')}</div>
    <p class="small">${hotspot?'请朋友在「无线局域网 → 热点旁的 ⓘ」核对「路由器」。若与上方地址不同，点「手动填 IP」修改。':'这台手机也在开个人热点？请朋友先连上热点，再点「本机开热点」。'}</p>
    <p class="phoneHint">请保持此页面打开，勿刷新或锁屏。</p>`;
}
function editIP(){
  const keys=['1','2','3','4','5','6','7','8','9','.','0','删除'];
  openModal('手动填 IP',`<p class="small">本机开热点时，填朋友手机上该热点的「路由器」地址。连接 Wi-Fi 时，填开房手机的「IP 地址」。</p>
    <div class="ipEntry"><input id="phoneIP" type="text" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="15" aria-label="邀请 IP 地址" placeholder="点下方数字填写" value="${ip||''}">
    ${btn('ipKey:clear','清空','plain')}</div>
    <div class="ipPad">${keys.map(k=>btn('ipKey:'+k,k)).join('')}</div>
    ${btn('setIP','更新二维码','gold block')}
    ${btn('autoIP','重新自动识别','plain block')}`);
}
function useIP(address){
  manualIP=true;
  ip=address;
  if(modal.open)modal.close();
  lobby();
}
const person=id=>st.players.find(p=>p.id===id),me=()=>person(st.me),host=()=>st.me===st.host;
const nickname=id=>esc(person(id)?.name||'');
const portrait=(r,cls='')=>`<i class="portrait ${r===5?'inquisitor':''} ${cls}" style="--x:${r===5?50:r*25}%;--accent:${ROLES[r].color}" aria-hidden="true"></i>`;
const sideBadge=p=>p.side==null?'':`<span class="side side${p.side}">${SIDES[p.side]}</span>`;
const emblem=`<svg class="emblem" viewBox="0 0 44 38" aria-hidden="true"><path d="m22 2 5 9-5 15-5-15zm-6 26L2 8l10 4 7 16zm12 0L42 8l-10 4-7 16zm-14 3h16l-8 5z"/></svg>`;
const card=(r,cls='')=>`<div class="card ${cls}" style="--accent:${ROLES[r].color}">${portrait(r)}<div class="cardName"><b>${ROLES[r].name}</b><small>${ROLES[r].en}</small></div></div>`;
function bar(){
  const status=web?.status()||(connected?'局域网':'连接中');
  $('#bar').innerHTML=`<div class="logo">${emblem}<b>COUP</b>${st?`<span>${web?.solo?'单机':'#'+st.code}</span>`:''}</div>
    <div class="tools">${st?`<small class="connection"><i class="dot ${['连接中','等待房主'].includes(status)?'off':''}"></i>${status}</small>`:''}
      ${btn('rules',icon('book')+'游戏规则','guide')}
      ${btn('sound',icon(sound?'sound':'mute')+'<span class="sr">音效</span>','circle')}
      ${st?btn('exit',icon('enter')+'<span class="sr">离开</span>','circle'):document.fullscreenEnabled?btn('full',icon('full')+'<span class="sr">全屏</span>','circle'):''}</div>`;
}
function home(){
  main.innerHTML=`<div class="entrance">
    <div class="brand"><h1>政变</h1><div class="subtitle"><i></i>COUP<i></i></div></div>
    <div class="fan" aria-hidden="true">${[3,2,0,1,4].map((r,i)=>`<div class="fanCard" style="--n:${i-2};--z:${3-Math.abs(i-2)}">${card(r)}</div>`).join('')}</div>
    <div class="login">
    <div class="meta"><span>${icon('group')} 2–10 人</span><i></i><span>${icon('time')} 约 15 分钟起</span><i></i><span>${icon('cards')} 含扩展</span></div>
    <div class="inputbox"><label for="name">${icon('user')}昵称</label><input id="name" maxlength="10" autocapitalize="off" autocomplete="off" value="${esc(name)}" placeholder="输入昵称">${btn('random',icon('dice')+'<span class="sr">随机昵称</span>','plain')}</div>
    ${web?webOptions():`${phone==='guest'?'':btn('create',icon('plus')+'创建房间','hero gold')}
    ${phone==='host'?'<p class="phoneHint">请保持此页打开，勿刷新或锁屏。<br>若使用个人热点，开房后点「本机开热点」。</p>':btn('joinOpen',icon('enter')+'加入房间',phone?'hero gold':'hero navy')}`}
    </div>
    <div class="lineStatus">${web&&!web.onlyLocal?btn('lines','<i class="dot"></i> 联机线路 · '+web.lines[web.route][0]+'　⌄','plain'):'<span><i class="dot"></i> '+(web?'离线版':phone==='host'?'iPhone 开房端':'局域网联机')+'</span>'}</div>
  </div>`;
}
function rules(){
  openModal('游戏规则',`<p>每人有 2 张暗牌，每张代表 1 点影响力。失去影响力时，自己选 1 张翻开，永久失效。两张都翻开就出局，金币归还国库。<b>最后留在场上的人获胜。</b></p>
  <h3>轮到你时，选一个行动</h3>
  <p>收入拿 1 金，外援拿 2 金。花 7 金发动政变，指定一人失去 1 点影响力。政变无法阻挡，回合开始时有 10 金或更多必须政变。</p>
  <h3>也可以声称拥有任意角色</h3>
  <p>手里没有也能诈唬。没人质疑就无需亮牌。${st?'本桌使用'+(st.variants.inquisitor?'审判官':'大使')+'，'+(st.variants.factions?'启用':'未启用')+'阵营模式。':''}</p>
  ${ROLES.map((r,i)=>st&&!rolesFor(st.variants).includes(i)?'':`<div class="roleRef">${portrait(i)}<div><b style="color:${r.color}">${r.name}</b><br>${r.skill} · ${r.block}</div></div>`).join('')}
  <p>窃取时对方只有 1 金就拿 1 金。换牌时从手中暗牌和新牌中任选，保留原有数量的暗牌，其余洗回宫廷。</p>
  <h3>先质疑，再阻止</h3>
  <p>任何其他在场玩家都可质疑角色声明。被质疑者可以亮出对应暗牌，洗回宫廷后随机补 1 张。质疑者失去 1 点影响力。不能或不愿证明时，声明者失去 1 点，行动取消并退费。</p>
  <p>公爵能阻止外援。只有目标能阻止刺杀或窃取。反制也能诈唬和被质疑，反制失败则执行原行动。成功阻止刺杀不退 3 金。质疑刺客失败或假冒伯爵夫人被识破，可能一次失去两张牌。</p>
  <h3>可选扩展 · 审判官</h3>
  <p>用审判官替换所有大使。可抽 1 张再还 1 张，或审查一名对手。对方选一张暗牌仅向你展示，你可以让对方保留，或要求先抽新牌再还旧牌。两种行动都可被质疑。审判官也能阻止窃取。</p>
  <h3>可选扩展 · 阵营</h3>
  <p>先手选保皇派或改革派，其他人按座次交替分派。两派都在场时，不得对同阵营玩家政变、刺杀、窃取、审查或阻止其外援。只剩一派时解除限制。质疑不受阵营限制，仍只有一人获胜。</p>
  <p>转派花 1 金改变自己的阵营，策反花 2 金改变另一人的阵营。费用进入公款池。这两种行动不能质疑或阻止。</p>
  <p>侵吞公款需声明自己没有公爵。若遭质疑，可以亮出全部暗牌证明，再全部洗回并补牌，质疑者失去 1 点影响力。放弃证明或有公爵则本人失去 1 点，公款留在池中。</p>
  <h3>开局与谈判</h3>
  <p>2–10 人每种角色 3 张，7–8 人各 4 张，9–10 人各 5 张。总共 50 金。每人起始 2 金，双人局先手只有 1 金。首局按入座顺序，下一局由上局赢家先手。双人选牌变体中，每人先从独立的五种角色中暗选 1 张，再从第三套各发 1 张，剩 3 张组成宫廷。</p>
  <p>可自由谈判，承诺没有约束力。不得私下展示手牌、赠送或借贷金币。</p>`,true);
}
function lanInvite(){
  return `<div class="small">房 间 号</div><strong>${st.code}</strong>
    ${ip?`<div id="qr"></div><h3>扫码加入牌桌</h3><p class="small">${phone==='host'&&ip===hotspotIP?'连上这台 iPhone 的热点后扫码':'同一 Wi-Fi 下扫码或打开邀请链接'}</p>
    ${net?.ips.length>1?`<select id="address">${net.ips.map(a=>`<option ${a===ip?'selected':''}>${a}</option>`).join('')}</select>`:''}
    ${btn('copy',icon('copy')+'复制邀请链接','outline')}<small class="url">${inviteURL()}</small>`:phone==='host'?'<p>请选择邀请地址以生成二维码</p>':'<p>未识别到局域网地址，请检查网络。</p>'}
    ${phone==='host'?phoneAddress():''}`;
}
function expansion(key,title,detail,art){
  const on=!!st.variants[key];
  return `<button type="button" class="expansion" data-do="variant:${key}" role="switch" aria-checked="${on}" aria-label="${title}" ${host()?'':'disabled'}>
    ${art}<span><b>${title}</b><small>${detail}</small></span><i class="switch"></i></button>`;
}
function lobby(){
  const n=st.players.length;
  const roles=rolesFor(st.variants);
  const seats=st.players.map((p,i)=>`<div class="seat">${portrait(roles[i%roles.length])}
    <div><b>${esc(p.name)}${p.id===st.me?' · 我':''}</b><small>${p.bot?'电脑':!p.online?'离线':p.id===st.host?'房主':'已入座'}${p.id===st.first?' · 先手':''}</small></div>
    ${host()&&p.id!==st.me?btn('remove:'+p.id,icon('close')+'<span class="sr">移除</span>','plain'):''}</div>`).join('');
  main.innerHTML=`<section class="panel room"><div class="invite">${web?webInvite():lanInvite()}</div>
    <div class="seating"><div class="split"><h2>等候入座 <small>${n} / ${MAX_PLAYERS}</small></h2>${host()?btn('bot',icon('bot')+'添加电脑','outline',n>=MAX_PLAYERS):''}</div>
    <div class="seats ${n>6?'crowded':''}">${seats}${n<MAX_PLAYERS?'<div class="empty">等待加入</div>':''}</div>
    <div class="split expansionTitle"><h3>扩展玩法</h3><small>${copiesFor(n)*5} 张牌 · 每种 ${copiesFor(n)} 张</small></div>
    ${expansion('inquisitor','审判官','替换大使，可查验对手暗牌',portrait(5))}
    ${expansion('factions','阵营模式','保皇派与改革派，可转派或策反',emblem)}
    ${n===2?`<div class="duel">${[false,true].map(on=>`<button data-do="draft:${Number(on)}" aria-pressed="${on===!!st.variants.draft}" ${host()?'':'disabled'}>${on?'双人选牌':'经典对局'}</button>`).join('')}</div>
      <p class="small">先手 1 金，后手 2 金。${st.variants.draft?'各自秘密选 1 张，再随机发 1 张。':'每人随机获得 2 张暗牌。'}</p>`:
      '<p class="small">牌数随人数调整。两人入座时可选双人选牌。</p>'}
    ${host()?btn('start',n<2?'至少 2 人开局':'开始游戏','gold block',n<2||st.players.some(p=>!p.online)):'<p>等待房主开始游戏…</p>'}</div></section>`;
  loadQR();
}
const coins=n=>`<span class="coins">${icon('coin')}${n}</span>`;
function table(){
  const same=st.variants.factions&&st.phase!=='allegiance'&&new Set(st.players.filter(p=>p.count).map(p=>p.side)).size===1;
  return `<div class="split"><h2>议事厅</h2><small>宫廷 ${st.stock} 张　国库 ${st.treasury} 金</small></div>
    ${st.variants.factions?`<div class="reserve split"><span>公款池 ${coins(st.reserve)}</span><small>${st.phase==='allegiance'?'待选阵营':same?'仅剩一派 · 可互相攻击':'两派在场 · 只能攻击对立阵营'}</small></div>`:''}
    <div class="players">${st.players.map((p,i)=>`<div class="player ${st.current===p.id&&!st.winner?'current':''} ${!p.count?'out':''}">
      <div class="split"><b>${esc(p.name)}${p.id===st.me?' · 我':''}</b>${coins(p.coins)}</div>
      <div class="influence">${sideBadge(p)}${Array.from({length:p.count},()=>`<i class="back" aria-label="暗牌">${emblem}</i>`).join('')}${p.shown.map(r=>`<span>${ROLES[r].name}</span>`).join('')}
      <small>${!p.count?'出局':!p.online?'离线':p.bot?'电脑':String(i+1).padStart(2,'0')}</small></div></div>`).join('')}</div>`;
}
function hand(){
  return `<div class="split"><h3>我的暗牌　${coins(me().coins)} ${sideBadge(me())}</h3>
    ${me().count?btn('hidden',icon('hide')+(hidden?'查看':'隐藏'),'plain'):''}</div>
    <div class="hand">${!me().count?'<small>你已出局，仍可旁观。</small>':st.hand.filter(r=>r!==null).map(r=>hidden?`<div class="covered">${emblem}</div>`:`<button class="held" data-do="role:${r}">${portrait(r)}<div><b>${ROLES[r].name}</b><small>${ROLES[r].skill}</small></div></button>`).join('')}</div>`;
}
function moves(){
  const forced=me().coins>=10;
  const list=Object.entries(movesFor(st.variants));
  const tile=([key,m])=>btn('move:'+key,`${m.role!=null?portrait(m.role):icon(m.icon)}
    <div><b>${m.name}</b><small>${m.role!=null?ROLES[m.role].name:m.detail}</small></div><strong>${m.negative?'+'+st.reserve:m.amount}</strong>`,'move',!st.actions.some(a=>a.key===key));
  return `<h2>轮到你行动</h2><p class="small">${forced?'你有至少 10 金，本回合必须发动政变。':'选一项行动。你可以声称自己拥有任意角色。'}</p>
  <div class="moves">${list.slice(0,3).map(tile).join('')}</div>${forced?'':`<h4>声明角色</h4><div class="moves">${list.filter(([,m])=>m.role!=null).map(tile).join('')}</div>
  ${st.variants.factions?`<h4>阵营行动 · 公款池 ${st.reserve} 金</h4><div class="moves politics">${list.slice(-3).map(tile).join('')}</div>`:''}`}`;
}
function choices(){
  const MOVES=movesFor(st.variants);
  const a=st.actions,p=st.pending,who=nickname(st.current);
  if(st.winner)return `<div class="victory">${emblem}<h2>${st.winner===st.me?'你赢了':nickname(st.winner)+' 获胜'}</h2><p>最后的影响力留在了 ${nickname(st.winner)} 手中</p>
    ${host()?btn('reset','返回房间再来一局','gold block'):'<small>等待房主重开</small>'}</div>`;
  if(!a.length){
    const waiting=st.wait.map(nickname).join('、');
    const label={draft:'暗选角色',allegiance:'选择起始阵营',turn:'行动',challenge:'决定是否质疑',block:'决定是否阻止',challengeBlock:'决定是否质疑反制',proof:'回应质疑',loss:'翻开一张牌',exchange:'选择保留的牌',offer:'选择一张牌供审查',inspect:'审查暗牌'}[st.phase];
    return `<h2>${st.phase==='draft'?'已锁定 '+ROLES[st.pick].name:'等待回应'}</h2>
      <p>${waiting} 正在${label}</p>${p?`<p class="small">当前行动　${who}${p.target?' → '+nickname(p.target):''} · ${MOVES[p.key].name}</p>`:''}`;
  }
  if(hidden&&['loss','exchange','proof','offer','inspect'].includes(st.phase))return '<h2>请查看你的暗牌</h2>'+btn('hidden','显示暗牌并继续','gold block');
  if(st.phase==='allegiance')return `<h2>选择起始阵营</h2><p>你是先手。其他人将从你下家开始交替加入两派，最终只有一人获胜。</p>
    <div class="answers">${a.map((o,i)=>btn('answer:'+i,SIDES[o.side],'side'+o.side)).join('')}</div>`;
  if(st.phase==='offer')return `<h2>${who} 正在审查你</h2><p>选一张暗牌，仅向审判官展示。对方可以要求你换掉它。</p>
    <div class="picks">${a.map((o,i)=>btn('answer:'+i,card(st.hand[o.slot])+'<small>展示这张</small>','pick')).join('')}</div>`;
  if(st.phase==='inspect')return `<h2>审查结果</h2><div class="detail inspection">${card(st.examined)}<div><b>${nickname(p.target)} 展示了${ROLES[st.examined].name}</b>
    <p class="small">只有你和对方知道这张牌。强制换牌会让对方先抽一张新牌，再把旧牌洗回宫廷。</p></div></div>
    <div class="answers">${btn('answer:0','归还原牌','outline')}${btn('answer:1','强制换牌','gold')}</div>`;
  if(st.phase==='turn')return moves();
  if(st.phase==='draft')return `<h2>秘密选择一名角色</h2><p class="small">还会随机获得另一张牌。对手看不到你的选择。</p>
    <div class="picks">${a.map((o,i)=>btn('answer:'+i,card(o.role)+'<small>'+ROLES[o.role].skill+'</small>','pick')).join('')}</div>`;
  if(st.phase==='exchange'){
    const need=me().count;
    return `<h2>保留 ${need} 张暗牌</h2><p class="small">未选中的 ${st.pool.length-need} 张会洗回宫廷。可以保留原牌。</p>
      <div class="picks">${st.pool.map((r,i)=>btn('select:'+i,card(r)+`<small>${selected.includes(i)?'✓ 已选':i<need?'原牌':'新牌'}</small>`,'pick '+(selected.includes(i)?'picked':''))).join('')}</div>
      ${btn('keep','确认保留 · '+selected.length+' / '+need,'gold block',selected.length!==need)}`;
  }
  if(st.phase==='loss')return `<h2>失去 1 点影响力</h2><p>${st.reason}。请选择一张牌永久翻开。</p>
    <div class="picks">${a.map((o,i)=>btn('answer:'+i,card(st.hand[o.slot])+'<small>翻开这张</small>','pick')).join('')}</div>`;
  if(st.phase==='proof'){
    if(p.key==='embezzle')return `<h2>${nickname(st.dispute.challenger)} 质疑你持有公爵</h2>
      <p>${a.length>1?'亮出全部暗牌证明没有公爵，再洗回并补牌。你也可以放弃证明。':'你持有公爵，无法证明。公款留在池中。'}</p>
      ${a.map((o,i)=>btn('answer:'+i,o.type==='show'?'亮出全部暗牌并补牌':'放弃证明，失去影响力',o.type==='show'?'gold block':'outline block')).join('')}`;
    const r=ROLES[st.dispute.role].name;
    return `<h2>${nickname(st.dispute.challenger)} 质疑你</h2><p>${a.length>1?'亮出'+r+'后洗回宫廷，随机补 1 张。也可以放弃证明。':'你没有'+r+'，将失去 1 点影响力。'}</p>
      ${a.map((o,i)=>btn('answer:'+i,o.type==='show'?'亮出'+r+'并补牌':'放弃证明，失去影响力',o.type==='show'?'gold block':'outline block')).join('')}`;
  }
  const m=MOVES[p.key],what=who+ (p.target?' 对 '+nickname(p.target):'')+' 发动'+m.name;
  if(st.phase==='block')return `<h2>要阻止${m.name}吗？</h2><p>${what}。反制可以诈唬，也可能被质疑。</p>
    ${a.map((o,i)=>btn('answer:'+i,o.type==='pass'?'不阻止':'声明'+ROLES[o.role].name+'并阻止',o.type==='pass'?'outline block':'gold block')).join('')}`;
  if(m.negative)return `<h2>你认为 ${who} 有公爵吗？</h2><p>对方声明没有公爵，要拿走公款池中的 ${st.reserve} 金。若对方亮出全部暗牌证明清白，你将失去 1 点影响力。</p>
    <div class="answers">${btn('answer:0','不质疑','outline')}${btn('answer:1','发起质疑','gold')}</div>`;
  const counter=st.phase==='challengeBlock',r=ROLES[counter?p.blockRole:m.role].name;
  return `<h2>要质疑${r}身份吗？</h2><p>${counter?nickname(p.blocker)+' 声称是'+r+'，要阻止'+who+'的'+m.name:what+'，声称自己是'+r}。</p>
    <p class="small">质疑失败将失去 1 点影响力。${!counter&&m.blocks&&p.target===st.me?'不质疑后仍可阻止。':''}</p>
    <div class="answers">${btn('answer:0','不质疑','outline')}${btn('answer:1','发起质疑','gold')}</div>`;
}
function game(){
  const draft=st.phase==='draft';
  const picking=st.actions.length&&['exchange','loss','offer','inspect','allegiance'].includes(st.phase);
  const focus=!draft&&!!(st.actions.length||st.winner);
  main.innerHTML=`<div class="board ${draft?'draft':picking?'picking':''} ${focus?'focus':''}">
    <div class="round split"><b>${draft?'双人选牌':st.phase==='allegiance'?'分配阵营':st.winner?'对局结束':'第 '+st.round+' 回合 · '+nickname(st.current)}</b><div>${focus?btn('overview','全桌','plain overview'):''}${btn('history',icon('history')+'记录','plain')}</div></div>
    ${draft?'':`<div class="panel table">${table()}</div><div class="panel private">${hand()}</div>`}
    <section class="panel choice ${st.actions.length?'active':''}" aria-live="polite">${choices()}</section>
    <section class="panel ledger"><h3>牌局动态</h3>${historyRows(5)}${phone==='host'?'<small>开房手机请勿刷新或锁屏</small>':''}</section></div>`;
}
const historyRows=n=>st.log.slice(0,n).map(l=>`<div class="row"><small>${l.turn||'•'}</small>${esc(l.text)}</div>`).join('');
function render(){
  bar();
  document.body.className=!st?'home':st.phase==='lobby'?'lobby':'game';
  if(!st)home();
  else if(st.phase==='lobby')lobby();
  else game();
}
function moveModal(key){
  const m=movesFor(st.variants)[key];
  const options=st.actions.map((a,i)=>({...a,i})).filter(o=>o.key===key);
  if(!options.length)return;
  const info={coup:'花费 7 金，目标直接失去 1 点影响力。',kill:'先付 3 金。被质疑成功时退款，被阻止不退。',steal:'拿走目标至多 2 金。'+m.detail+'。',swap:m.detail+'，可以保留原牌。',tax:'从国库拿 3 金。',
    convert:'向公款池支付 1 金，转为'+SIDES[1-me().side]+'。',convertOther:'向公款池支付 2 金，改变一名玩家的阵营。',embezzle:'声明没有公爵，拿走公款池中的 '+st.reserve+' 金。若遭质疑，需要亮出全部暗牌证明，否则失去 1 点影响力。'}[key]||m.detail;
  openModal(m.name,`${m.role!=null?`<div class="roleRef">${portrait(m.role)}声称你有${ROLES[m.role].name}</div>`:''}<p>${info}</p>${m.target?'<h3>选择目标</h3>':''}
  ${options.map(o=>btn('answer:'+o.i,o.target?nickname(o.target)+sideBadge(person(o.target))+coins(person(o.target).coins)+'　'+person(o.target).count+' 张暗牌':'确认'+m.name,'block '+(o.target?'outline target':'gold'))).join('')}`);
  modal.dataset.decision='1';
}
async function handle(action){
  const [op,arg]=action.split(':'),i=Number(arg);
  if(op!=='sound') soundFx();
  switch(op) {
    case 'random':$('#name').value=name=randomName();return;
    case 'rules':return rules();
    case 'sound':sound=!sound;localStorage.coupSound=sound?'1':'0';soundFx();bar();return;
    case 'full':
      try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
      catch{toast('当前浏览器不支持全屏')} return;
    case 'create':return request(op,{name});
    case 'solo':return request(op,{name});
    case 'downloads':return downloads();
    case 'lines':return connectionSettings();
    case 'route':
      if(busy)return;
      web.setRoute(i);modal.close();home();return;
    case 'joinOpen':return joinOpen();
    case 'join':name=$('#joinName').value;code=$('#code').value.trim();if(!/^\d{4}$/.test(code)) return toast('请输入 4 位房间号');return request(op,{name,code});
    case 'close':return modal.close();
    case 'bot':case 'start':return request(op);
    case 'hotspot':return useIP(hotspotIP);
    case 'autoIP':manualIP=false;modal.close();return network();
    case 'editIP':return editIP();
    case 'ipKey':{
      const input=$('#phoneIP');
      const prefix=input.dataset.edited?input.value:'';
      input.value=arg==='clear'?'':arg==='删除'?input.value.slice(0,-1):(prefix+arg).slice(0,15);
      input.dataset.edited='1';
      modal.querySelector('[role=status]')?.remove();
      return;
    }
    case 'setIP':{
      const address=$('#phoneIP').value.trim().normalize('NFKC').replaceAll('。','.'),parts=address.split('.');
      if(parts.length!==4||parts.some(v=>!/^\d{1,3}$/.test(v)||Number(v)>255||String(Number(v))!==v)
         ||[0,127].includes(Number(parts[0]))||Number(parts[0])>=224) return toast('请输入有效的局域网 IPv4 地址');
      return useIP(address);
    }
    case 'remove':
      if(person(arg).bot)return request(op,{target:arg});
      return openModal('移除玩家',`<p>确定移除 ${nickname(arg)}？</p>${btn('kick:'+arg,'确认移除','gold block')}`);
    case 'kick':modal.close();return request('remove',{target:arg});
    case 'copy':
      try{await navigator.clipboard.writeText(inviteURL())}catch{
        const input=document.createElement('textarea');input.value=inviteURL();document.body.append(input);input.select();
        const ok=document.execCommand('copy');input.remove();if(!ok)return toast('请长按下方地址复制');
      }return toast('邀请链接已复制');
    case 'draft':return request('variant',{key:'draft',enabled:!!i});
    case 'variant':return request('variant',{key:arg,enabled:!st.variants[arg]});
    case 'hidden':hidden=!hidden;return game();
    case 'role':return openModal(ROLES[i].name,`<div class="detail">${card(i)}<p>${ROLES[i].skill}<br>${ROLES[i].block}</p></div>`);
    case 'history':return openModal('行动记录',historyRows(100));
    case 'overview':return openModal('全桌玩家',`<div class="board overviewTable">${table()}</div>`,true);
    case 'exit':{
      const playing=!['lobby','over'].includes(st.phase);
      const message=web?.owner?'房间关闭后无法继续当前对局。':playing?'离开后将由电脑接替你的座位。':'确定要离开房间吗？';
      return openModal('离开房间',`<p>${message}</p>${btn('leave',web?.owner?'关闭房间':'确认离开','gold block')}
        ${host()&&playing?btn('reset','结束本局并返回房间','outline block'):''}`);
    }
    case 'leave':case 'reset':return request(op);
    case 'move':return moveModal(arg);
    case 'select':
      if(selected.includes(i))selected=selected.filter(n=>n!==i);
      else if(selected.length===me().count)selected=[...selected.slice(1),i];
      else selected.push(i);
      return game();
    case 'keep':return request('answer',{index:st.actions.findIndex(a=>a.keep?.every(x=>selected.includes(x)))});
    case 'answer':return request('answer',{index:i});
  }
}
document.addEventListener('click',e=>{
  const action=e.target.closest('[data-do]')?.dataset.do;
  if(action)handle(action);
  if(e.target===modal&&e.target.getBoundingClientRect().top>e.clientY)modal.close();
});
document.addEventListener('input',e=>{
  if(e.target.id==='phoneIP')e.target.dataset.edited='1';
  if(e.target.id==='name')name=e.target.value;
});
document.addEventListener('change',e=>{if(e.target.id==='address'){ip=e.target.value;lobby()}});
document.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||e.isComposing) return;
  const id=e.target.id;
  if(id==='phoneIP')handle('setIP');
  if(['code','joinName'].includes(id))handle('join');
});
async function network(){
  if(web)return;
  try{
    net=await api({type:'network'});
    if(!manualIP)ip=phone==='guest'||net.ips.includes(location.hostname)?location.hostname:net.ips[0];
    if(st?.phase==='lobby')lobby();
  }catch{connected=false;bar()}
}
$('#lights').innerHTML=Array.from({length:28},()=>`<i style="left:${Math.random()*100}%;top:${Math.random()*94}%;animation-delay:-${Math.random()*9}s"></i>`).join('');
if(web)window.addEventListener('coupstatus',bar);
render();network();
if(session)request('poll');
else if(code)joinOpen();
setInterval(()=>{if(session)request('poll');else if(!web&&!connected)network()},900);
