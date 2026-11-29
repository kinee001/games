import {readFile,writeFile,rename,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {sourceIdentity} from './evaluate-bots.mjs';
import {BOT_WEIGHTS,botConfig} from '../worker/strategy-weights.mjs';
import {tacticalFailures} from './bot-contracts.mjs';
import {parseArgs} from './simulate.mjs';
const weightsHash=w=>createHash('sha256').update(JSON.stringify(w)).digest('hex');
export function validatePromotion(candidate,report,baseline,identity,currentWeights=botConfig(report.difficulty).weights){
 const keys=Object.keys(currentWeights).sort();
 if(!candidate.weights||JSON.stringify(Object.keys(candidate.weights).sort())!==JSON.stringify(keys)||Object.values(candidate.weights).some(v=>!Number.isFinite(v)||v<.25||v>3))throw new Error('Candidate must supply all finite bounded weights');
 if(report.weightsHash!==weightsHash(report.testedWeights)||Object.entries(candidate.weights).some(([k,v])=>v!==report.testedWeights?.[k]))throw new Error('Report does not identify these exact candidate weights');
 if(baseline.weightsHash!==weightsHash(currentWeights)||baseline.weightsHash!==weightsHash(baseline.testedWeights))throw new Error('Baseline is not the current champion');
 if(report.sourceHash!==identity.sourceHash||baseline.sourceHash!==identity.sourceHash)throw new Error('Policy code changed since evaluation; evaluate both again');
 for(const key of ['startSeed','difficulty','opponent','protocol','fixedTrump'])if(JSON.stringify(report[key])!==JSON.stringify(baseline[key]))throw new Error('Evaluation protocols differ: '+key);
 const r=report.summary,b=baseline.summary;
 if(!r||!b||r.games<128||r.games!==b.games||r.illegal||r.failedThrows||!['legacy','v20'].includes(report.opponent)||r.winRate<.55||r.winRate<b.winRate||r.decisionMs.p95>8)throw new Error('Candidate fails promotion gate (128+ matched games, >=55%, no regression/illegal throws, p95 <=8ms)');
 if(tacticalFailures(candidate.weights).length)throw new Error('Candidate regresses fixed tactical acceptance cases');
 return report.testedWeights;
}
// Explicit local operation: training never overwrites a shipped policy or deploys a site.
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const a=parseArgs(process.argv.slice(2));
 if(!a.candidate||!a.report||!a.baseline)throw new Error('Required: --candidate FILE --report FILE --baseline FILE');
 const candidate=JSON.parse(await readFile(a.candidate)),report=JSON.parse(await readFile(a.report)),baseline=JSON.parse(await readFile(a.baseline));
 const weights=validatePromotion(candidate,report,baseline,await sourceIdentity());
 const previous=JSON.parse(await readFile('ai/champions/current.json')),difficulty=report.difficulty||'expert',next={...previous,version:2,source:'explicit-tested-promotion',evaluation:{report:a.report,baseline:a.baseline,summary:report.summary,difficulty}};
 if(difficulty==='expert'){next.weights=weights;next.weightsHash=weightsHash(weights);}else{next.weightsByDifficulty={...previous.weightsByDifficulty,[difficulty]:weights};next.weightsHashesByDifficulty={...previous.weightsHashesByDifficulty,[difficulty]:weightsHash(weights)};}
 await mkdir('ai/champions',{recursive:true});await writeFile('ai/champions/previous.json',await readFile('ai/champions/current.json'));
 await writeFile('ai/champions/current.json.tmp',JSON.stringify(next,null,2)+'\n');
 await rename('ai/champions/current.json.tmp','ai/champions/current.json');
 console.log('Promoted locally; run npm test, review, commit and deploy separately.');
}
