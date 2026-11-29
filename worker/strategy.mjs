import {SUITS,card,category,strength,points,dunRank,winning} from './rules.mjs';
import {legalMoves,unknownCards,cardControl,isLegalMove,guaranteedClosingMove} from './strategy-common.mjs';
import {buildBelief,teamWinProbability} from './strategy-belief.mjs';
import {searchCandidates} from './strategy-search.mjs';
import {botConfig} from './strategy-weights.mjs';
export function chooseBotBid(hand,level,{weights,difficulty='expert'}={}){weights=botConfig(difficulty,weights).weights;
 let best=null;for(const suit of SUITS){if(!hand.includes(suit+level))continue;const g={level,trump:suit},cards=hand.filter(id=>card(id).s===suit),trumps=hand.filter(id=>category(id,g)==='T'),high=cards.reduce((n,id)=>n+({14:3,13:1.6,12:.7}[card(id).r]||0),0),score=cards.length*4+high*1.8+trumps.filter(id=>card(id).s==='J').length*3+hand.filter(id=>card(id).r===level).length*1.3;
  const ready=hand.length>=12?(cards.length>=4||(cards.length>=3&&(high>=.7||trumps.length>=5))||(cards.length>=2&&high>=1.5)||trumps.filter(id=>card(id).s==='J').length===2||hand.filter(id=>card(id).r===level).length>=3):((hand.length>=5&&cards.length>=3&&(high>=1.5||trumps.some(id=>card(id).s==='J')||cards.length>=4||hand.filter(id=>card(id).r===level).length>=2))||(hand.length>=4&&cards.length>=3&&high>=3));
  if(ready&&(!best||score*weights.control>best.score))best={suit,score:score*weights.control};
 }return best;
}
export function chooseBotDiscard(hand,g,rules,{weights,difficulty='expert',diagnostics}={}){weights=botConfig(difficulty,weights).weights;
 const cats=hand.map(id=>category(id,g)),values=hand.map(id=>cardControl(id,g)),scores=hand.map(id=>points([id])),groups=Array(5).fill(0),catIndex=s=>s==='T'?4:SUITS.indexOf(s),removed=Array(5).fill(0),base=values.reduce((n,v)=>n+v,0);for(const s of cats)groups[catIndex(s)]++;
 const quads=[];for(let rank=2;rank<=14;rank++){const indices=SUITS.map(s=>hand.indexOf(s+rank));if(indices.every(i=>i>=0))quads.push(indices.reduce((mask,i)=>mask|(1<<i),0));}
 let best=-Infinity,chosen=[],visited=0;const pick=[];function walk(start,loss,discardPoints,mask=0){if(discardPoints>30)return;if(pick.length===6){visited++;let value=(base-loss)*weights.control+discardPoints*weights.discardPoints;for(let s=0;s<4;s++){const remain=groups[s]-removed[s];if(!remain)value+=7*weights.void;else if(remain===1)value-=2.5*weights.void;}value+=(groups[4]-removed[4])*.8;for(const quad of quads)if(!(quad&mask))value+=3;if(value>best){best=value;chosen=pick.map(i=>hand[i]);}return;}
  for(let i=start;i<=hand.length-(6-pick.length);i++){pick.push(i);removed[catIndex(cats[i])]++;walk(i+1,loss+values[i],discardPoints+scores[i],mask|(1<<i));removed[catIndex(cats[i])]--;pick.pop();}}
 walk(0,0,0);if(diagnostics)Object.assign(diagnostics,{legalDiscardCombinations:visited});return chosen;
}
function rankMoves(info,moves,belief,weights){
 const g={level:info.level,trump:info.trump},hand=info.hand,trick=info.trick||[],pot=points(trick.flatMap(p=>p.cards)),current=trick.length?winning(trick,g):null,partnerAhead=current!==null&&current%2===info.seat%2,late=hand.length<=5,score=info.captured||0,pointPressure=score>=40?.18:(score>=25?1.6:score>=15?1.2:1),unknown=belief.unknown;
 const crude=cards=>{const ours=!trick.length||winning([...trick,{seat:info.seat,cards}],g)%2===info.seat%2,spent=cards.reduce((n,id)=>n+cardControl(id,g),0);return (cards.length===hand.length?1000:0)+(ours?18+points(cards)*1.7:-points(cards)*3)-spent*.5+(cards.length>1?4:0);};
 const shortlist=moves.map(cards=>({cards,pre:crude(cards)})).sort((a,b)=>b.pre-a.pre).slice(0,18);
 return shortlist.map(({cards})=>{
  const probability=teamWinProbability(info,cards,belief),spent=cards.reduce((n,id)=>n+cardControl(id,g),0),added=points(cards),last=hand.length===cards.length,after=trick.length?winning([...trick,{seat:info.seat,cards}],g):info.seat,ownWin=after===info.seat,lastSeat=trick.length===3;
  let value=(probability*(pot+added)*2-(1-probability)*(pot+added)*1.5)*weights.points*pointPressure+probability*7;
  value-=spent*weights.control*(last?0:late?.72:.45)*weights.bottom;
  if(partnerAhead&&ownWin)value-=weights.partner*(lastSeat?18:3.5);
  if(!trick.length){const suit=category(cards[0],g),length=hand.filter(id=>category(id,g)===suit).length,safe=cards.every(id=>!unknown.some(other=>category(other,g)===category(id,g)&&strength(other,g)>strength(id,g)));if(safe)value+=18*probability;
   if(suit!=='T'&&length===cards.length)value+=5*weights.void;if(cards.length>1)value+=cards.length*3*probability;
   if(suit==='T'&&hand.filter(id=>category(id,g)==='T').length>=6&&strength(cards[0],g)<99)value+=5*weights.draw;
   if(dunRank(cards))value+=5+dunRank(cards)*.25;
  }
  if(trick.length&&ownWin&&category(cards[0],g)==='T'&&category(trick[0].cards[0],g)!=='T'&&pot+added<5&&!last)value-=spent*.8*weights.risk;
  if(g.level===11&&g.trump!=='N'&&cards.includes(g.trump+'11')&&!last)value-=9*weights.hook;
  if(last)value+=(probability*2-1)*60*weights.bottom;
  return {cards,score:value,probability};
 }).sort((a,b)=>b.score-a.score);
}
export function chooseBotPlay(input,rules={},options={}){
 const started=performance.now(),info={trick:[],played:[],publicDiscard:[],counts:[0,0,0,0],publicVoids:[[],[],[],[]],...input},config=botConfig(options.difficulty||input.difficulty||'expert',options.weights),stats=options.diagnostics||{};
 const unknown=unknownCards(info),allMoves=legalMoves(info.hand,info.trick,info,{safeUnknown:unknown});
 const closing=guaranteedClosingMove(info,allMoves,unknown);if(closing){Object.assign(stats,{provedBottom:true,elapsedMs:performance.now()-started});return closing;}
 const moves=allMoves.filter(ids=>info.trick.length||ids.length<2||dunRank(ids)||category(ids[0],info)==='T'||![0,1,2,3].some(s=>s%2!==info.seat%2&&(info.counts[s]||0)>0&&info.publicVoids[s]?.includes(category(ids[0],info))&&!info.publicVoids[s]?.includes('T')&&unknown.filter(id=>category(id,info)==='T').length>=ids.length));if(!moves.length)return [];
 if(moves.length===1)return moves[0];const belief=buildBelief(info,{samples:info.hand.length<=4?(config.lateSamples||config.samples):config.samples}),ranked=rankMoves(info,moves,belief,config.weights);let choice=ranked[0].cards;
 // The last follower also plans future tricks when the public counts form a coherent endgame.
 if(info.trick.length!==3||info.hand.length<=4)try{choice=searchCandidates(info,ranked,belief,config,{started,stats});}catch{stats.fallback=true;}
 if(!isLegalMove(info.hand,choice,info.trick,info)){choice=moves[0];stats.fallback=true;}
 Object.assign(stats,{elapsedMs:performance.now()-started,candidates:moves.length,beliefSamples:belief.worlds.length,consistent:belief.consistent});return choice;
}
