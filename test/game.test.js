'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {start,reset,act,view,options,needs,plan}=require('../game');
const {dispatch,rooms,tick}=require('../rooms');
function setup(n=3,draft=false,extras={}){
  const g={players:Array.from({length:n},(_,i)=>({name:'玩家'+i,id:'p'+i,token:'private'+i})),variants:{draft,...extras}};
  start(g);
  return g;
}
function answer(g,n,filter){
  const p=g.players[n],opts=options(g,p);
  const index=opts.findIndex(a=>Object.entries(filter).every(([k,v])=>JSON.stringify(a[k])===JSON.stringify(v)));
  assert.ok(index>=0,JSON.stringify({phase:g.phase,want:filter,opts}));
  act(g,p,{type:'answer',serial:g.serial,index});
}
function move(g,n,key,target){answer(g,n,{key,...(target==null?{}:{target:'p'+target})})}
function pass(g){
  const waiting=[...g.wait];
  for(const id of waiting)answer(g,g.players.findIndex(p=>p.id===id),{type:'pass'});
}
const respond=(g,n,type)=>answer(g,n,{type});
function lose(g,n,slot){answer(g,n,{type:'lose',slot})}
function fixed(hands,extras={}){
  const g=setup(hands.length,false,extras);
  g.deck=Array.from({length:15},(_,i)=>g.roles[i%5]);
  hands.forEach((cards,i)=>{
    g.players[i].hand=[...cards];
    for(const r of cards){assert.ok(g.deck.includes(r));g.deck.splice(g.deck.indexOf(r),1)}
  });
  return g;
}
function conserved(g){
  if(g.phase==='draft')return;
  const cards=[...g.deck,...g.extra,...g.discard,...g.players.flatMap(p=>[...p.hand.filter(c=>c!==null),...p.shown])];
  const n=g.players.length,copies=n>8?5:n>6?4:3;
  assert.equal(cards.length,copies*5);
  for(const i of [0,1,2,g.variants.inquisitor?5:3,4])assert.equal(cards.filter(c=>c===i).length,copies);
  const v=view(g,g.players[0]);
  assert.equal(v.treasury+v.reserve+g.players.reduce((sum,p)=>sum+p.coins,0),50);
  assert.ok(v.treasury>=0);
  for(const p of g.players){
    assert.ok(p.coins>=0);
    if(p.shown.length===2)assert.equal(p.coins,0);
  }
}
test('p. 1–3 · 2–6 seats, circle, open coins and 10-coin obligation',()=>{
  for(let n=2;n<=6;n++){
    const g=setup(n);
    assert.equal(g.deck.length,15-2*n);
    assert.deepEqual(g.players.map(p=>p.coins),[n===2?1:2,...Array(n-1).fill(2)]);
    for(let i=0;i<n;i++){assert.equal(g.current,'p'+i);move(g,i,'income')}
    const p=g.players[0];
    assert.ok(!options(g,p).some(x=>x.key==='coup'));
    p.coins=10;
    const forced=options(g,p);
    assert.equal(forced.length,n-1);
    assert.ok(forced.every(a=>a.key==='coup'));
    move(g,0,'coup',1);
    assert.equal(p.coins,3);
    assert.equal(g.phase,'loss');
    lose(g,1,1);conserved(g);
  }
});
test('p. 3–5 · bluff succeeds unchallenged, proof replaces, third-party challenge wins',()=>{
  const g=fixed([[2,4],[0,1],[0,4]]),[a,b,c]=g.players;
  move(g,0,'tax');pass(g);assert.equal(a.coins,5);
  move(g,1,'tax');respond(g,2,'challenge');
  respond(g,1,'show');lose(g,2,1);
  assert.equal(b.coins,5);assert.equal(c.shown[0],4);conserved(g);
  move(g,2,'steal',1);respond(g,0,'challenge');
  assert.deepEqual(options(g,c),[{type:'concede'}]);
  respond(g,2,'concede');lose(g,2,0);
  assert.equal(c.coins,0);assert.equal(b.coins,5);assert.equal(g.current,a.id);
});
test('p. 4–5 · any other seat may block aid, any other seat may challenge the block',()=>{
  const g=fixed([[0,3],[0,1],[2,4]]);
  move(g,0,'aid');
  assert.deepEqual(g.wait,['p1','p2']);
  answer(g,1,{type:'block',role:0});
  assert.deepEqual(g.wait,['p0','p2']);
  respond(g,2,'challenge');respond(g,1,'show');lose(g,2,0);
  assert.equal(g.players[0].coins,2);
  move(g,1,'aid');answer(g,2,{type:'block',role:0});respond(g,0,'challenge');
  respond(g,2,'concede');lose(g,2,1);
  assert.equal(g.players[1].coins,4);conserved(g);
});
test('p. 4–5 · assassination refunds only when the original declaration fails',()=>{
  const g=fixed([[1,0],[2,4],[3,4]]);
  const [a,b]=g.players;a.coins=3;
  move(g,0,'kill',1);assert.equal(a.coins,0);
  respond(g,2,'challenge');respond(g,0,'concede');lose(g,0,1);
  assert.equal(a.coins,3);
  b.coins=3;move(g,1,'kill',2);pass(g);
  assert.deepEqual(g.wait,['p2']);
  answer(g,2,{type:'block',role:4});pass(g);assert.equal(b.coins,0);
  assert.equal(g.players[2].shown.length,0);conserved(g);
});
test('p. 4 · exchange may keep either original card or both, with one influence too',()=>{
  for(const single of [false,true]){
    const g=setup(),p=g.players[0];
    if(single){p.shown.push(p.hand[0]);p.hand[0]=null}
    const hand=[...p.hand];
    move(g,0,'swap');pass(g);
    assert.equal(view(g,p).pool.length,single?3:4);
    assert.equal(options(g,p).length,single?3:6);
    assert.ok(!JSON.stringify(view(g,g.players[1])).includes('"pool"'));
    answer(g,0,{keep:single?[0]:[0,1]});
    assert.deepEqual(p.hand,hand);
    assert.equal(g.deck.length,9);conserved(g);
  }
});
test('p. 6 · the Captain collects before the exiled blocker returns their balance',()=>{
  const g=fixed([[2,3],[1,4],[0,0]]);
  const [a,b]=g.players;
  a.coins=3;b.shown.push(b.hand[1]);b.hand[1]=null;
  move(g,0,'steal',1);pass(g);
  assert.deepEqual(g.wait,['p1']);
  assert.deepEqual(options(g,b).map(x=>x.role),[undefined,2,3]);
  answer(g,1,{type:'block',role:3});respond(g,0,'challenge');respond(g,1,'concede');lose(g,1,0);
  assert.equal(a.coins,5);assert.equal(b.coins,0);assert.equal(g.current,'p2');conserved(g);
});
test('p. 4 · theft takes only one if the target has one',()=>{
  const g=setup();g.players[1].coins=1;
  move(g,0,'steal',1);pass(g);pass(g);
  assert.equal(g.players[0].coins,3);assert.equal(g.players[1].coins,0);
});
test('p. 7 · double danger, failed challenge and failed Contessa both cost two influences',()=>{
  for(const bluffed of [false,true]){
    const g=fixed([[1,2],[3,0],[4,1]]);
    g.players[0].coins=4;
    move(g,0,'kill',1);
    if(bluffed){
      pass(g);answer(g,1,{type:'block',role:4});
      respond(g,2,'challenge');respond(g,1,'concede');
    }else{respond(g,1,'challenge');respond(g,0,'show')}
    lose(g,1,1);
    if(!bluffed){assert.equal(g.phase,'block');pass(g)}
    assert.equal(g.phase,'loss');lose(g,1,0);
    assert.deepEqual(g.players[1].shown,[0,3]);
    assert.equal(g.players[0].coins,1);assert.equal(g.current,'p2');conserved(g);
  }
});
test('p. 7 · duel choices private, 3-card court, winner plays first after reset',()=>{
  const g=setup(2,true),[a,b]=g.players;
  answer(g,0,{role:4});
  assert.ok(!JSON.stringify(view(g,b)).includes('"pick":4'));
  assert.equal(options(g,a).length,0);answer(g,1,{role:4});
  assert.equal(g.deck.length,3);assert.equal(g.discard.length,8);
  assert.equal(a.hand[0],4);assert.equal(b.hand[0],4);conserved(g);
  a.shown.push(a.hand[0]);a.hand[0]=null;
  move(g,0,'income');b.coins=7;move(g,1,'coup',0);lose(g,0,1);
  assert.equal(g.winner,b.id);reset(g);start(g);
  assert.equal(g.current,b.id);assert.equal(b.coins,1);
});
test('room access, stale answers, seat migration and secret state boundaries',()=>{
  const root=dispatch({type:'create',name:'A'}),code=root.state.code;
  const peer=dispatch({type:'join',code,name:'B'});
  const call=(token,type,args={})=>dispatch({type,code,token,...args});
  assert.throws(()=>call(peer.token,'start'));
  const s=call(root.token,'start').state;
  assert.equal(s.hand.length,2);
  for(const p of s.players)assert.ok(!('hand' in p)&&!('token' in p));
  assert.ok(!('deck' in s));
  const a={serial:s.serial,index:0};
  assert.throws(()=>call(peer.token,'answer',a));
  call(root.token,'answer',a);
  assert.throws(()=>call(root.token,'answer',a));
  const room=rooms.get(code);
  room.players[0].seen=Date.now()-46000;tick();
  assert.equal(room.host,peer.state.me);
  assert.ok(call(root.token,'poll').state.players[0].online);
  rooms.delete(code);
});
test('complete simulated matches keep 15 cards, 50 coins and one winner across all modes',()=>{
  for(let n=2;n<=6;n++)for(let round=0;round<24;round++){
    const g=setup(n,n===2&&round%2===0);
    for(let k=0;k<1500&&!g.winner;k++){
      const p=g.players.find(q=>needs(g,q));
      assert.ok(p,g.phase);
      act(g,p,{...plan(g,p),serial:g.serial});conserved(g);
    }
    assert.ok(g.winner);
    assert.equal(g.players.filter(p=>p.shown.length<2).length,1);
  }
});

const inq={inquisitor:true},politics={factions:true},both={...inq,...politics};
const side=(g,n=0)=>answer(g,g.players.findIndex(p=>p.id===g.current),{type:'side',side:n});
const targets=(g,key)=>options(g,g.players.find(p=>p.id===g.current)).filter(o=>o.key===key).map(o=>o.target);
test('2–10 seats · independent switches, deck scaling, draft and rematch starter',()=>{
  for(let n=2;n<=10;n++)for(const variants of [{},inq,politics,both]){
    const g=setup(n,false,variants);
    conserved(g);
    assert.equal(g.deck.length,(n>8?25:n>6?20:15)-2*n);
    assert.equal(g.roles.includes(5),!!variants.inquisitor);
    assert.equal(g.roles.includes(3),!variants.inquisitor);
    if(variants.factions)side(g);
    assert.equal(targets(g,'examine').length>0,!!variants.inquisitor);
    assert.equal(targets(g,'convert').length>0,!!variants.factions);
  }
  const g=setup(2,true,both);
  assert.deepEqual(options(g,g.players[0]).map(o=>o.role),[0,1,2,5,4]);
  answer(g,0,{role:5});answer(g,1,{role:0});side(g,1);
  assert.equal(g.players[0].coins,1);
  assert.deepEqual(g.players.map(p=>p.side),[1,0]);conserved(g);
  g.lastWinner='p1';reset(g);start(g);
  answer(g,0,{role:0});answer(g,1,{role:5});side(g,1);
  assert.deepEqual(g.players.map(p=>p.side),[0,1]);
  assert.equal(g.current,'p1');assert.equal(g.players[1].coins,1);
  assert.throws(()=>setup(11));
});
test('Inquisitor exchanges one with one or two influence and may block theft',()=>{
  for(const single of [false,true]){
    const g=fixed([[5,1],[4,2],[0,0]],inq),[a,b]=g.players;
    if(single){a.shown.push(a.hand[1]);a.hand[1]=null}
    move(g,0,'swap');pass(g);
    const pool=view(g,a).pool;
    assert.equal(pool.length,single?2:3);
    assert.equal(options(g,a).length,pool.length);
    assert.equal(view(g,b).pool,undefined);
    answer(g,0,{keep:single?[1]:[1,2]});
    assert.ok(a.hand.includes(pool.at(-1)));
    assert.equal(g.deck.length,9);
    move(g,1,'steal',0);pass(g);
    assert.deepEqual(options(g,a).map(o=>o.role),[undefined,2,5]);
    answer(g,0,{type:'block',role:5});pass(g);assert.equal(b.coins,2);
    conserved(g);
  }
});
test('Examine is target-selected, secret even in history, and draws before returning',()=>{
  for(const replace of [true,false]){
    const g=fixed([[5,2],[0,4],[1,2]],inq),[a,b,c]=g.players;
    move(g,0,'examine',1);
    assert.equal(g.phase,'challenge');pass(g);
    assert.deepEqual(g.wait,[b.id]);assert.equal(g.phase,'offer');
    assert.throws(()=>act(g,a,{type:'answer',index:0,serial:g.serial}));
    const deckBefore=[...g.deck],next=g.deck.at(-1);
    answer(g,1,{type:'offer',slot:1});
    assert.equal(view(g,a).examined,4);
    for(const p of [b,c]){
      const s=view(g,p);
      assert.ok(!('examined' in s)&&!('examinedSlot' in s));
      assert.ok(!JSON.stringify(s.pending).includes('slot'));
      assert.ok(!JSON.stringify(s.log).includes('伯爵夫人'));
      assert.equal(s.actions.length,0);
    }
    respond(g,0,replace?'replace':'return');
    assert.deepEqual(b.hand,[0,replace?next:4]);
    if(!replace)assert.deepEqual(g.deck,deckBefore);
    assert.equal(view(g,a).examined,undefined);assert.equal(g.examinedSlot,null);
    assert.equal(g.current,b.id);conserved(g);
  }
});
test('A successful challenge cancels an examination before any card is offered',()=>{
  const g=fixed([[0,1],[2,2],[5,4]],inq);
  move(g,0,'examine',1);respond(g,2,'challenge');respond(g,0,'concede');lose(g,0,0);
  assert.equal(g.phase,'turn');assert.equal(g.current,'p1');assert.equal(g.examinedSlot,null);
});
test('Faction restrictions apply to attacks and aid blocks only, until all survivors align',()=>{
  const g=setup(5,false,both),[a,b,c,d]=g.players;
  g.lastWinner=c.id;start(g);side(g,1);
  assert.deepEqual(g.players.map(p=>p.side),[0,1,1,0,1]);
  c.coins=7;
  for(const key of ['kill','coup','steal','examine'])assert.deepEqual(targets(g,key),[a.id,d.id]);
  assert.deepEqual(targets(g,'convertOther'),['p0','p1','p3','p4']);
  move(g,2,'aid');assert.deepEqual(g.wait,[a.id,d.id]);
  answer(g,0,{type:'block',role:0});assert.ok(g.wait.includes(d.id));
  pass(g);
  move(g,3,'tax');assert.ok(g.wait.includes(a.id));pass(g);
  for(const q of g.players.filter(p=>p.side===1)){
    q.shown.push(...q.hand);q.hand=[null,null];q.coins=0;
  }
  g.current=a.id;g.wait=[a.id];
  assert.deepEqual(targets(g,'examine'),[d.id]);
  move(g,0,'aid');assert.deepEqual(g.wait,[d.id]);conserved(g);
});
test('Conversion pays the public reserve, may cross either side, and cannot be challenged',()=>{
  const g=setup(4,false,politics),[a,b,c,d]=g.players;side(g);
  const bank=view(g,a).treasury;
  assert.equal(targets(g,'embezzle').length,0);
  move(g,0,'convert');assert.equal(a.coins,1);assert.equal(a.side,1);
  assert.equal(g.reserve,1);assert.equal(g.current,b.id);
  move(g,1,'convertOther',0);
  assert.equal(a.side,0);assert.equal(b.coins,0);assert.equal(g.reserve,3);
  assert.equal(view(g,c).treasury,bank);
  move(g,2,'embezzle');assert.ok(g.wait.includes(a.id));pass(g);
  assert.equal(c.coins,5);assert.equal(g.reserve,0);assert.equal(g.current,d.id);
  d.coins=10;assert.ok(options(g,d).every(o=>o.key==='coup'));
  conserved(g);reset(g);assert.equal(g.reserve,0);assert.equal(a.side,undefined);
});
test('Embezzlement proof shows and replaces all live cards, never the revealed Duke',()=>{
  for(const single of [false,true]){
    const g=fixed([[1,single?0:4],[2,4],[0,0]],politics),[a,b]=g.players;
    side(g);g.reserve=3;
    if(single){a.shown.push(a.hand[1]);a.hand[1]=null}
    move(g,0,'embezzle');respond(g,1,'challenge');respond(g,0,'show');
    assert.ok(g.log[0].text.includes(single?'出示刺客，':'出示刺客、伯爵夫人'));
    assert.equal(g.deck.length,9);assert.equal(g.phase,'loss');
    lose(g,1,1);
    assert.equal(a.coins,5);assert.equal(b.shown.length,1);assert.equal(g.reserve,0);
    if(single)assert.equal(a.hand[1],null);
    conserved(g);
  }
});
test('Duke cannot prove absence, voluntary concession also leaves the reserve intact',()=>{
  for(const duke of [true,false]){
    const g=fixed([[1,duke?0:4],[2,4],[0,0]],politics),[a]=g.players;
    side(g);g.reserve=4;
    move(g,0,'embezzle');respond(g,2,'challenge');
    assert.equal(options(g,a).some(o=>o.type==='show'),!duke);
    respond(g,0,'concede');lose(g,0,0);
    assert.equal(a.coins,2);assert.equal(g.reserve,4);assert.equal(g.current,'p1');conserved(g);
  }
});
test('10-seat lobby, host-only toggles, no role changes midgame, no 11th player',()=>{
  const first=dispatch({type:'create',name:'赤狐'}),code=first.state.code;
  const guest=dispatch({type:'join',name:'暗鸦',code});
  const call=(type,args={})=>dispatch({type,code,token:first.token,...args});
  for(const key of ['inquisitor','factions']){
    assert.throws(()=>call('variant',{token:guest.token,key,enabled:true}));
    call('variant',{key,enabled:true});
  }
  for(let n=2;n<10;n++)call('bot');
  assert.throws(()=>call('bot'));assert.throws(()=>dispatch({type:'join',code,name:'超员'}));
  const s=call('start').state;
  assert.equal(s.stock,5);assert.equal(s.phase,'allegiance');
  assert.throws(()=>call('variant',{key:'inquisitor',enabled:false}));
  rooms.delete(code);
});
test('Bots complete 144 more games across 2–10 players with each expansion combination',()=>{
  for(let n=2;n<=10;n++)for(const variants of [{},inq,politics,both])for(let i=0;i<4;i++){
    const g=setup(n,n===2&&i%2===1,variants);
    for(let step=0;step<3000&&!g.winner;step++){
      const p=g.players.find(q=>needs(g,q));
      assert.ok(p,g.phase);
      act(g,p,{...plan(g,p),serial:g.serial});conserved(g);
    }
    assert.ok(g.winner);
    assert.equal(g.players.filter(p=>p.shown.length<2).length,1);
  }
});
