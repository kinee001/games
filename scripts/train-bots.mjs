import {tacticalFailures} from './bot-contracts.mjs';
import {evaluate,saveReport,sourceIdentity} from './evaluate-bots.mjs';import {parseArgs} from './simulate.mjs';import {seededRandom} from '../worker/strategy-common.mjs';import {BOT_WEIGHTS} from '../worker/strategy-weights.mjs';import {mkdir,writeFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function train({generations=4,population=6,seeds=4,seed=20261128,minutes=3,out='reports/ai/training'}={}){
 generations=Math.max(1,Math.min(12,generations));population=Math.max(2,Math.min(10,population));seeds=Math.max(1,Math.min(32,seeds));minutes=Math.max(.02,Math.min(20,minutes));
 const identity=await sourceIdentity(),random=seededRandom(seed),started=performance.now(),deadline=started+minutes*60000,keys=Object.keys(BOT_WEIGHTS),history=[];let champion={...BOT_WEIGHTS},best=-Infinity,evaluated=0,screened=0,rejectedCount=0;
 await mkdir(out,{recursive:true});
 for(let generation=0;generation<generations;generation++){
  const proposals=[champion];for(let c=1;c<population;c++){const weights={...champion};for(const key of keys)if(random()<.6)weights[key]=Math.max(.25,Math.min(3,weights[key]*Math.exp((random()-.5)*.65)));proposals.push(weights);}
  const candidates=[],rejected=[];for(let c=0;c<proposals.length;c++){
   if(performance.now()>deadline)break;const weights=proposals[c],runs=[],failures=tacticalFailures(weights);screened++;if(failures.length){rejected.push({weights,tacticalFailures:failures});rejectedCount++;continue;}
   for(const opponent of ['legacy',{name:'adaptive',style:'aggressive',difficulty:'normal'},{name:'adaptive',style:'conservative',difficulty:'normal'}]){
    const run=evaluate({seeds,startSeed:100+generation*50,difficulty:'normal',weights,opponent,stopAt:deadline});if(run.summary)runs.push(run.summary);if(performance.now()>deadline)break;
   }
   if(runs.length!==3||runs.some(r=>r.games!==seeds*4))break;const illegal=runs.reduce((n,r)=>n+r.illegal,0),fitness=illegal?-Infinity:runs.reduce((n,r)=>n+r.winRate+r.meanLevelGain*.03,0)/runs.length;candidates.push({weights,fitness,runs});evaluated++;
  }
  if(!candidates.length)break;candidates.sort((a,b)=>b.fitness-a.fitness);champion={...candidates[0].weights};best=candidates[0].fitness;
  const validation=evaluate({seeds:Math.max(4,seeds),startSeed:20000+generation*50,difficulty:'normal',weights:champion,opponent:'legacy',stopAt:deadline});
  const row={...identity,generation,games:candidates.reduce((n,c)=>n+c.runs.reduce((s,r)=>s+r.games,0),0),fitness:best,weights:champion,validation:validation.summary,candidates,rejected};history.push(row);await saveReport(out+'/generation-'+generation+'.json',row);console.log(JSON.stringify({generation,evaluated:proposals.length,completed:candidates.length,fitness:best,validation:validation.summary?.winRate}));
  if(performance.now()>deadline)break;
 }
 const result={version:1,...identity,source:'synthetic-self-play-evolution',seed,trainingSeedRange:[100,100+(generations-1)*50+seeds-1],validationSeedRange:[20000,20000+(generations-1)*50+Math.max(4,seeds)-1],heldoutSeedsUsed:false,weights:champion,generationsCompleted:history.length,candidatesEvaluated:evaluated,candidatesScreened:screened,tacticallyRejected:rejectedCount,elapsedMs:performance.now()-started,budgetMinutes:minutes,stoppedByBudget:performance.now()>deadline,fitness:Number.isFinite(best)?best:null,games:history.reduce((n,r)=>n+r.games+(r.validation?.games||0),0)};
 await saveReport(out+'/candidate.json',result);return result;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const a=parseArgs(process.argv.slice(2));const result=await train({generations:Number(a.generations)||4,population:Number(a.population)||6,seeds:Number(a.seeds)||4,seed:Number(a.seed)||20261128,minutes:Number(a.minutes)||3,out:a.out||'reports/ai/training'});console.log(JSON.stringify(result,null,2));}
