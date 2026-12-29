'use strict';
const $=s=>document.querySelector(s), main=$('main'),modal=$('#modal');
const phone=$('meta[name="phone"]')?.content;
const web=window.CoupWeb;
const savedAlias=localStorage.coupAlias;
let automaticName=isRolledName(savedAlias,localStorage.coupAliasAuto);
let name=automaticName?randomName():savedAlias;
let code=new URL(location.href).searchParams.get('room')||'';
const lanSeats=web?null:seatMemory('coupSeat',GAME.id+'.lan');
let session=web?web.resume:lanSeats.tab();
if(code&&session?.code!==code)session=null;
if(!web&&code&&!session)session=lanSeats.recent(d=>d.code===code);
if(session&&!web)lanSeats.save(session);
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
  const data=await lanRequest(payload);
  if(!connected) {connected=true;bar()}
  return data;
}
function clearRoom(forget=true) {
  session=st=null;
  lanSeats?.release(forget);
  releaseScreen();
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
  if(submit){submit.disabled=true;submit.textContent=type==='solo'?tr("正在准备…"):`${tr("正在连接")} `+web.lines[web.route][0]+'…'}
  try {
    const data=await api({token:session?.token,code:session?.code,type,serial:st?.serial,rev:st?.rev,...params});
    if(old!==session)return;
    if(data.recoveryCode)return displayCode(params.target,data.recoveryCode);
    if(data.needsCode&&$('#recoveryCode')){
      $('#recoveryField').hidden=false;
      $('#recoveryCode').focus();
    }
    if(type==='poll'&&!data.expired&&!data.error)lanSeats?.touch();
    if(data.left||(data.expired&&session)) clearRoom();
    if(data.error) {toast(tr(data.error));return}
    if(!data.state||st&&data.state.rev<st.rev) return;
    const s=data.state;
    if(!st&&type==='poll')cleanURL();
    if(data.token) {
      if(data.token!==session?.token){
        session={code:s.code,token:data.token,name:name.trim()};
        lanSeats?.save(session);
        keepScreenAwake();
      }
      if(['create','join','solo'].includes(type)) {localStorage.coupAlias=name;localStorage.coupAliasAuto=automaticName?name:"";modal.close();cleanURL()}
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
    if(old!==session)return;
    if(!web&&!(e instanceof TypeError||e.name==='AbortError'))console.error(e);
    connected=false;bar();
    if(type!=='poll') toast(web?tr(e.message):phone?tr("无法连接，请确认开房手机保持游戏界面，所有人连接同一 Wi-Fi。"):tr("无法连接牌桌，请检查网络后重试"));
  }finally {
    if(submit?.isConnected){
      submit.disabled=false;
      submit.innerHTML=type==='join'?tr("进入房间"):type==='create'?icon('plus')+tr("创建房间"):icon('bot')+tr("本机试玩");
    }
    if(type==='poll') polling=false;else busy=false;
  }
}
function openModal(title,body,wide=false) {
  modal.dataset.decision='';modal.className=wide?'wide':'';
  modal.innerHTML=`<div class="modalhead"><h2>${title}</h2>${btn('close',icon('close')+`<span class="sr">${tr("关闭")}</span>`,'plain')}</div><div class="inside">${body}</div>`;
  modal.showModal();modal.scrollTop=0;
}
function joinOpen(){
  openModal(tr("加入房间"),`<label for="joinName">${tr("玩家昵称")}</label><input id="joinName" maxlength="10" value="${esc(name)}" placeholder="${tr("输入昵称")}">
    <label for="code">${tr("房间号")}</label><input id="code" inputmode="numeric" maxlength="4" placeholder="0000" value="${esc(code)}">
    <div id="recoveryField" hidden><label for="recoveryCode">${bi('房主提供的恢复码','Recovery code from host')}</label>
      <input id="recoveryCode" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="00000000"></div>
    ${btn('join',tr("进入房间"),'gold block')}<p class="small">${web?`${tr("当前线路为")} `+web.lines[web.route][0]+tr("，请和房主保持一致。"):tr("请使用房主分享的局域网地址，并连接同一网络。")}</p>`);
  $('#code').focus();
}
const inviteURL=()=>web?web.invite():`http://${ip}:${net?.port||location.port}/?room=${st.code}`;
async function loadQR() {
  const qr=$('#qr');
  if(!qr||(!web&&!ip))return;
  try{const r=await api({type:'qr',url:inviteURL()});if(!r.svg)throw Error();
    qr.innerHTML=r.svg;
  }catch{qr.textContent=bi('二维码不可用，请复制邀请链接','QR unavailable. Copy the invite link.')}
}
function webInvite() {
  if(web.solo)return `<div class="practice">${icon('bot')}<h2>${tr("本机试玩")}</h2><p class="small">${tr("已加入电脑玩家。")}<br>${tr("可调整人数后开局。")}</p></div>`;
  return `<div class="small">${tr("房 间 号")}</div><strong>${st.code}</strong>
    <div id="qr"></div><h3>${tr("扫码加入牌桌")}</h3>
    <p class="small">${tr("线路")} ${web.route+1} · ${web.lines[web.route][0]}</p>
    ${btn('copy',icon('copy')+` ${tr("复制邀请链接")}`,'outline')}
    <p class="small">${host()?tr("保持网页在前台，开局前核对昵称。"):tr("房主暂离时请等对方回到页面。")}</p>
    ${web.noSave?`<p class="small">${tr("当前浏览器无法保存进度，请勿刷新。")}</p>`:''}`;
}
function phoneAddress(){
  const hotspot=ip===hotspotIP;
  return `<div class="addressTools">
    ${btn('hotspot',icon('wifi')+tr("本机开热点"),hotspot?'gold':'outline')}
    ${btn('editIP',tr("手动填 IP"),'outline')}</div>
    <p class="small">${hotspot?tr("请朋友在「无线局域网 → 热点旁的 ⓘ」核对「路由器」。若与上方地址不同，点「手动填 IP」修改。"):tr("这台手机也在开个人热点？请朋友先连上热点，再点「本机开热点」。")}</p>
    <p class="phoneHint">${tr("请保持此页面打开，勿刷新或锁屏。")}</p>`;
}
function editIP(){
  const keys=['1','2','3','4','5','6','7','8','9','.','0','backspace'];
  openModal(tr("手动填 IP"),`<p class="small">${tr("本机开热点时，填朋友手机上该热点的「路由器」地址。连接 Wi-Fi 时，填开房手机的「IP 地址」。")}</p>
    <div class="ipEntry"><input id="phoneIP" type="text" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="15" aria-label="${tr("邀请 IP 地址")}" placeholder="${tr("点下方数字填写")}" value="${ip||''}">
    ${btn('ipKey:clear',tr("清空"),'plain')}</div>
    <div class="ipPad">${keys.map(k=>btn('ipKey:'+k,k==='backspace'?tr("删除"):k)).join('')}</div>
    ${btn('setIP',tr("更新二维码"),'gold block')}
    ${btn('autoIP',tr("重新自动识别"),'plain block')}`);
}
function useIP(address){
  manualIP=true;
  ip=address;
  if(modal.open)modal.close();
  lobby();
}
const person=id=>st.players.find(p=>p.id===id),me=()=>person(st.me),host=()=>st.me===st.host;
const nickname=id=>esc(seatName(person(id)));
const portrait=(r,cls='')=>`<i class="portrait ${r===5?'inquisitor':''} ${cls}" style="--x:${r===5?50:r*25}%;--accent:${ROLES[r].color}" aria-hidden="true"></i>`;
const sideBadge=p=>p.side==null?'':`<span class="side side${p.side}">${SIDES[p.side]}</span>`;
const emblem=`<svg class="emblem" viewBox="0 0 44 38" aria-hidden="true"><path d="m22 2 5 9-5 15-5-15zm-6 26L2 8l10 4 7 16zm12 0L42 8l-10 4-7 16zm-14 3h16l-8 5z"/></svg>`;
const card=(r,cls='')=>`<div class="card ${cls}" style="--accent:${ROLES[r].color}">${portrait(r)}<div class="cardName"><b>${ROLES[r].name}</b><small>${bi(ROLES[r].en,ROLES[r].skill)}</small></div></div>`;
function rules(){
  openModal(tr("游戏规则"),`<p>${tr("每人有 2 张暗牌，每张代表 1 点影响力。失去影响力时，自己选 1 张翻开，永久失效。两张都翻开就出局，金币归还国库。")}<b>${tr("最后留在场上的人获胜。")}</b></p>
  <h3>${tr("轮到你时，选一个行动")}</h3>
  <p>${tr("收入拿 1 金，外援拿 2 金。花 7 金发动政变，指定一人失去 1 点影响力。政变无法阻挡，回合开始时有 10 金或更多必须政变。")}</p>
  <h3>${tr("也可以声称拥有任意角色")}</h3>
  <p>${tr("手里没有也能诈唬。没人质疑就无需亮牌。")}${st?tr("本桌使用")+(st.variants.inquisitor?tr("审判官"):tr("大使"))+tr("，")+(st.variants.factions?tr("启用"):tr("未启用"))+tr("阵营模式。"):''}</p>
  ${ROLES.map((r,i)=>st&&!rolesFor(st.variants).includes(i)?'':`<div class="roleRef">${portrait(i)}<div><b style="color:${r.color}">${r.name}</b><br>${r.skill} · ${r.block}</div></div>`).join('')}
  <p>${tr("窃取时对方只有 1 金就拿 1 金。换牌时从手中暗牌和新牌中任选，保留原有数量的暗牌，其余洗回宫廷。")}</p>
  <h3>${tr("先质疑，再阻止")}</h3>
  <p>${tr("任何其他在场玩家都可质疑角色声明。被质疑者可以亮出对应暗牌，洗回宫廷后随机补 1 张。质疑者失去 1 点影响力。不能或不愿证明时，声明者失去 1 点，行动取消并退费。")}</p>
  <p>${tr("公爵能阻止外援。只有目标能阻止刺杀或窃取。反制也能诈唬和被质疑，反制失败则执行原行动。成功阻止刺杀不退 3 金。质疑刺客失败或假冒伯爵夫人被识破，可能一次失去两张牌。")}</p>
  <h3>${tr("可选扩展 · 审判官")}</h3>
  <p>${tr("用审判官替换所有大使。可抽 1 张再还 1 张，或审查一名对手。对方选一张暗牌仅向你展示，你可以让对方保留，或要求先抽新牌再还旧牌。两种行动都可被质疑。审判官也能阻止窃取。")}</p>
  <h3>${tr("可选扩展 · 阵营")}</h3>
  <p>${tr("先手选保皇派或改革派，其他人按座次交替分派。两派都在场时，不得对同阵营玩家政变、刺杀、窃取、审查或阻止其外援。只剩一派时解除限制。质疑不受阵营限制，仍只有一人获胜。")}</p>
  <p>${tr("转派花 1 金改变自己的阵营，策反花 2 金改变另一人的阵营。费用进入公款池。这两种行动不能质疑或阻止。")}</p>
  <p>${tr("侵吞公款需声明自己没有公爵。若遭质疑，可以亮出全部暗牌证明，再全部洗回并补牌，质疑者失去 1 点影响力。放弃证明或有公爵则本人失去 1 点，公款留在池中。")}</p>
  <h3>${tr("开局与谈判")}</h3>
  <p>${tr("2–6 人每种角色 3 张，7–8 人各 4 张，9–10 人各 5 张。总共 50 金。每人起始 2 金，双人局先手只有 1 金。首局按入座顺序，下一局由上局赢家先手。双人选牌变体中，每人先从独立的五种角色中暗选 1 张，再从第三套各发 1 张，剩 3 张组成宫廷。")}</p>
  <p>${tr("可自由谈判，承诺没有约束力。不得私下展示手牌、赠送或借贷金币。")}</p>`,true);
}
function lanInvite(){
  return `<div class="small">${tr("房 间 号")}</div><strong>${st.code}</strong>
    ${ip?`<div id="qr"></div><h3>${tr("扫码加入牌桌")}</h3><p class="small">${phone==='host'&&ip===hotspotIP?tr("连上这台 iPhone 的热点后扫码"):tr("同一 Wi-Fi 下扫码或打开邀请链接")}</p>
    ${net?.ips.length>1?`<select id="address">${net.ips.map(a=>`<option ${a===ip?'selected':''}>${a}</option>`).join('')}</select>`:''}
    ${btn('copy',icon('copy')+tr("复制邀请链接"),'outline')}<small class="url">${inviteURL()}</small>`:phone==='host'?`<p>${tr("请选择邀请地址以生成二维码")}</p>`:`<p>${tr("未识别到局域网地址，请检查网络。")}</p>`}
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
    <div><b>${esc(seatName(p))}${p.id===st.me?` ${tr("· 我")}`:''}</b><small>${p.bot?tr("电脑"):!p.online?tr("离线"):p.id===st.host?tr("房主"):tr("已入座")}${p.id===st.first?` ${tr("· 先手")}`:''}</small></div>
    ${host()&&p.id!==st.me?btn('remove:'+p.id,icon('close')+`<span class="sr">${tr("移除")}</span>`,'plain'):''}</div>`).join('');
  main.innerHTML=`<section class="panel room"><div class="invite">${web?webInvite():lanInvite()}</div>
    <div class="seating"><div class="split"><h2>${tr("等候入座")} <small>${n} / ${MAX_PLAYERS}</small></h2>${host()?btn('bot',icon('bot')+tr("添加电脑"),'outline',n>=MAX_PLAYERS):''}</div>
    <div class="seats ${n>6?'crowded':''}">${seats}${n<MAX_PLAYERS?`<div class="empty">${tr("等待加入")}</div>`:''}</div>
    <div class="split expansionTitle"><h3>${tr("扩展玩法")}</h3><small>${copiesFor(n)*5} ${tr("张牌 · 每种")} ${copiesFor(n)} ${tr("张")}</small></div>
    ${expansion('inquisitor',tr("审判官"),tr("替换大使，可查验对手暗牌"),portrait(5))}
    ${expansion('factions',tr("阵营模式"),tr("保皇派与改革派，可转派或策反"),emblem)}
    ${n===2?`<div class="duel">${[false,true].map(on=>`<button data-do="draft:${Number(on)}" aria-pressed="${on===!!st.variants.draft}" ${host()?'':'disabled'}>${on?tr("双人选牌"):tr("经典对局")}</button>`).join('')}</div>
      <p class="small">${tr("先手 1 金，后手 2 金。")}${st.variants.draft?tr("各自秘密选 1 张，再随机发 1 张。"):tr("每人随机获得 2 张暗牌。")}</p>`:
      `<p class="small">${tr("牌数随人数调整。两人入座时可选双人选牌。")}</p>`}
    ${host()?btn('start',n<2?tr("至少 2 人开局"):tr("开始游戏"),'gold block',n<2||st.players.some(p=>!p.online)):`<p>${tr("等待房主开始游戏…")}</p>`}</div></section>`;
  loadQR();
}
const coins=n=>`<span class="coins">${icon('coin')}${n}</span>`;
function table(){
  const same=st.variants.factions&&st.phase!=='allegiance'&&new Set(st.players.filter(p=>p.count).map(p=>p.side)).size===1;
  return `<div class="split"><h2>${tr("议事厅")}</h2><small>${tr("宫廷")} ${st.stock} ${tr("张　国库")} ${st.treasury} ${tr("金")}</small></div>
    ${st.variants.factions?`<div class="reserve split"><span>${tr("公款池")} ${coins(st.reserve)}</span><small>${st.phase==='allegiance'?tr("待选阵营"):same?tr("仅剩一派 · 可互相攻击"):tr("两派在场 · 只能攻击对立阵营")}</small></div>`:''}
    <div class="players">${st.players.map((p,i)=>`<div class="player ${st.current===p.id&&!st.winner?'current':''} ${!p.count?'out':''}">
      <div class="split"><b>${esc(seatName(p))}${p.id===st.me?` ${tr("· 我")}`:''}</b>${coins(p.coins)}</div>
      <div class="influence">${sideBadge(p)}${Array.from({length:p.count},()=>`<i class="back" aria-label="${tr("暗牌")}">${emblem}</i>`).join('')}${p.shown.map(r=>`<span>${ROLES[r].name}</span>`).join('')}
      <small>${!p.count?tr("出局"):!p.online?tr("离线"):p.bot?tr("电脑"):String(i+1).padStart(2,'0')}</small></div></div>`).join('')}</div>`;
}
function hand(){
  return `<div class="split"><h3>${tr("我的暗牌")}　${coins(me().coins)} ${sideBadge(me())}</h3>
    ${me().count?btn('hidden',icon('hide')+(hidden?tr("查看"):tr("隐藏")),'plain'):''}</div>
    <div class="hand">${!me().count?`<small>${tr("你已出局，仍可旁观。")}</small>`:st.hand.filter(r=>r!==null).map(r=>hidden?`<div class="covered">${emblem}</div>`:`<button class="held" data-do="role:${r}">${portrait(r)}<div><b>${ROLES[r].name}</b><small>${ROLES[r].skill}</small></div></button>`).join('')}</div>`;
}
function moves(){
  const forced=me().coins>=10;
  const list=Object.entries(movesFor(st.variants));
  const tile=([key,m])=>btn('move:'+key,`${m.role!=null?portrait(m.role):icon(m.icon)}
    <div><b>${m.name}</b><small>${m.role!=null?ROLES[m.role].name:m.detail}</small></div><strong>${m.negative?'+'+st.reserve:m.amount}</strong>`,'move',!st.actions.some(a=>a.key===key));
  return `<h2>${tr("轮到你行动")}</h2><p class="small">${forced?tr("你有至少 10 金，本回合必须发动政变。"):tr("选一项行动。你可以声称自己拥有任意角色。")}</p>
  <div class="moves">${list.slice(0,3).map(tile).join('')}</div>${forced?'':`<h4>${tr("声明角色")}</h4><div class="moves">${list.filter(([,m])=>m.role!=null).map(tile).join('')}</div>
  ${st.variants.factions?`<h4>${tr("阵营行动 · 公款池")} ${st.reserve} ${tr("金")}</h4><div class="moves politics">${list.slice(-3).map(tile).join('')}</div>`:''}`}`;
}
function choices(){
  const MOVES=movesFor(st.variants);
  const a=st.actions,p=st.pending,who=nickname(st.current);
  if(st.winner)return `<div class="victory">${emblem}<h2>${st.winner===st.me?tr("你赢了"):nickname(st.winner)+` ${tr("获胜")}`}</h2><p>${tr("最后的影响力留在了")} ${nickname(st.winner)} ${tr("手中")}</p>
    ${host()?btn('reset',tr("返回房间再来一局"),'gold block'):`<small>${tr("等待房主重开")}</small>`}</div>`;
  if(!a.length){
    const waiting=st.wait.map(nickname).join(tr("、"));
    const label={draft:tr("暗选角色"),allegiance:tr("选择起始阵营"),turn:tr("行动"),challenge:tr("决定是否质疑"),block:tr("决定是否阻止"),challengeBlock:tr("决定是否质疑反制"),proof:tr("回应质疑"),loss:tr("翻开一张牌"),exchange:tr("选择保留的牌"),offer:tr("选择一张牌供审查"),inspect:tr("审查暗牌")}[st.phase];
    return `<h2>${st.phase==='draft'?`${tr("已锁定")} `+ROLES[st.pick].name:tr("等待回应")}</h2>
      <p>${waiting} ${tr("正在")}${label}</p>${p?`<p class="small">${tr("当前行动")}　${who}${p.target?' → '+nickname(p.target):''} · ${MOVES[p.key].name}</p>`:''}`;
  }
  if(hidden&&['loss','exchange','proof','offer','inspect'].includes(st.phase))return `<h2>${tr("请查看你的暗牌")}</h2>`+btn('hidden',tr("显示暗牌并继续"),'gold block');
  if(st.phase==='allegiance')return `<h2>${tr("选择起始阵营")}</h2><p>${tr("你是先手。其他人将从你下家开始交替加入两派，最终只有一人获胜。")}</p>
    <div class="answers">${a.map((o,i)=>btn('answer:'+i,SIDES[o.side],'side'+o.side)).join('')}</div>`;
  if(st.phase==='offer')return `<h2>${who} ${tr("正在审查你")}</h2><p>${tr("选一张暗牌，仅向审判官展示。对方可以要求你换掉它。")}</p>
    <div class="picks">${a.map((o,i)=>btn('answer:'+i,card(st.hand[o.slot])+`<small>${tr("展示这张")}</small>`,'pick')).join('')}</div>`;
  if(st.phase==='inspect')return `<h2>${tr("审查结果")}</h2><div class="detail inspection">${card(st.examined)}<div><b>${nickname(p.target)} ${tr("展示了")}${ROLES[st.examined].name}</b>
    <p class="small">${tr("只有你和对方知道这张牌。强制换牌会让对方先抽一张新牌，再把旧牌洗回宫廷。")}</p></div></div>
    <div class="answers">${btn('answer:0',tr("归还原牌"),'outline')}${btn('answer:1',tr("强制换牌"),'gold')}</div>`;
  if(st.phase==='turn')return moves();
  if(st.phase==='draft')return `<h2>${tr("秘密选择一名角色")}</h2><p class="small">${tr("还会随机获得另一张牌。对手看不到你的选择。")}</p>
    <div class="picks">${a.map((o,i)=>btn('answer:'+i,card(o.role)+'<small>'+ROLES[o.role].skill+'</small>','pick')).join('')}</div>`;
  if(st.phase==='exchange'){
    const need=me().count;
    return `<h2>${tr("保留")} ${need} ${tr("张暗牌")}</h2><p class="small">${tr("未选中的")} ${st.pool.length-need} ${tr("张会洗回宫廷。可以保留原牌。")}</p>
      <div class="picks">${st.pool.map((r,i)=>btn('select:'+i,card(r)+`<small>${selected.includes(i)?tr("✓ 已选"):i<need?tr("原牌"):tr("新牌")}</small>`,'pick '+(selected.includes(i)?'picked':''))).join('')}</div>
      ${btn('keep',`${tr("确认保留 ·")} `+selected.length+' / '+need,'gold block',selected.length!==need)}`;
  }
  if(st.phase==='loss')return `<h2>${tr("失去 1 点影响力")}</h2><p>${tr(st.reason)}${tr("。请选择一张牌永久翻开。")}</p>
    <div class="picks">${a.map((o,i)=>btn('answer:'+i,card(st.hand[o.slot])+`<small>${tr("翻开这张")}</small>`,'pick')).join('')}</div>`;
  if(st.phase==='proof'){
    if(p.key==='embezzle')return `<h2>${nickname(st.dispute.challenger)} ${tr("质疑你持有公爵")}</h2>
      <p>${a.length>1?tr("亮出全部暗牌证明没有公爵，再洗回并补牌。你也可以放弃证明。"):tr("你持有公爵，无法证明。公款留在池中。")}</p>
      ${a.map((o,i)=>btn('answer:'+i,o.type==='show'?tr("亮出全部暗牌并补牌"):tr("放弃证明，失去影响力"),o.type==='show'?'gold block':'outline block')).join('')}`;
    const r=ROLES[st.dispute.role].name;
    return `<h2>${nickname(st.dispute.challenger)} ${tr("质疑你")}</h2><p>${a.length>1?tr("亮出")+r+tr("后洗回宫廷，随机补 1 张。也可以放弃证明。"):tr("你没有")+r+tr("，将失去 1 点影响力。")}</p>
      ${a.map((o,i)=>btn('answer:'+i,o.type==='show'?tr("亮出")+r+tr("并补牌"):tr("放弃证明，失去影响力"),o.type==='show'?'gold block':'outline block')).join('')}`;
  }
  const m=MOVES[p.key], target=p.target?nickname(p.target):'';
  const what=bi(who+(target?' 对 '+target:'')+' 发动'+m.name,
    who+' uses '+m.name+(target?' against '+target:''));
  if(st.phase==='block')return `<h2>${tr("要阻止")}${m.name}${tr("吗？")}</h2><p>${what}${tr("。反制可以诈唬，也可能被质疑。")}</p>
    ${a.map((o,i)=>btn('answer:'+i,o.type==='pass'?tr("不阻止"):tr("声明")+ROLES[o.role].name+tr("并阻止"),o.type==='pass'?'outline block':'gold block')).join('')}`;
  if(m.negative)return `<h2>${tr("你认为")} ${who} ${tr("有公爵吗？")}</h2><p>${tr("对方声明没有公爵，要拿走公款池中的")} ${st.reserve} ${tr("金。若对方亮出全部暗牌证明清白，你将失去 1 点影响力。")}</p>
    <div class="answers">${btn('answer:0',tr("不质疑"),'outline')}${btn('answer:1',tr("发起质疑"),'gold')}</div>`;
  const counter=st.phase==='challengeBlock',r=ROLES[counter?p.blockRole:m.role].name;
  return `<h2>${tr("要质疑")}${r}${tr("身份吗？")}</h2><p>${counter?nickname(p.blocker)+` ${tr("声称是")}`+r+tr("，要阻止")+who+tr("的")+m.name:what+tr("，声称自己是")+r}${tr("。")}</p>
    <p class="small">${tr("质疑失败将失去 1 点影响力。")}${!counter&&m.blocks&&p.target===st.me?tr("不质疑后仍可阻止。"):''}</p>
    <div class="answers">${btn('answer:0',tr("不质疑"),'outline')}${btn('answer:1',tr("发起质疑"),'gold')}</div>`;
}
function game(){
  const draft=st.phase==='draft';
  const picking=st.actions.length&&['exchange','loss','offer','inspect','allegiance'].includes(st.phase);
  const focus=!draft&&!!(st.actions.length||st.winner);
  main.innerHTML=`<div class="board ${draft?'draft':picking?'picking':''} ${focus?'focus':''}">
    <div class="round split"><b>${draft?tr("双人选牌"):st.phase==='allegiance'?tr("分配阵营"):st.winner?tr("对局结束"):`${tr("第")} `+st.round+` ${tr("回合 ·")} `+nickname(st.current)}</b><div>${focus?btn('overview',tr("全桌"),'plain overview'):''}${btn('history',icon('history')+tr("记录"),'plain')}</div></div>
    ${draft?'':`<div class="panel table">${table()}</div><div class="panel private">${hand()}</div>`}
    <section class="panel choice ${st.actions.length?'active':''}" aria-live="polite">${choices()}</section>
    <section class="panel ledger"><h3>${tr("牌局动态")}</h3>${historyRows(5)}${phone==='host'?`<small>${tr("开房手机请勿刷新或锁屏")}</small>`:''}</section></div>`;
}
const historyRows=n=>st.log.slice(0,n).map(l=>`<div class="row"><small>${l.turn||'•'}</small>${esc(bi(l.text,l.en||l.text))}</div>`).join('');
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
  const info={coup:tr("花费 7 金，目标直接失去 1 点影响力。"),kill:tr("先付 3 金。被质疑成功时退款，被阻止不退。"),steal:tr("拿走目标至多 2 金。")+m.detail+tr("。"),swap:m.detail+tr("，可以保留原牌。"),tax:tr("从国库拿 3 金。"),
    convert:tr("向公款池支付 1 金，转为")+SIDES[1-me().side]+tr("。"),convertOther:tr("向公款池支付 2 金，改变一名玩家的阵营。"),embezzle:`${tr("声明没有公爵，拿走公款池中的")} `+st.reserve+` ${tr("金。若遭质疑，需要亮出全部暗牌证明，否则失去 1 点影响力。")}`}[key]||m.detail;
  openModal(m.name,`${m.role!=null?`<div class="roleRef">${portrait(m.role)}${tr("声称你有")}${ROLES[m.role].name}</div>`:''}<p>${info}</p>${m.target?`<h3>${tr("选择目标")}</h3>`:''}
  ${options.map(o=>btn('answer:'+o.i,o.target?nickname(o.target)+sideBadge(person(o.target))+coins(person(o.target).coins)+'　'+person(o.target).count+` ${tr("张暗牌")}`:tr("确认")+m.name,'block '+(o.target?'outline target':'gold'))).join('')}`);
  modal.dataset.decision='1';
}
async function handle(action){
  const [op,arg]=action.split(':'),i=Number(arg);
  if(op!=='sound') soundFx();
  switch(op) {
    case 'language':return setLanguage(bi('en','zh'));
    case 'autoLang':return setLanguage(null);
    case 'notice':return notice();
    case 'random':automaticName=true;$('#name').value=name=randomName();return;
    case 'rules':return rules();
    case 'sound':sound=!sound;localStorage.coupSound=sound?'1':'0';soundFx();bar();return;
    case 'full':
      try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
      catch{toast(tr("当前浏览器不支持全屏"))} return;
    case 'create':return request(op,{name});
    case 'solo':return request(op,{name});
    case 'downloads':return downloads();
    case 'lines':return connectionSettings();
    case 'route':
      if(busy)return;
      web.setRoute(i);modal.close();home();return;
    case 'joinOpen':return joinOpen();
    case 'join':return joinSeat();
    case 'resume':return resumeSeat(lastSeat());
    case 'retry':return wakeRoom(true);
    case 'pause':case 'forget':
      if(busy)return;
      web?.detach(op==='forget');
      return clearRoom(op==='forget');
    case 'requestCode':return requestCode();
    case 'recover':return request(op,{target:arg});
    case 'close':return modal.close();
    case 'bot':case 'start':return request(op);
    case 'hotspot':return useIP(hotspotIP);
    case 'autoIP':manualIP=false;modal.close();return network();
    case 'editIP':return editIP();
    case 'ipKey':{
      const input=$('#phoneIP');
      const prefix=input.dataset.edited?input.value:'';
      input.value=arg==='clear'?'':arg==='backspace'?input.value.slice(0,-1):(prefix+arg).slice(0,15);
      input.dataset.edited='1';
      modal.querySelector('[role=status]')?.remove();
      return;
    }
    case 'setIP':{
      const address=$('#phoneIP').value.trim().normalize('NFKC').replaceAll('。','.'),parts=address.split('.');
      if(parts.length!==4||parts.some(v=>!/^\d{1,3}$/.test(v)||Number(v)>255||String(Number(v))!==v)
         ||[0,127].includes(Number(parts[0]))||Number(parts[0])>=224) return toast(tr("请输入有效的局域网 IPv4 地址"));
      return useIP(address);
    }
    case 'remove':
      if(person(arg).bot)return request(op,{target:arg});
      return openModal(tr("移除玩家"),`<p>${tr("确定移除")} ${nickname(arg)}${tr("？")}</p>${btn('kick:'+arg,tr("确认移除"),'gold block')}`);
    case 'kick':modal.close();return request('remove',{target:arg});
    case 'copy':
      try{await navigator.clipboard.writeText(inviteURL())}catch{
        const input=document.createElement('textarea');input.value=inviteURL();document.body.append(input);input.select();
        const ok=document.execCommand('copy');input.remove();if(!ok)return toast(tr("请长按下方地址复制"));
      }return toast(tr("邀请链接已复制"));
    case 'draft':return request('variant',{key:'draft',enabled:!!i});
    case 'variant':return request('variant',{key:arg,enabled:!st.variants[arg]});
    case 'hidden':hidden=!hidden;return game();
    case 'role':return openModal(ROLES[i].name,`<div class="detail">${card(i)}<p>${ROLES[i].skill}<br>${ROLES[i].block}</p></div>`);
    case 'history':return openModal(tr("行动记录"),historyRows(100));
    case 'overview':return openModal(tr("全桌玩家"),`<div class="board overviewTable">${table()}</div>`,true);
    case 'exit':{
      const playing=!['lobby','over'].includes(st.phase);
      const message=web?.owner?tr("房间关闭后无法继续当前对局。"):playing?tr("离开后将由电脑接替你的座位。"):tr("确定要离开房间吗？");
      return openModal(tr("离开房间"),`<p>${message}</p>${btn('leave',web?.owner?tr("关闭房间"):tr("确认离开"),'gold block')}
        ${host()&&playing?btn('reset',tr("结束本局并返回房间"),'outline block'):''}`);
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
  if(['name','joinName'].includes(e.target.id)){name=e.target.value;automaticName=false}
});
document.addEventListener('change',e=>{if(e.target.id==='address'){ip=e.target.value;lobby()}});
document.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||e.isComposing) return;
  const id=e.target.id;
  if(id==='phoneIP')handle('setIP');
  if(['code','joinName','recoveryCode'].includes(id))handle('join');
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
translateRecords(ROLES,SIDES,BASIC,INQUISITOR,FACTIONS);
listenForReconnect();
footer();render();network();
if(session)request('poll');
else if(code)joinOpen();
setInterval(()=>{if(session)request('poll');else if(!web&&!connected)network()},900);
