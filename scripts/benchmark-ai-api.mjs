import worker from '../worker/index.mjs';
import {makeRoom,deal} from '../worker/game.mjs';
import {fixtureDeck,parseArgs} from './simulate.mjs';
import {saveReport,sourceIdentity} from './evaluate-bots.mjs';
const tokens=['a','b','c','d'].map(c=>c.repeat(32)),store=new Map();
const BUCKET={async get(k){const row=store.get(k);if(!row)return null;const {etag,value}=row;return {etag,json:async()=>JSON.parse(value)};},async put(k,value,opts){const old=store.get(k);if(opts?.onlyIf?.etagMatches!==old?.etag)return null;const row={value,etag:crypto.randomUUID()};store.set(k,row);return row;}};
const original=Date.now;let now=original(),requests=0,conflicts=0;const times=[];
try{Date.now=()=>now;
 for(let i=0;i<8;i++){const code=String(700000+i),room=makeRoom(code,tokens[0],'合成电脑0');room.players=tokens.map((token,s)=>({token,name:'合成电脑'+s,ready:true,bot:true}));room.round=2;deal(room);const d=fixtureDeck(60000+i);room.phase='play';room.botDifficulty='master';Object.assign(room.g,{hands:[0,1,2,3].map(s=>d.slice(s*12,s*12+12)),bottom:d.slice(48),publicDiscard:d.slice(48),dealt:48,level:2,trump:'H',turn:0});delete room.g.stock;store.set('room/'+code,{etag:crypto.randomUUID(),value:JSON.stringify(room)});}
 for(let wave=0;wave<24;wave++){now+=5000;const before=new Map([...store].map(([k,r])=>[k,JSON.parse(r.value)]));const tasks=[];
  for(let i=0;i<8;i++)for(let s=0;s<4;s++)tasks.push((async()=>{const started=performance.now(),response=await worker.fetch(new Request('https://game.test/api/room/'+(700000+i),{headers:{authorization:'Bearer '+tokens[s]}}),{BUCKET});times.push(performance.now()-started);requests++;if(response.status!==200)throw new Error('Unexpected API status '+response.status);const body=await response.json();if(body.g.hands||body.g.publicHistory)throw new Error('Private state leaked');})());
  await Promise.all(tasks);for(const [key,row]of store){const a=before.get(key),b=JSON.parse(row.value);if(b.version!==a.version+(a.phase==='result'?0:1))throw new Error('Concurrent polling advanced a room more than once');conflicts+=3;}
 }
}finally{Date.now=original;}
times.sort((a,b)=>a-b);const report={kind:'in-process-memory-R2-CAS-concurrency',...await sourceIdentity(),rooms:8,simultaneousClientsPerRoom:4,waves:24,requests,expectedConflictingWrites:conflicts,errors:0,duplicateAdvances:0,latencyMs:{p50:times[Math.floor(times.length*.5)],p95:times[Math.floor(times.length*.95)],max:times.at(-1)},limitations:'Node in-process simulated R2; excludes WAN latency, actual Cloudflare CPU quotas and multi-isolate load.'};
await saveReport(parseArgs(process.argv.slice(2)).out||'reports/ai-v2/api-concurrency.json',report);console.log(JSON.stringify(report,null,2));
