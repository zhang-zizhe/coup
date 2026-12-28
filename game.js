'use strict';
const {randomInt}=require('node:crypto');
const {ROLES,MOVES}=require('./public/data');
const roles=ROLES.map((_,i)=>i);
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
const treasury=g=>50-g.players.reduce((n,p)=>n+p.coins,0);
const handSlots=p=>p.hand.flatMap((r,i)=>r===null?[]:[i]);
const has=(p,r)=>p.hand.includes(r);
function log(g,text){
  g.log.unshift({turn:g.round,text});
  if(g.log.length>100)g.log.pop();
}
function stage(g,phase,waiting){
  g.serial=(g.serial||0)+1;
  g.phase=phase;
  g.wait=waiting.map(p=>p.id);
}
function reset(g){
  Object.assign(g,{round:0,current:null,log:[],deck:[],extra:[],discard:[],pending:null,
    dispute:null,loss:null,winner:null});
  for(const p of g.players){
    p.hand=[];p.shown=[];delete p.pick;
  }
  stage(g,'lobby',[]);
}
function start(g){
  const n=g.players.length;
  check(n>=2&&n<=6,'需要 2 至 6 名玩家');
  reset(g);
  if(n!==2)g.variants.draft=false;
  g.current=player(g,g.lastWinner)?.id||g.players[0].id;
  for(const p of g.players)p.coins=n===2&&p.id===g.current?1:2;
  if(g.variants.draft){
    g.deck=shuffle([...roles]);
    log(g,'双人选牌 · 各自秘密保留一个角色');
    stage(g,'draft',g.players);
  }else{
    g.deck=shuffle([...roles,...roles,...roles]);
    for(const p of g.players)p.hand=g.deck.splice(-2);
    log(g,"发牌完成，"+player(g,g.current).name+" 先手");
    turn(g);
  }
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
    log(g,winner.name+' 成为唯一幸存者');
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
  const move=MOVES[a.key], target=player(g,a.target);
  g.pending={key:a.key,target:target?.id,blocker:null,blockRole:null};
  p.coins-=move.cost||0;
  log(g,p.name+(move.role!=null?' 声称是'+ROLES[move.role].name:'')+
    (target?'，对 '+target.name+' 发动':'，选择')+move.name+(move.cost?'（支付 '+move.cost+' 金）':''));
  if(move.role!=null)stage(g,'challenge',others(g,p));
  else defend(g);
}
// A claim is challenged first. Only afterwards can a legal blocker intervene.
function defend(g){
  g.dispute=null;
  const {key,target}=g.pending;
  if(!MOVES[key].blocks)return resolve(g);
  const eligible=target?[player(g,target)].filter(alive):others(g,player(g,g.current));
  if(!eligible.length)return resolve(g);
  stage(g,'block',eligible);
}
function blocked(g){
  log(g,player(g,g.pending.blocker).name+' 阻止了'+MOVES[g.pending.key].name);
  finish(g);
}
function steal(g,p,t){
  const amount=Math.min(t.coins,2);
  t.coins-=amount;p.coins+=amount;
  log(g,p.name+' 从 '+t.name+' 处拿走 '+amount+' 金');
}
function resolve(g){
  g.dispute=null;
  const p=player(g,g.current),{key,target}=g.pending,t=player(g,target);
  if(t&&!alive(t))return finish(g);
  if(key==='swap'){
    g.extra=g.deck.splice(-2);
    stage(g,'exchange',[p]);
    return;
  }
  if(key==='kill'||key==='coup')return lose(g,t,'end',MOVES[key].name);
  if(key==='steal')steal(g,p,t);
  else{
    const n=Math.min(treasury(g),{income:1,aid:2,tax:3}[key]);
    p.coins+=n;
    log(g,p.name+' 获得 '+n+' 金');
  }
  finish(g);
}
function dispute(g,p){
  const {blocker,blockRole,key}=g.pending;
  const claim=player(g,blocker||g.current);
  g.dispute={claim:claim.id,role:blockRole??MOVES[key].role,challenger:p.id};
  log(g,p.name+' 质疑 '+claim.name+' 的'+ROLES[g.dispute.role].name+'身份');
  stage(g,'proof',[claim]);
}
function proof(g,p,show){
  const {role,challenger}=g.dispute,q=player(g,challenger);
  const {blocker,key}=g.pending;
  if(show){
    const i=p.hand.indexOf(role);
    check(i>=0);
    g.deck.push(role);
    p.hand[i]=shuffle(g.deck).pop();
    log(g,p.name+' 亮出'+ROLES[role].name+'，洗回宫廷并补牌');
    return lose(g,q,blocker?'blocked':'defend','质疑失败');
  }
  log(g,p.name+' 未能证明身份');
  if(!blocker&&MOVES[key].cost){
    p.coins+=MOVES[key].cost;
    log(g,'行动取消，退还 '+MOVES[key].cost+' 金');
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
  log(g,p.name+' 失去影响力，翻开'+ROLES[role].name);
  g.loss=null;g.dispute=null;
  if(!alive(p)){
    // Rulebook p. 6: a failed defence against theft still pays the Captain
    // before any leftover coins go back to the Treasury.
    if(g.pending.key==='steal'&&g.pending.target===p.id&&['resolve','defend'].includes(next)){
      steal(g,player(g,g.current),p);
    }
    p.coins=0;
    log(g,p.name+' 被放逐，余款归还国库');
    if(survivors(g).length===1)return finish(g);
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
  log(g,p.name+' 换牌完成，归还 2 张牌');
  finish(g);
}
const needs=(g,p)=>g.wait?.includes(p.id);
function options(g,p){
  if(!needs(g,p))return [];
  switch(g.phase){
    case 'draft':return roles.map(role=>({type:'pick',role}));
    case 'turn':return Object.entries(MOVES).flatMap(([key,m])=>{
      if(p.coins<(m.cost||0)||p.coins>=10&&key!=='coup')return [];
      // A declaration is never conditioned on actually holding the role.
      if(!m.target)return [{type:'move',key}];
      return others(g,p).filter(q=>key!=='steal'||q.coins>0).map(q=>({type:'move',key,target:q.id}));
    });
    case 'challenge':case 'challengeBlock':return [{type:'pass'},{type:'challenge'}];
    case 'block':return [{type:'pass'},...MOVES[g.pending.key].blocks.map(role=>({type:'block',role}))];
    case 'proof':return [...(has(p,g.dispute.role)?[{type:'show'}]:[]),{type:'concede'}];
    case 'loss':return handSlots(p).map(slot=>({type:'lose',slot}));
    case 'exchange':{
      const n=handSlots(p).length;
      const result=[];
      for(let i=0;i<n+2;i++){
        if(n===1)result.push({type:'keep',keep:[i]});
        else for(let j=i+1;j<n+2;j++)result.push({type:'keep',keep:[i,j]});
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
          g.discard.push(...roles.filter(r=>r!==q.pick));
          delete q.pick;
        }
        log(g,'选牌完成，每人再获得 1 张随机牌');
        turn(g);
      }
      break;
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
      log(g,p.name+' 声称是'+ROLES[option.role].name+'，尝试阻止'+MOVES[g.pending.key].name);
      stage(g,'challengeBlock',others(g,p));break;
    case 'show':case 'concede':proof(g,p,option.type==='show');break;
    case 'lose':reveal(g,p,option.slot);break;
    case 'keep':exchange(g,p,option.keep);break;
  }
}
function view(g,p){
  const lobby=g.phase==='lobby';
  return {code:g.code,rev:g.rev,me:p.id,host:g.host,phase:g.phase,serial:g.serial||0,
    variants:{...g.variants},winner:g.winner,first:player(g,g.lastWinner)?.id||g.players[0]?.id,
    players:g.players.map(q=>({id:q.id,name:q.name,online:q.online,bot:q.bot,
      ...(lobby?{}:{coins:q.coins,count:handSlots(q).length,shown:[...q.shown]})})),
    ...lobby?{}:{current:g.current,round:g.round,stock:g.deck.length,treasury:treasury(g),
      pending:g.pending&&{...g.pending},dispute:g.dispute&&{...g.dispute},
      reason:g.loss?.reason,wait:[...g.wait],log:[...g.log],actions:options(g,p),
      hand:[...p.hand],pick:p.pick,
      pool:g.phase==='exchange'&&g.current===p.id?pool(g,p):undefined}};
}
// Bots reason from their own cards, revealed cards and the public claim only.
function plan(g,p){
  const list=options(g,p), find=(type)=>list.find(x=>x.type===type);
  let pick=choose(list);
  const chance=n=>randomInt(100)<n;
  const value=r=>[6,4,5,2,4][r];
  if(g.phase==='turn'){
    const by=key=>list.filter(x=>x.key===key);
    const bestTarget=key=>by(key).sort((a,b)=>{
      const threat=q=>handSlots(q).length*6+q.coins;
      return threat(player(g,b.target))-threat(player(g,a.target));
    })[0];
    if(p.coins>=7)pick=bestTarget('coup');
    else if(by('kill').length&&(has(p,1)||chance(18)))pick=bestTarget('kill');
    else if(by('steal').length&&(has(p,2)||chance(13)))pick=bestTarget('steal');
    else if(has(p,0)||chance(42))pick=by('tax')[0];
    else if(has(p,3)&&chance(25))pick=by('swap')[0];
    else pick=by(chance(36)?'aid':'income')[0];
  }else if(g.phase==='proof')pick=find('show')||find('concede');
  else if(g.phase==='block'){
    pick=list.find(x=>x.type==='block'&&has(p,x.role))||
      (chance(g.pending.key==='kill'?52:13)?choose(list.slice(1)):find('pass'));
  }else if(g.phase.startsWith('challenge')){
    const {key,blockRole,target}=g.pending;
    const r=blockRole??MOVES[key].role;
    const known=[...p.hand,...g.players.flatMap(q=>q.shown)].filter(x=>x===r).length;
    pick=find(known>=3||chance(target===p.id&&key==='kill'&&!has(p,4)?29:9)?'challenge':'pass');
  }else if(g.phase==='loss')pick=list.sort((a,b)=>value(p.hand[a.slot])-value(p.hand[b.slot]))[0];
  else if(g.phase==='exchange'){
    const cards=pool(g,p),score=x=>[...new Set(x.keep.map(i=>cards[i]))].reduce((n,r)=>n+value(r),0);
    pick=list.sort((a,b)=>score(b)-score(a))[0];
  }
  return {type:'answer',index:options(g,p).findIndex(o=>JSON.stringify(o)===JSON.stringify(pick))};
}
module.exports={check,start,reset,act,view,options,needs,choose,plan};
