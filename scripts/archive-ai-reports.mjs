import {readdir,readFile,writeFile,mkdir} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {join} from 'node:path';
// Reviewable per-game results plus losslessly compressed individual decision timings.
const args=process.argv.slice(2),root=args.includes('--root')?args[args.indexOf('--root')+1]:'reports/ai';
async function archive(directory){
 for(const entry of await readdir(directory,{withFileTypes:true})){
  const path=join(directory,entry.name);if(entry.isDirectory()){if(entry.name!=='raw')await archive(path);continue;}
  if(!entry.name.endsWith('.json'))continue;
  const report=JSON.parse(await readFile(path));if(!report.results?.some(r=>Array.isArray(r.decisions)))continue;
  await mkdir(join(directory,'raw'),{recursive:true});await writeFile(join(directory,'raw',entry.name+'.gz'),gzipSync(JSON.stringify(report)));
  report.rawArchive='raw/'+entry.name+'.gz';report.results=report.results.map(({decisions,...game})=>({...game,decisionCount:decisions?.length||0}));
  await writeFile(path,JSON.stringify(report,null,2)+'\n');
 }
}
await archive(root);
