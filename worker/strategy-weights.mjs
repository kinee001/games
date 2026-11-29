import selected from '../ai/champions/current.json' with {type:'json'};
export const DEFAULT_WEIGHTS=Object.freeze({control:1,points:1,void:1.1,bottom:1.7,partner:1.2,draw:0.65,discardPoints:0.8,risk:1.1,hook:1.5});
export const BOT_WEIGHTS=Object.freeze({...DEFAULT_WEIGHTS,...selected.weights});
export const BOT_DIFFICULTIES=Object.freeze({normal:{label:'普通',samples:4,candidates:3,rollouts:0,nodes:0,ms:3},expert:{label:'高手',samples:8,lateSamples:16,candidates:5,rollouts:2,lateRollouts:4,nodes:600,earlyNodes:100,ms:5},master:{label:'大师',samples:12,lateSamples:24,candidates:6,rollouts:3,lateRollouts:6,nodes:1500,earlyNodes:300,ms:7}});
export function botConfig(difficulty='expert',weights){return {...(BOT_DIFFICULTIES[difficulty]||BOT_DIFFICULTIES.expert),difficulty:BOT_DIFFICULTIES[difficulty]?difficulty:'expert',weights:{...BOT_WEIGHTS,...selected.weightsByDifficulty?.[difficulty],...weights}};}
