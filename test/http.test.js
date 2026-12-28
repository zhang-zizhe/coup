'use strict';
const {server}=require('../server');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
test('LAN over HTTP: QR, private draft, ordinary turn, disconnect and rematch',async t=>{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const root='http://127.0.0.1:'+server.address().port;
  async function api(obj){
    const r=await fetch(root+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(obj)});
    assert.equal(r.status,200);
    return r.json();
  }
  for(const url of ['/','/app.js','/style.css','/data.js','/art/deck.webp','/art/title.woff','/art/city.webp','/crest.svg']){
    const r=await fetch(root+url);
    assert.ok(r.ok,url);await r.arrayBuffer();
  }
  assert.equal((await fetch(root+'/game.js')).status,404);
  const host=await api({type:'create',name:'房主'}),{code}=host.state;
  const guest=await api({type:'join',name:'访客',code});
  const play=(s,type='poll',args={})=>api({type,code,token:s.token,...args});
  assert.ok((await api({type:'qr',url:root+'/?room='+code})).svg.includes('path'));
  assert.ok((await play(guest,'start')).error);
  await play(host,'variant',{key:'draft',enabled:true});
  const draft=(await play(host,'start')).state;
  assert.equal(draft.phase,'draft');
  await play(host,'answer',{serial:draft.serial,index:4});
  const other=(await play(guest)).state;
  assert.equal(other.pick,undefined);
  assert.ok(other.players.every(p=>!('hand' in p)&&!('pick' in p)));
  await play(guest,'answer',{serial:draft.serial,index:0});
  const hostTurn=(await play(host)).state;
  assert.equal(hostTurn.phase,'turn');assert.equal(hostTurn.hand[0],4);
  const after=await play(host,'answer',{serial:hostTurn.serial,index:0});
  assert.equal(after.state.current,guest.state.me);
  assert.deepEqual((await play(guest)).state.hand.length,2);
  await play(guest,'leave');
  assert.ok((await play(guest)).expired);
  const lobby=(await play(host,'reset')).state;
  assert.equal(lobby.phase,'lobby');
  assert.equal(lobby.players[1].bot,true);
  assert.ok((await play(host,'leave')).left);
});
