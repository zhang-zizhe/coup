'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {once} = require('node:events');
const {spawn, execFileSync} = require('node:child_process');
const {mkdtempSync, rmSync} = require('node:fs');
const path = require('node:path');
const {tmpdir} = require('node:os');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');

test('iPhone chooses the local hotspot before cellular, with Wi-Fi and offline fallbacks',()=>{
  execFileSync('python3',['-m','unittest','discover','-s','test','-p','hotspot_test.py'],{cwd:path.resolve(__dirname,'..')});
});

test('iPhone bundle: isolated host relay, LAN actions, reconnect, reset and 10 clients', {timeout:65000},async t=>{
  const tmp = mkdtempSync(path.join(tmpdir(),'coup-build-'));
  execFileSync('python3',[path.resolve(__dirname,'../iphone/build.py'), tmp]);
  const proc = spawn('python3',[path.join(tmp,'coup.py'),'--no-open']);
  let alive=true,timer,errors='';
  proc.stderr.on('data',data=>{errors+=data});
  t.after(async()=>{
    alive=false;
    clearInterval(timer);
    if(proc.exitCode===null){proc.kill();await once(proc,'exit')}
    rmSync(tmp,{force:true,recursive:true});
    assert.equal(errors,'');
  });
  const [data]=await once(proc.stdout,'data');
  let line=data.toString();
  if(!line.includes('http:')) line+=(await once(proc.stdout,'data'))[0];
  const local=line.match(/http:\/\/127.0.0.1:\d+/)[0];
  const guest=local.replace('127.0.0.1','127.0.0.2');
  const post=(base,body,route='/api',extra={})=>fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json','Origin':base,...extra},body:JSON.stringify(body)});
  const request=async(base,body)=>{
    const r=await post(base,body);
    assert.equal(r.status,200);
    return r.json();
  };
  const localHTML=await (await fetch(local)).text();
  const port=Number(new URL(local).port);
  assert.equal((await request(local,{type:'network'})).port,port);
  assert.deepEqual(await request(guest,{type:'network'}),{ips:[],port});
  const key=localHTML.match(/name="table-key" content="([\da-f]+)"/)[1];
  const guestHTML=await (await fetch(guest+'/?room=1234')).text();
  assert.ok(guestHTML.includes('content="guest"'));
  assert.ok(!guestHTML.includes('table-key')&&!guestHTML.includes('/host.js'));
  assert.equal((await fetch(guest+'/host.js')).status,404);
  assert.equal((await fetch(guest+'/coup.py')).status,404);
  assert.equal((await post(guest,[],'/table/step',{'X-Table-Key':key})).status,403);
  assert.equal((await post(local,[],'/table/step')).status,403);
  assert.equal((await post(local,{},'/api',{'Origin':'https://example.org'})).status,403);
  for(const file of ['app.js','style.css','data.js','art/deck.webp','art/inquisitor.webp','art/title.woff','art/city.webp']) {
    const r=await fetch(guest+'/'+file);
    assert.ok(r.ok,file);
    await r.arrayBuffer();
  }
  // Run the shipped engine directly with the same Web Crypto and HTTP protocol.
  const script=await (await fetch(local+'/host.js')).text();
  vm.runInNewContext(script,{
    crypto:webcrypto,document:{querySelector:()=>({content:key}),addEventListener(){}},navigator:{},
    setInterval:(fn,d)=>(timer=setInterval(fn,d)),setTimeout,location:new URL(local),
    fetch:(url,init)=>alive?fetch(local+url,init):{status:403}
  });
  assert.ok((await request(guest,{type:'create',name:'来客'})).error);
  const first=await request(local,{type:'create',name:'开房手机'});
  const code=first.state.code;
  const qr=await request(local,{type:'qr',url:guest+'/?room='+code});
  assert.ok(qr.svg.includes('<path'));
  const hotspot=await request(local,{type:'qr',url:`http://172.20.10.1:${port}/?room=${code}`});
  assert.ok(hotspot.svg.includes('<path'));
  assert.notEqual(qr.svg,hotspot.svg);
  const clients=[first];
  const play=(i,type='poll',args={})=>request(i?guest:local,{code,type,token:clients[i].token,...args});
  const join=async i=>clients.push(await request(guest,{type:'join',name:'来客'+i,code}));
  for(let i=1;i<4;i++) await join(i);
  assert.ok((await play(2,'variant',{key:'draft',enabled:true})).error);
  assert.ok((await play(0,'variant',{key:'draft',enabled:true})).error);
  const start=(await play(0,'start')).state;
  assert.equal(start.phase,'turn');
  let winner;
  for(let n=0;n<900;n++){
    const states=await Promise.all(clients.map((_,i)=>play(i).then(r=>r.state)));
    assert.ok(states.every(s=>s.rev===states[0].rev));
    if(n===0) {
      for(const s of states) for(const p of s.players) {
        assert.equal(p.count,2);
        assert.ok(!('hand' in p)&&!('token' in p));
      }
      const rejoined=await play(2);
      assert.deepEqual(rejoined.state.hand,states[2].hand);
    }
    if(states[0].winner){winner=states[0].winner;break}
    const i=states.findIndex(s=>s.actions.length);
    assert.ok(i>=0);
    const {actions,serial}=states[i];
    const index=Math.max(0,actions.findIndex(a=>a.key==='coup'));
    const res=await play(i,'answer',{index,serial});
    assert.ok(!res.error,res.error);
  }
  assert.ok(winner);
  assert.equal((await play(0,'reset')).state.phase,'lobby');
  for(let i=4;i<10;i++) await join(i);
  assert.ok((await request(guest,{type:'join',name:'超员',code})).error);
  for(const key of ['inquisitor','factions'])await play(0,'variant',{key,enabled:true});
  const begin=(await play(0,'start')).state;
  assert.equal(begin.phase,'allegiance');
  const starter=clients.findIndex(c=>c.state.me===winner);
  await play(starter,'answer',{serial:begin.serial,index:1});
  const seats=await Promise.all(clients.map((_,i)=>play(i)));
  assert.ok(seats.every(r=>r.state.phase==='turn'&&r.state.players.length===10&&r.state.stock===5));
  assert.ok(seats.every(r=>!r.state.hand.includes(3)&&r.state.variants.inquisitor&&r.state.variants.factions));
  assert.equal(seats[0].state.players.filter(p=>p.side===1).length,5);
});
