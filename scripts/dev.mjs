import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['scripts/build.mjs'],{stdio:'inherit'});
const {default:worker}=await import('../worker/index.mjs');
const data=new Map();const BUCKET={async get(key){const row=data.get(key);return row?{etag:row.etag,json:async()=>JSON.parse(row.value)}:null;},async put(key,value,opts){const current=data.get(key);if(opts?.onlyIf?.etagMatches&&current?.etag!==opts.onlyIf.etagMatches)return null;if(opts?.onlyIf?.etagDoesNotMatch==='*'&&current)return null;const row={etag:crypto.randomUUID(),value};data.set(key,row);return row;}};
const args=process.argv.slice(2),get=(key,def)=>args.includes(key)?args[args.indexOf(key)+1]:def;
const port=Number(get('--port','5173')),host=get('--host','0.0.0.0');
createServer(async(req,res)=>{try{const parts=[];for await(const p of req)parts.push(p);const headers=new Headers();for(const[k,v]of Object.entries(req.headers))if(v)headers.set(k,Array.isArray(v)?v.join(','):v);const request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(parts)}:{})});const response=await worker.fetch(request,{BUCKET});res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));}catch(e){res.writeHead(500);res.end('Preview error');console.error(e);}}).listen(port,host,()=>console.log(`Preview on http://${host}:${port} (local in-memory rooms)`));
