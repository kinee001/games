import {tacticalFailures} from './bot-contracts.mjs';
import {evaluate,saveReport,sourceIdentity} from './evaluate-bots.mjs';
import {parseArgs} from './simulate.mjs';
import {seededRandom} from '../worker/strategy-common.mjs';
import {BOT_WEIGHTS,DEFAULT_WEIGHTS} from '../worker/strategy-weights.mjs';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
export async function train({generations=4,population=6,seeds=4,seed=20261128,minutes=3,out='reports/ai-v2/training',difficulty='expert',startSeed=4100000,validationStart=5100000}={}){
 generations=Math.max(1,Math.min(12,generations));population=Math.max(2,Math.min(10,population));seeds=Math.max(1,Math.min(32,seeds));minutes=Math.max(.02,Math.min(20,minutes));
 if(!['normal','expert','master'].includes(difficulty))throw new Error('Invalid training difficulty');
 const opponents=['v20','legacy',{name:'adaptive',style:'aggressive',difficulty:'normal'}],identity=await sourceIdentity(),random=seededRandom(seed),started=performance.now(),deadline=started+minutes*60000,keys=Object.keys(BOT_WEIGHTS),history=[];
 let champion={...BOT_WEIGHTS},best=-Infinity,evaluated=0,screened=0,rejectedCount=0;await mkdir(out,{recursive:true});
 for(let generation=0;generation<generations;generation++){
  const proposals=[champion];if(generation===0)proposals.push({...DEFAULT_WEIGHTS});
  while(proposals.length<population){const weights={...champion};for(const key of keys)if(random()<.6)weights[key]=Math.max(.25,Math.min(3,weights[key]*Math.exp((random()-.5)*.65)));proposals.push(weights);}
  const candidates=[],rejected=[];
  for(const weights of proposals){
   if(performance.now()>deadline)break;
   const failures=tacticalFailures(weights);screened++;if(failures.length){rejected.push({weights,tacticalFailures:failures});rejectedCount++;continue;}
   const runs=[];
   for(const opponent of opponents){const run=evaluate({seeds,startSeed:startSeed+generation*50,difficulty,weights,opponent,stopAt:deadline});if(run.summary)runs.push(run.summary);if(performance.now()>deadline)break;}
   if(runs.length!==3||runs.some(r=>r.games!==seeds*4))break;
   const invalid=runs.some(r=>r.illegal||r.failedThrows),fitness=invalid?-Infinity:runs[0].winRate*.65+runs[1].winRate*.2+runs[2].winRate*.15+runs[0].meanLevelGain*.02;
   candidates.push({weights,fitness,runs});evaluated++;
  }
  if(!candidates.length)break;candidates.sort((a,b)=>b.fitness-a.fitness);champion={...candidates[0].weights};best=candidates[0].fitness;
  const validation=evaluate({seeds:Math.max(4,seeds),startSeed:validationStart+generation*50,difficulty,weights:champion,opponent:'v20',stopAt:deadline});
  const row={...identity,generation,opponents,difficulty,games:candidates.reduce((n,c)=>n+c.runs.reduce((s,r)=>s+r.games,0),0),fitness:best,weights:champion,validation:validation.summary,candidates,rejected};history.push(row);await saveReport(out+'/generation-'+generation+'.json',row);
  console.log(JSON.stringify({generation,proposed:proposals.length,evaluated:candidates.length,tacticallyRejected:rejected.length,fitness:best,v20Validation:validation.summary?.winRate}));
  if(performance.now()>deadline)break;
 }
 const result={version:2,...identity,source:'synthetic-evolution-against-frozen-v20',seed,difficulty,opponents,trainingSeedRange:[startSeed,startSeed+(generations-1)*50+seeds-1],validationSeedRange:[validationStart,validationStart+(generations-1)*50+Math.max(4,seeds)-1],heldoutSeedsUsed:false,weights:champion,generationsCompleted:history.length,candidatesEvaluated:evaluated,candidatesScreened:screened,tacticallyRejected:rejectedCount,elapsedMs:performance.now()-started,budgetMinutes:minutes,stoppedByBudget:performance.now()>deadline,fitness:Number.isFinite(best)?best:null,games:history.reduce((n,r)=>n+r.games+(r.validation?.games||0),0)};
 await saveReport(out+'/candidate.json',result);return result;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const a=parseArgs(process.argv.slice(2));console.log(JSON.stringify(await train({generations:Number(a.generations)||4,population:Number(a.population)||6,seeds:Number(a.seeds)||4,seed:Number(a.seed)||20261128,minutes:Number(a.minutes)||3,out:a.out||'reports/ai-v2/training',difficulty:a.difficulty||'expert',startSeed:Number(a.start)||4100000,validationStart:Number(a.validation)||5100000}),null,2));}
