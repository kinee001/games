import {html} from './page.mjs';
import {assets} from './assets.mjs';
import {makeRoom,apply,tickBots,view,migrate} from './game.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
const error=(m,status=400)=>Object.assign(new Error(m),{status});
const validToken=t=>typeof t==='string'&&/^[a-f0-9]{32}$/.test(t);
const name=n=>{if(typeof n!=='string'||!n.trim()||[...n.trim()].length>12||/[\x00-\x1f<>]/.test(n))throw error('昵称请使用 1–12 个文字，避免特殊符号');return n.trim();};
async function load(bucket,code){const object=await bucket.get('room/'+code);if(!object)throw error('没有找到这个房间，请检查房间码',404);const room=await object.json();if(Date.now()-room.updated>86400000)throw error('房间已超过 24 小时未活动，请重新开房',410);const migrated=migrate(room);return {room,etag:object.etag,migrated};}
async function save(bucket,room,etag){room.version++;room.updated=Date.now();return bucket.put('room/'+room.code,JSON.stringify(room),{onlyIf:etag?{etagMatches:etag}:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'}});}
export default {async fetch(request,env){const u=new URL(request.url),diagnostic={route:u.pathname,method:request.method};try{
if(u.pathname==='/'){if(request.method!=='GET')return json({error:'不支持此操作'},405);return new Response(html,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-cache','x-content-type-options':'nosniff','referrer-policy':'same-origin'}});}
if(assets[u.pathname]&&['GET','HEAD'].includes(request.method)){const asset=assets[u.pathname],bytes=Uint8Array.from(atob(asset.data),c=>c.charCodeAt(0)),headers={'content-type':asset.mime,'cache-control':'public, max-age=31536000, immutable','x-content-type-options':'nosniff','accept-ranges':'bytes','content-length':String(bytes.length)},range=request.headers.get('range');if(range){const m=/^bytes=(\d*)-(\d*)$/.exec(range);if(!m||(!m[1]&&!m[2]))return new Response(null,{status:416,headers:{...headers,'content-range':'bytes */'+bytes.length,'content-length':'0'}});const start=m[1]?Number(m[1]):Math.max(0,bytes.length-Number(m[2])),end=m[1]?(m[2]?Math.min(Number(m[2]),bytes.length-1):bytes.length-1):bytes.length-1;if(start>end||start>=bytes.length)return new Response(null,{status:416,headers:{...headers,'content-range':'bytes */'+bytes.length,'content-length':'0'}});return new Response(request.method==='HEAD'?null:bytes.slice(start,end+1),{status:206,headers:{...headers,'content-range':`bytes ${start}-${end}/${bytes.length}`,'content-length':String(end-start+1)}});}return new Response(request.method==='HEAD'?null:bytes,{headers});}
if(u.pathname==='/favicon.svg')return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#0b4e43"/><text x="32" y="46" text-anchor="middle" fill="#e8c477" font-size="49">♠</text></svg>',{headers:{'content-type':'image/svg+xml'}});
if(!u.pathname.startsWith('/api/'))return new Response('Not found',{status:404});
if(!env.BUCKET)throw error('房间存储尚未连接，请稍后重试',503);
const token=(request.headers.get('authorization')||'').replace(/^Bearer /,'');if(!validToken(token))throw error('设备身份无效，请刷新页面重试',401);
if(request.method==='POST'&&request.headers.get('origin')&&request.headers.get('origin')!==u.origin)throw error('请求来源无效',403);
let body={};if(request.method==='POST'){if(Number(request.headers.get('content-length')||0)>4096)throw error('请求过大',413);const raw=await request.text();if(raw.length>4096)throw error('请求过大',413);try{body=JSON.parse(raw);}catch{throw error('请求格式错误');}}
if(u.pathname==='/api/create'&&request.method==='POST'){const nickname=name(body.name);for(let i=0;i<5;i++){const a=new Uint32Array(1);crypto.getRandomValues(a);const code=(a[0]%900000+100000).toString();const room=makeRoom(code,token,nickname);if(await save(env.BUCKET,room))return json(view(room,token));}throw error('暂时无法创建房间，请重试',503);}
const match=u.pathname.match(/^\/api\/room\/(\d{6})$/);if(!match)throw error('接口不存在',404);const code=match[1];
if(!['GET','POST'].includes(request.method))return json({error:'不支持此操作'},405);
for(let attempt=0;attempt<5;attempt++){const {room,etag,migrated}=await load(env.BUCKET,code);diagnostic.phase=room.phase;if(typeof body.action==='string')diagnostic.action=body.action;let changed=migrated;
if(request.method==='POST'){if(body.action==='join'){body.data={name:name(body.data?.name)};}else{view(room,token);const concurrent=['setBotDifficulty','tableMessage','bid','setRecorderEnabled','pass','confirmBottom','confirmDiscard','requestSurrender','answerSurrender','cancelSurrender','setDealSpeed','answerSeatSwap','cancelSeatSwap'].includes(body.action)&&body.round===room.round;if(body.version!==room.version&&!concurrent)throw error('牌局已更新，请再操作一次',409);}apply(room,token,body.action,body.data);changed=true;}
else{view(room,token);if(Date.now()-(room.botAt||0)>(room.phase==='dealing'?Math.max(100,Math.min(250,(room.dealIntervalMs||500)/2)):850)){const moved=tickBots(room);changed=moved||changed;if(moved)room.botAt=Date.now();}}
if(!changed||await save(env.BUCKET,room,etag))return json(view(room,token));
if(request.method==='GET'){const latest=await load(env.BUCKET,code);return json(view(latest.room,token));}
}
throw error('牌桌正在同步，请再试一次',409);
}catch(e){const status=e?.status||500;if(status>=500||(status===400&&(diagnostic.action==='play'||(request.method==='GET'&&e?.message!=='当前设备未加入此房间'))))console.warn(JSON.stringify({kind:'game-request-error',...diagnostic,status,message:String(e?.message||'Unknown error').slice(0,180)}));return json({error:e?.status?e.message:'服务暂时不可用，请重试'},status);}}};
