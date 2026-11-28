import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRoom,apply,view} from '../worker/game.mjs';
import worker from '../worker/index.mjs';
import catalog from '../shared/table-messages.json' with {type:'json'};
const tokens=['a','b','c','d'].map(x=>x.repeat(32));
function fixture(){const r=makeRoom('123456',tokens[0],'甲');for(let i=1;i<4;i++)apply(r,tokens[i],'join',{name:'玩家'+i});return r;}
test('only seated players and fixed emoji/voice IDs can send; no arbitrary text enters the view',()=>{
 const r=fixture();assert.throws(()=>apply(r,'e'.repeat(32),'tableMessage',{kind:'emoji',key:'smile'}));
 for(const data of [{kind:'custom',key:'hello'},{kind:'voice',key:'<script>'},null,{kind:'emoji',key:'https://example.com/'}])assert.throws(()=>apply(r,tokens[0],'tableMessage',data));
 apply(r,tokens[0],'tableMessage',{kind:'voice',key:'nice',text:'ignored arbitrary text'});
 for(const token of tokens){const v=view(r,token);assert.equal(v.tableEvents.length,1);assert.equal(v.tableEvents[0].seat,0);assert.equal(v.tableEvents[0].key,'nice');assert.ok(v.tableEvents[0].remainingMs>0);assert.equal('at'in v.tableEvents[0],false);assert.equal('messageCooldowns'in v,false);assert.equal(JSON.stringify(v).includes('ignored arbitrary text'),false);assert.equal(JSON.stringify(v).includes(tokens[0]),false);}
});
test('combined cooldown survives emoji/voice switching; old events expire',()=>{
 const clock=Date.now;let now=10000;Date.now=()=>now;try{const r=fixture();apply(r,tokens[0],'tableMessage',{kind:'emoji',key:'smile'});assert.throws(()=>apply(r,tokens[0],'tableMessage',{kind:'voice',key:'hello'}),/歇一小会儿/);apply(r,tokens[1],'tableMessage',{kind:'voice',key:'hello'});now+=2000;apply(r,tokens[0],'tableMessage',{kind:'voice',key:'nice'});assert.equal(view(r,tokens[2]).tableEvents.length,3);now+=6501;assert.equal(view(r,tokens[2]).tableEvents.length,0);}finally{Date.now=clock;}
});
test('all catalog choices work in lobby and table event history is bounded',()=>{
 const clock=Date.now;let now=10000;Date.now=()=>now;try{const r=fixture();for(const kind of ['emoji','voice'])for(const item of catalog[kind]){now+=2000;apply(r,tokens[0],'tableMessage',{kind,key:item.id});assert.equal(view(r,tokens[0]).tableEvents.at(-1).key,item.id);}r.tableEvents=Array.from({length:40},(_,i)=>({id:String(i),at:now,seat:i%4,kind:'emoji',key:'smile'}));now+=2000;apply(r,tokens[0],'tableMessage',{kind:'voice',key:'again'});assert.equal(r.tableEvents.length,20);}finally{Date.now=clock;}
});
test('concurrent messages preserve both senders while a stale play remains rejected',async()=>{
 const store=new Map(),BUCKET={async get(k){const x=store.get(k);return x?{etag:x.etag,json:async()=>JSON.parse(x.body)}:null;},async put(k,body,options){const old=store.get(k);if(options?.onlyIf?.etagMatches&&old?.etag!==options.onlyIf.etagMatches)return null;if(options?.onlyIf?.etagDoesNotMatch==='*'&&old)return null;const row={etag:crypto.randomUUID(),body};store.set(k,row);return row;}};
 async function post(path,seat,body){const res=await worker.fetch(new Request('https://game.test'+path,{method:'POST',headers:{authorization:'Bearer '+tokens[seat]},body:JSON.stringify(body)}),{BUCKET});return {status:res.status,data:await res.json()};}
 const created=await post('/api/create',0,{name:'甲'}),path='/api/room/'+created.data.code;const joined=await post(path,1,{action:'join',data:{name:'乙'}}),v=joined.data;
 const results=await Promise.all([0,1].map(seat=>post(path,seat,{action:'tableMessage',version:v.version,round:v.round,data:{kind:seat?'voice':'emoji',key:seat?'nice':'smile'}})));
 assert.ok(results.every(x=>x.status===200));const saved=JSON.parse(store.get('room/'+v.code).body);assert.equal(saved.tableEvents.length,2);assert.deepEqual(new Set(saved.tableEvents.map(e=>e.seat)),new Set([0,1]));
 const stale=await post(path,0,{action:'play',version:v.version,round:v.round,data:{cards:['S3']}});assert.equal(stale.status,409);
});
test('music and interaction assets are self-hosted and audio supports byte ranges',async()=>{
 const path='https://game.test/assets/audio/table-theme-v1.mp3',head=await worker.fetch(new Request(path,{method:'HEAD'}),{});assert.equal(head.status,200);assert.equal(head.headers.get('content-type'),'audio/mpeg');assert.ok(Number(head.headers.get('content-length'))>100000);
 const part=await worker.fetch(new Request(path,{headers:{range:'bytes=0-1023'}}),{});assert.equal(part.status,206);assert.match(part.headers.get('content-range'),/^bytes 0-1023\//);assert.equal((await part.arrayBuffer()).byteLength,1024);
 const tail=await worker.fetch(new Request(path,{headers:{range:'bytes=-10'}}),{});assert.equal(tail.status,206);assert.equal((await tail.arrayBuffer()).byteLength,10);
 assert.equal((await worker.fetch(new Request(path,{headers:{range:'bytes=999999999-'}}),{})).status,416);
 const page=await (await worker.fetch(new Request('https://game.test/'),{})).text(),scriptPath=page.match(/<script src="([^"]+)"/)[1];assert.match(scriptPath,/^\/assets\/table-extras-[a-f0-9]{12}\.js$/);const script=await worker.fetch(new Request('https://game.test'+scriptPath),{});assert.equal(script.status,200);const source=await script.text();assert.ok(!source.includes('/* message catalog */ null'));for(const item of catalog.voice)assert.ok(source.includes(item.text));
});

test('every dialogue and game announcement has a self-hosted audio clip',async()=>{
 const {default:calls}=await import('../shared/table-audio.json',{with:{type:'json'}});
 for(const [kind,items]of [['voice',catalog.voice],['call',calls]])for(const item of items){const response=await worker.fetch(new Request('https://game.test/assets/audio/'+kind+'-'+item.id+'-v1.mp3',{method:'HEAD'}),{});assert.equal(response.status,200,item.id);assert.equal(response.headers.get('content-type'),'audio/mpeg');assert.ok(Number(response.headers.get('content-length'))>1000);}
});
