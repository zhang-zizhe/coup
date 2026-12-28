'use strict';
// Preserve player-supplied names and chat. Translate only system events and bot labels.
const dictionary=require('./public/en');
const term=key=>Object.hasOwn(dictionary,key)?dictionary[key]:key;
const displayEn=p=>(p.bot||p.ghost)?term(p.name):p.name;
const {randomInt}=require('node:crypto');
const {ROLES,SIDES,MAX_PLAYERS,copiesFor,rolesFor,movesFor}=require('./public/data');
function check(ok,msg='操作已过期，请按当前提示重新选择'){if(!ok)throw Error(msg)}
const choose=xs=>xs[randomInt(xs.length)];
function shuffle(xs){
  for(let i=xs.length-1;i>0;i--){
    const j=randomInt(i+1);
    [xs[i],xs[j]]=[xs[j],xs[i]];
  }
  return xs;
}
const player=(g,id)=>g.players.find(p=>p.id===id);
const alive=p=>p.hand.some(r=>r!==null);
const survivors=g=>g.players.filter(alive);
const others=(g,p)=>survivors(g).filter(q=>p!==q);
const treasury=g=>50-g.reserve-g.players.reduce((n,p)=>n+p.coins,0);
// Allegiances restrict attacks and blocking aid, never challenges or conversions.
function opponents(g,p){
  const all=others(g,p);
  if(!g.variants.factions)return all;
  const rivals=all.filter(q=>q.side!==p.side);
  return rivals.length?rivals:all;
}
const handSlots=p=>p.hand.flatMap((r,i)=>r===null?[]:[i]);
const has=(p,r)=>p.hand.includes(r);
function log(g,text,en){
  g.log.unshift({turn:g.round,text,en});
  if(g.log.length>100)g.log.pop();
}
function stage(g,phase,waiting){
  g.serial=(g.serial||0)+1;
  g.phase=phase;
  g.wait=waiting.map(p=>p.id);
}
function reset(g){
  Object.assign(g,{round:0,current:null,log:[],deck:[],extra:[],discard:[],pending:null,
    dispute:null,loss:null,winner:null,reserve:0,examinedSlot:null});
  for(const p of g.players){
    p.hand=[];p.shown=[];delete p.pick;delete p.side;
  }
  stage(g,'lobby',[]);
}
function start(g){
  const n=g.players.length;
  check(n>=2&&n<=MAX_PLAYERS,'需要 2 至 10 名玩家');
  reset(g);
  g.roles=rolesFor(g.variants);
  g.moves=movesFor(g.variants);
  if(n!==2)g.variants.draft=false;
  g.current=player(g,g.lastWinner)?.id||g.players[0].id;
  for(const p of g.players)p.coins=n===2&&p.id===g.current?1:2;
  if(g.variants.draft){
    g.deck=shuffle([...g.roles]);
    log(g,'双人选牌 · 各自秘密保留一个角色', "Duel draft · Make a secret pick");
    stage(g,'draft',g.players);
  }else{
    g.deck=shuffle(Array(copiesFor(n)).fill(g.roles).flat());
    for(const p of g.players)p.hand=g.deck.splice(-2);
    log(g,"发牌完成，"+player(g,g.current).name+" 先手", "Cards dealt. "+displayEn(player(g,g.current))+" goes first.");
    begin(g);
  }
}
function begin(g){
  if(g.variants.factions)stage(g,'allegiance',[player(g,g.current)]);
  else turn(g);
}
function assignSides(g,side){
  const first=g.players.findIndex(p=>p.id===g.current),n=g.players.length;
  for(let i=0;i<n;i++)g.players[(first+i)%n].side=(side+i)%2;
  log(g,g.players[first].name+' 选择'+SIDES[side]+'，其余按座次交替分派', displayEn(g.players[first])+" chose "+term(SIDES[side])+". Factions alternate by seat.");
  turn(g);
}
function turn(g){
  g.round++;
  g.pending=g.dispute=g.loss=null;
  stage(g,'turn',[player(g,g.current)]);
}
function finish(g){
  g.pending=g.dispute=g.loss=null;
  const remain=survivors(g);
  if(remain.length===1){
    const winner=remain[0];
    g.winner=g.lastWinner=winner.id;
    log(g,winner.name+' 成为唯一幸存者', displayEn(winner)+" is the last survivor.");
    stage(g,'over',[]);
    return;
  }
  const n=g.players.length;
  let i=g.players.findIndex(p=>p.id===g.current);
  do{i=(i+1)%n}while(!alive(g.players[i]));
  g.current=g.players[i].id;
  turn(g);
}
function declare(g,p,a){
  const move=g.moves[a.key], target=player(g,a.target);
  g.pending={key:a.key,target:target?.id,blocker:null,blockRole:null};
  p.coins-=move.cost||0;
  if(a.key==='convert'||a.key==='convertOther'){
    const subject=target||p;
    g.reserve+=move.cost;
    subject.side=1-subject.side;
    log(g,p.name+' 向公款池支付 '+move.cost+' 金，'+subject.name+' 转为'+SIDES[subject.side], displayEn(p)+" paid "+move.cost+" coins. "+displayEn(subject)+" switched to "+term(SIDES[subject.side]));
    return finish(g);
  }
  if(move.negative){
    log(g,p.name+' 声明没有公爵，尝试侵吞公款 '+g.reserve+' 金', displayEn(p)+" claimed no Duke to embezzle "+g.reserve+" coins");
    return stage(g,'challenge',others(g,p));
  }
  log(g,p.name+(move.role!=null?' 声称是'+ROLES[move.role].name:'')+
    (target?'，对 '+target.name+' 发动':'，选择')+move.name+(move.cost?'（支付 '+move.cost+' 金）':''), displayEn(p)+(move.role!=null?" claimed "+term(ROLES[move.role].name):'')+
    (target?" against "+displayEn(target)+" used ":" chose ")+term(move.name)+(move.cost?" (paid "+move.cost+" coins)":''));
  if(move.role!=null)stage(g,'challenge',others(g,p));
  else defend(g);
}
// A claim is challenged first. Only afterwards can a legal blocker intervene.
function defend(g){
  g.dispute=null;
  const {key,target}=g.pending;
  if(!g.moves[key].blocks)return resolve(g);
  const eligible=target?[player(g,target)].filter(alive):opponents(g,player(g,g.current));
  if(!eligible.length)return resolve(g);
  stage(g,'block',eligible);
}
function blocked(g){
  log(g,player(g,g.pending.blocker).name+' 阻止了'+g.moves[g.pending.key].name, displayEn(player(g,g.pending.blocker))+" blocked "+term(g.moves[g.pending.key].name));
  finish(g);
}
function steal(g,p,t){
  const amount=Math.min(t.coins,2);
  t.coins-=amount;p.coins+=amount;
  log(g,p.name+' 从 '+t.name+' 处拿走 '+amount+' 金', displayEn(p)+' took '+amount+' coins from '+displayEn(t));
}
function resolve(g){
  g.dispute=null;
  const p=player(g,g.current),{key,target}=g.pending,t=player(g,target);
  if(t&&!alive(t))return finish(g);
  if(key==='examine')return stage(g,'offer',[t]);
  if(key==='embezzle'){
    p.coins+=g.reserve;
    log(g,p.name+' 拿走公款池中的 '+g.reserve+' 金', displayEn(p)+" took the reserve of "+g.reserve+" coins");
    g.reserve=0;
    return finish(g);
  }
  if(key==='swap'){
    g.extra=g.deck.splice(-g.moves.swap.draw);
    stage(g,'exchange',[p]);
    return;
  }
  if(key==='kill'||key==='coup')return lose(g,t,'end',g.moves[key].name);
  if(key==='steal')steal(g,p,t);
  else{
    const n=Math.min(treasury(g),{income:1,aid:2,tax:3}[key]);
    p.coins+=n;
    log(g,p.name+' 获得 '+n+' 金', displayEn(p)+" gained "+n+" coins");
  }
  finish(g);
}
function dispute(g,p){
  const {blocker,blockRole,key}=g.pending;
  const claim=player(g,blocker||g.current);
  g.dispute={claim:claim.id,role:blockRole??g.moves[key].role,challenger:p.id};
  log(g,p.name+' 质疑 '+claim.name+(key==='embezzle'?'，认为其持有公爵':' 的'+ROLES[g.dispute.role].name+'身份'), displayEn(p)+" challenged "+displayEn(claim)+(key==='embezzle'?" for holding a Duke":"’s "+term(ROLES[g.dispute.role].name)+" role"));
  stage(g,'proof',[claim]);
}
function proof(g,p,show){
  const {role,challenger}=g.dispute,q=player(g,challenger);
  const {blocker,key}=g.pending;
  if(key==='embezzle'){
    // Keep the reserve untouched until the negative claim is settled.
    if(!show){
      log(g,p.name+' 放弃证明，公款仍归公款池', displayEn(p)+" conceded. The reserve stays intact.");
      return lose(g,p,'end','侵吞公款被质疑成功');
    }
    check(!has(p,0));
    const slots=handSlots(p);
    log(g,p.name+' 出示'+slots.map(i=>ROLES[p.hand[i]].name).join('、')+'，证明没有公爵，全部洗回并补牌', displayEn(p)+" showed "+slots.map(i=>term(ROLES[p.hand[i]].name)).join(", ")+" to prove no Duke and drew replacements.");
    g.deck.push(...slots.map(i=>p.hand[i]));
    shuffle(g.deck);
    for(const i of slots)p.hand[i]=g.deck.pop();
    return lose(g,q,'resolve','质疑失败');
  }
  if(show){
    const i=p.hand.indexOf(role);
    check(i>=0);
    g.deck.push(role);
    p.hand[i]=shuffle(g.deck).pop();
    log(g,p.name+' 亮出'+ROLES[role].name+'，洗回宫廷并补牌', displayEn(p)+" showed "+term(ROLES[role].name)+" and drew a replacement.");
    return lose(g,q,blocker?'blocked':'defend','质疑失败');
  }
  log(g,p.name+' 未能证明身份', displayEn(p)+" could not prove the claim.");
  if(!blocker&&g.moves[key].cost){
    p.coins+=g.moves[key].cost;
    log(g,'行动取消，退还 '+g.moves[key].cost+' 金', "Action cancelled. Refunded "+g.moves[key].cost+" coins");
  }
  lose(g,p,blocker?'resolve':'end','身份被质疑成功');
}
function lose(g,p,next,reason){
  g.loss={id:p.id,next,reason};
  stage(g,'loss',[p]);
}
function reveal(g,p,slot){
  const role=p.hand[slot],{next}=g.loss;
  p.shown.push(role);p.hand[slot]=null;
  log(g,p.name+' 失去影响力，翻开'+ROLES[role].name, displayEn(p)+" lost influence and revealed "+term(ROLES[role].name));
  g.loss=null;g.dispute=null;
  if(!alive(p)){
    // Rulebook p. 6: a failed defence against theft still pays the Captain
    // before any leftover coins go back to the Treasury.
    if(g.pending.key==='steal'&&g.pending.target===p.id&&['resolve','defend'].includes(next)){
      steal(g,player(g,g.current),p);
    }
    p.coins=0;
    log(g,p.name+' 被放逐，余款归还国库', displayEn(p)+" was exiled. Remaining coins returned.");
    if(survivors(g).length===1){
      if(next==='resolve'&&g.pending.key==='embezzle')return resolve(g);
      return finish(g);
    }
  }
  if(next==='defend')return defend(g);
  if(next==='blocked')return blocked(g);
  if(next==='resolve')return resolve(g);
  finish(g);
}
function pool(g,p){return [...p.hand.filter(x=>x!==null),...g.extra]}
function exchange(g,p,keep){
  const cards=pool(g,p), slots=handSlots(p);
  slots.forEach((i,j)=>p.hand[i]=cards[keep[j]]);
  g.deck.push(...cards.filter((_,i)=>!keep.includes(i)));
  shuffle(g.deck);g.extra=[];
  log(g,p.name+' 换牌完成，归还 '+g.moves.swap.draw+' 张牌', displayEn(p)+" exchanged and returned "+g.moves.swap.draw+" cards");
  finish(g);
}
function examine(g,replace){
  const t=player(g,g.pending.target),slot=g.examinedSlot;
  if(replace){
    // Draw before returning the offered card. Do not publish either identity.
    const old=t.hand[slot];
    t.hand[slot]=g.deck.pop();
    g.deck.push(old);
    shuffle(g.deck);
  }
  log(g,'审查结束，'+t.name+(replace?' 从宫廷换了 1 张暗牌':' 保留原牌'), "Examination complete. "+displayEn(t)+(replace?" drew one replacement":" kept the original card"));
  g.examinedSlot=null;
  finish(g);
}
const needs=(g,p)=>g.wait?.includes(p.id);
function options(g,p){
  if(!needs(g,p))return [];
  switch(g.phase){
    case 'draft':return g.roles.map(role=>({type:'pick',role}));
    case 'allegiance':return SIDES.map((_,side)=>({type:'side',side}));
    case 'turn':return Object.entries(g.moves).flatMap(([key,m])=>{
      if(p.coins<(m.cost||0)||p.coins>=10&&key!=='coup')return [];
      if(m.negative&&!g.reserve)return [];
      // A declaration is never conditioned on actually holding the role.
      if(!m.target)return [{type:'move',key}];
      const targets=key==='convertOther'?others(g,p):opponents(g,p);
      return targets.filter(q=>key!=='steal'||q.coins>0).map(q=>({type:'move',key,target:q.id}));
    });
    case 'challenge':case 'challengeBlock':return [{type:'pass'},{type:'challenge'}];
    case 'block':return [{type:'pass'},...g.moves[g.pending.key].blocks.map(role=>({type:'block',role}))];
    case 'proof':{
      const canShow=g.pending.key==='embezzle'?!has(p,0):has(p,g.dispute.role);
      return [...(canShow?[{type:'show'}]:[]),{type:'concede'}];
    }
    case 'offer':return handSlots(p).map(slot=>({type:'offer',slot}));
    case 'inspect':return [{type:'return'},{type:'replace'}];
    case 'loss':return handSlots(p).map(slot=>({type:'lose',slot}));
    case 'exchange':{
      const n=handSlots(p).length,total=n+g.extra.length;
      const result=[];
      for(let i=0;i<total;i++){
        if(n===1)result.push({type:'keep',keep:[i]});
        else for(let j=i+1;j<total;j++)result.push({type:'keep',keep:[i,j]});
      }
      return result;
    }
    default:return [];
  }
}
function act(g,p,a){
  check(a.type==='answer'&&g.serial===a.serial&&Number.isInteger(a.index));
  const option=options(g,p)[a.index];
  check(option,'当前不能这样操作');
  const remaining=()=>{g.wait=g.wait.filter(id=>id!==p.id);return g.wait.length};
  switch(option.type){
    case 'pick':
      p.pick=option.role;
      if(!remaining()){
        for(const q of g.players){
          q.hand=[q.pick,g.deck.pop()];
          g.discard.push(...g.roles.filter(r=>r!==q.pick));
          delete q.pick;
        }
        log(g,'选牌完成，每人再获得 1 张随机牌', "Draft complete. Each player draws a random card.");
        begin(g);
      }
      break;
    case 'side':assignSides(g,option.side);break;
    case 'move':declare(g,p,option);break;
    case 'pass':
      if(!remaining()){
        if(g.phase==='challenge')defend(g);
        else if(g.phase==='challengeBlock')blocked(g);
        else resolve(g);
      }
      break;
    case 'challenge':dispute(g,p);break;
    case 'block':
      g.pending.blocker=p.id;g.pending.blockRole=option.role;
      log(g,p.name+' 声称是'+ROLES[option.role].name+'，尝试阻止'+g.moves[g.pending.key].name, displayEn(p)+" claimed "+term(ROLES[option.role].name)+" and tried to block "+term(g.moves[g.pending.key].name));
      stage(g,'challengeBlock',others(g,p));break;
    case 'show':case 'concede':proof(g,p,option.type==='show');break;
    case 'lose':reveal(g,p,option.slot);break;
    case 'keep':exchange(g,p,option.keep);break;
    case 'offer':
      g.examinedSlot=option.slot;
      stage(g,'inspect',[player(g,g.current)]);
      break;
    case 'return':case 'replace':examine(g,option.type==='replace');break;
  }
}
function view(g,p){
  const lobby=g.phase==='lobby';
  return {code:g.code,rev:g.rev,me:p.id,host:g.host,phase:g.phase,serial:g.serial||0,
    variants:{...g.variants},winner:g.winner,first:player(g,g.lastWinner)?.id||g.players[0]?.id,
    players:g.players.map(q=>({id:q.id,name:q.name,online:q.online,bot:q.bot,
      ...(lobby?{}:{coins:q.coins,count:handSlots(q).length,shown:[...q.shown],side:q.side})})),
    ...lobby?{}:{current:g.current,round:g.round,stock:g.deck.length,treasury:treasury(g),reserve:g.reserve,
      pending:g.pending&&{...g.pending},dispute:g.dispute&&{...g.dispute},
      reason:g.loss?.reason,wait:[...g.wait],log:[...g.log],actions:options(g,p),
      hand:[...p.hand],pick:p.pick,
      ...(g.phase==='inspect'&&g.current===p.id?{examined:player(g,g.pending.target).hand[g.examinedSlot]}:{}),
      pool:g.phase==='exchange'&&g.current===p.id?pool(g,p):undefined}};
}
// Bots reason from their own cards, revealed cards and the public claim only.
function plan(g,p){
  const list=options(g,p), find=(type)=>list.find(x=>x.type===type);
  let pick=choose(list);
  const chance=n=>randomInt(100)<n;
  const value=r=>[6,4,5,2,4,3][r];
  if(g.phase==='turn'){
    const by=key=>list.filter(x=>x.key===key);
    const bestTarget=key=>by(key).sort((a,b)=>{
      const threat=q=>handSlots(q).length*6+q.coins;
      return threat(player(g,b.target))-threat(player(g,a.target));
    })[0];
    if(p.coins>=7)pick=bestTarget('coup');
    else if(by('embezzle').length&&g.reserve>=2&&(!has(p,0)||chance(12)))pick=by('embezzle')[0];
    else if(by('kill').length&&(has(p,1)||chance(treasury(g)?18:60)))pick=bestTarget('kill');
    else if(by('convert').length&&chance(5))pick=by('convert')[0];
    else if(by('convertOther').length&&chance(4))pick=bestTarget('convertOther');
    else if(has(p,5)&&chance(15))pick=bestTarget('examine');
    else if(by('steal').length&&(has(p,2)||chance(13)))pick=bestTarget('steal');
    else if(has(p,0)||chance(42))pick=by('tax')[0];
    else if(has(p,g.moves.swap.role)&&chance(25))pick=by('swap')[0];
    else pick=by(chance(36)?'aid':'income')[0];
  }else if(g.phase==='proof')pick=find('show')||find('concede');
  else if(g.phase==='block'){
    pick=list.find(x=>x.type==='block'&&has(p,x.role))||
      (chance(g.pending.key==='kill'?52:13)?choose(list.slice(1)):find('pass'));
  }else if(g.phase.startsWith('challenge')){
    const {key,blockRole,target}=g.pending;
    const r=blockRole??g.moves[key].role;
    const known=[...p.hand,...g.players.flatMap(q=>q.shown)].filter(x=>x===r).length;
    pick=find(known>=copiesFor(g.players.length)||chance(target===p.id&&key==='kill'&&!has(p,4)?29:9)?'challenge':'pass');
  }else if(g.phase==='inspect'){
    pick=find(value(view(g,p).examined)>=4?'replace':'return');
  }else if(g.phase==='loss')pick=list.sort((a,b)=>value(p.hand[a.slot])-value(p.hand[b.slot]))[0];
  else if(g.phase==='exchange'){
    const cards=pool(g,p),score=x=>[...new Set(x.keep.map(i=>cards[i]))].reduce((n,r)=>n+value(r),0);
    pick=list.sort((a,b)=>score(b)-score(a))[0];
  }
  return {type:'answer',index:options(g,p).findIndex(o=>JSON.stringify(o)===JSON.stringify(pick))};
}
module.exports={check,start,reset,act,view,options,needs,choose,plan};
