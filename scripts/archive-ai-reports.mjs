import {readdir,readFile,writeFile,mkdir} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
// Keep reviewable per-game results beside losslessly compressed individual decision timings.
await mkdir('reports/ai/raw',{recursive:true});
for(const name of await readdir('reports/ai')){
 if(!name.startsWith('heldout-')||!name.endsWith('.json'))continue;
 const path='reports/ai/'+name,report=JSON.parse(await readFile(path));
 if(!report.results?.some(r=>r.decisions))continue;
 await writeFile('reports/ai/raw/'+name+'.gz',gzipSync(JSON.stringify(report)));
 report.rawArchive='raw/'+name+'.gz';
 report.results=report.results.map(({decisions,...game})=>({...game,decisionCount:decisions.length}));
 await writeFile(path,JSON.stringify(report,null,2)+'\n');
}
