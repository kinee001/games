import {tacticalFailures} from './bot-contracts.mjs';
import {readFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {evaluate,saveReport,sourceIdentity} from './evaluate-bots.mjs';
import {BOT_WEIGHTS,DEFAULT_WEIGHTS} from '../worker/strategy-weights.mjs';
import {parseArgs} from './simulate.mjs';
const args=parseArgs(process.argv.slice(2)),dir=args.training||'reports/ai-v2/training',seeds=Math.max(4,Math.min(64,Number(args.seeds)||24)),startSeed=Number(args.start)||5200000,difficulty=args.difficulty||'expert',deadline=performance.now()+Math.min(15,Number(args.minutes)||5)*60000;
const candidates=[{name:'current-weights',weights:{...BOT_WEIGHTS}},{name:'untrained-tactical',weights:{...DEFAULT_WEIGHTS}}];
for(let i=0;i<12;i++){try{const row=JSON.parse(await readFile(dir+'/generation-'+i+'.json'));candidates.push({name:'generation-'+i,weights:row.weights});}catch{break;}}
const identity=await sourceIdentity(),evaluated=[],opponents=['v20','legacy',{name:'adaptive',style:'aggressive',difficulty:'normal'}];await mkdir('ai/champions',{recursive:true});
for(const candidate of candidates){
 if(performance.now()>deadline)break;
 const failures=tacticalFailures(candidate.weights),summary=[];
 for(const opponent of opponents){const run=evaluate({seeds,startSeed,difficulty,weights:candidate.weights,opponent,rotateSeats:true,stopAt:deadline});if(run.summary)summary.push(run.summary);if(performance.now()>deadline)break;}
 if(summary.length!==3||summary.some(s=>s.games!==seeds*8))break;
 const fitness=summary[0].winRate*.65+summary[1].winRate*.2+summary[2].winRate*.15+summary[0].meanLevelGain*.02,row={version:2,...identity,...candidate,tacticalFailures:failures,difficulty,opponents,fitness,summary,validationSeedRange:[startSeed,startSeed+seeds-1],heldoutSeedsUsed:false,weightsHash:createHash('sha256').update(JSON.stringify(candidate.weights)).digest('hex')};evaluated.push(row);
 await saveReport('ai/champions/v2-'+identity.sourceHash.slice(0,8)+'-'+row.weightsHash.slice(0,12)+'.json',row);console.log(JSON.stringify({candidate:candidate.name,v20:summary[0].winRate,legacy:summary[1].winRate,fitness,tacticalFailures:failures}));
}
const base=evaluated[0];if(!base)throw new Error('No complete candidate comparison within budget');
const eligible=evaluated.filter(c=>!c.tacticalFailures.length&&c.summary.every(s=>!s.illegal&&!s.failedThrows)&&c.summary[0].winRate>=base.summary[0].winRate-.01&&c.summary[1].winRate>=base.summary[1].winRate-.025&&c.summary[0].decisionMs.p95<=5.5).sort((a,b)=>b.fitness-a.fitness);
if(!eligible.length)throw new Error('No candidate passed tactical, regression and CPU gates');
await saveReport(args.out||'reports/ai-v2/selected-candidate.json',{source:'synthetic-evolution-v20-validation',...eligible[0],candidates:evaluated.map(c=>({name:c.name,fitness:c.fitness,tacticalFailures:c.tacticalFailures,v20:c.summary[0].winRate,legacy:c.summary[1].winRate}))});console.log(JSON.stringify({selected:eligible[0].name,weights:eligible[0].weights},null,2));
