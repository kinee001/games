import {chooseBotPlay,chooseBotBid} from '../worker/strategy.mjs';
// Tactical acceptance cases are fixed before candidate selection, separate from win-rate seeds.
export function tacticalFailures(weights){
 const failures=[],play=patch=>chooseBotPlay({hand:[],seat:3,dealer:0,captured:0,level:2,trump:'C',trick:[],played:[],publicDiscard:[],counts:[3,3,3,3],...patch},{},{difficulty:'normal',weights});
 const cases=[
  ['feed a secure partner',['S13'],{hand:['S13','S3','H4'],trick:[{seat:0,cards:['S4']},{seat:1,cards:['S14']},{seat:2,cards:['S7']}]}],
  ['do not overtake a secure partner',['S5'],{hand:['S14','S5','H3'],trick:[{seat:0,cards:['S4']},{seat:1,cards:['S13']},{seat:2,cards:['S7']}]}],
  ['take valuable points cheaply',['S14'],{hand:['S14','S3','BJ'],trick:[{seat:0,cards:['S13']},{seat:1,cards:['S4']},{seat:2,cards:['S5']}]}],
  ['save a joker on a blank trick',['H3'],{hand:['BJ','H3','D5'],trick:[{seat:0,cards:['S14']},{seat:1,cards:['S3']},{seat:2,cards:['S7']}]}],
  ['save main J when a joker can follow',['BJ'],{hand:['C11','BJ','H3'],level:11,trick:[{seat:0,cards:['C14']},{seat:1,cards:['C3']},{seat:2,cards:['C13']}]}]
 ];
 for(const [name,expected,patch]of cases)if(JSON.stringify(play(patch))!==JSON.stringify(expected))failures.push(name);
 const hand=['S2','S14','S13','S3','H2','H14','H13','H12','H3','D3','C3','D4'];
 if(chooseBotBid(hand,2,{weights})?.suit!=='H')failures.push('compare weighted bid suits consistently');
 return failures;
}
