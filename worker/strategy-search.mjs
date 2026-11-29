import {legalMoves,advanceSimulation,quickMove,stateUtility,terminalUtility,cardControl} from './strategy-common.mjs';
import {winning,points,category,strength,dunRank,card} from './rules.mjs';

// Search sees only sampled worlds, never the real opponents' hands.
function coherentWorlds(info,belief){
 const n=info.hand.length,k=info.trick?.[0]?.cards.length||0;
 if(belief.unknown.length!==info.counts.reduce((s,v)=>s+v,0)-n)return false;
 return info.counts.every((count,s)=>count===n-((info.trick||[]).some(p=>p.seat===s)?k:0));
}
function forcedTailValue(state,team){
 const valid=state.trick.length<4&&state.hands.every((h,s)=>h.length===(state.trick.some(p=>p.seat===s)?0:1));
 if(!valid)return null;
 const trick=[...state.trick];for(let offset=0;trick.length<4;offset++){const seat=(state.turn+offset)%4;trick.push({seat,cards:[state.hands[seat][0]]});}
 const winner=winning(trick,state),captured=state.captured+(winner%2!==state.dealer%2?points(trick.flatMap(p=>p.cards)):0);
 return terminalUtility({...state,captured,lastWinner:winner,lastCards:trick.find(p=>p.seat===winner).cards},team);
}
function orderedMoves(state){
 const hand=state.hands[state.turn],others=state.hands.flatMap((h,s)=>s===state.turn?[]:h),moves=legalMoves(hand,state.trick,state,{safeUnknown:others}),trick=state.trick;
 if(moves.length<=2)return moves;
 const ranksWithQuad=new Set();for(let r=2;r<=14;r++)if(['S','H','C','D'].every(s=>hand.includes(s+r)))ranksWithQuad.add(r);
 const singleGroups=new Map(),keep=[];
 for(const ids of moves){
  if(ids.length!==1||ranksWithQuad.has(Number(ids[0].slice(1)))){keep.push(ids);continue;}
  const id=ids[0],suit=card(id).s,between=others.filter(x=>category(x,state)===category(id,state)&&strength(x,state)<strength(id,state)).length;
  const key=[suit,category(id,state),points(ids),between,id===state.trump+'11'&&state.level===11].join(':');
  if(!singleGroups.has(key)||strength(id,state)<strength(singleGroups.get(key)[0],state))singleGroups.set(key,ids);
 }
 keep.push(...singleGroups.values());
 const score=ids=>{const cost=ids.reduce((n,id)=>n+cardControl(id,state),0),pts=points(ids);if(!trick.length){const safe=ids.every(id=>state.hands.every((h,s)=>s===state.turn||h.every(x=>category(x,state)!==category(id,state)||strength(x,state)<=strength(id,state))));return (safe?18+pts*1.3:0)+ids.length*2-cost*.2;}
  const old=winning(trick,state),after=winning([...trick,{seat:state.turn,cards:ids}],state),ours=after%2===state.turn%2;return (ours?12+points(trick.flatMap(p=>p.cards))*2+pts:-pts*2)-cost*.4-(old%2===state.turn%2&&after===state.turn?3:0);
 };
 return keep.map(cards=>({cards,score:score(cards)})).sort((a,b)=>b.score-a.score).slice(0,10).map(x=>x.cards);
}
function sampleWorlds(worlds,limit){
 const groups=new Map();for(const hands of worlds){const sorted=hands.map(h=>[...h].sort()),key=JSON.stringify(sorted);if(!groups.has(key))groups.set(key,{hands:sorted,weight:0});groups.get(key).weight++;}
 const values=[...groups.values()];if(values.length<=limit)return values;
 const selected=new Map();let at=0,cumulative=values[0].weight;
 for(let i=0;i<limit;i++){const position=(i+.5)*worlds.length/limit;while(position>=cumulative&&at<values.length-1)cumulative+=values[++at].weight;const group=values[at];if(!selected.has(at))selected.set(at,{hands:group.hands,weight:0});selected.get(at).weight++;}
 return [...selected.values()];
}
export function searchCandidates(info,ranked,belief,config,{started=performance.now(),stats={}}={}){
 Object.assign(stats,{nodes:0,worlds:0,completeRounds:0,cutoff:false,solvedRoots:0});
 const late=info.hand.length<=4,rootLimit=late?Math.max(6,config.candidates):config.candidates,roots=ranked.slice(0,rootLimit);
 if(!config.rollouts||!belief.worlds.length||roots.length<2)return ranked[0].cards;
 if(!coherentWorlds(info,belief)){stats.incompleteObservation=true;return ranked[0].cards;}
 const selected=sampleWorlds(belief.worlds,late?(info.hand.length<=2?belief.worlds.length:config.lateRollouts||config.rollouts):config.rollouts),worldCount=selected.length,budget=late?config.nodes:(config.earlyNodes||config.nodes),deadline=started+config.ms,quota=Math.max(1,Math.floor(budget/(roots.length*worldCount))),totals=roots.map(()=>0);let totalWeight=0;stats.uniqueWorlds=selected.length;
 for(let w=0;w<worldCount;w++){
  const round=[];
  for(let c=0;c<roots.length;c++){
   if(performance.now()>deadline){stats.cutoff=true;break;}
   const state={hands:selected[w].hands.map(h=>[...h]),level:info.level,trump:info.trump,levels:info.levels,dealer:info.dealer??0,captured:info.captured||0,trick:(info.trick||[]).map(p=>({seat:p.seat,cards:[...p.cards]})),turn:info.seat,played:[...(info.played||[])],publicDiscard:[...(info.publicDiscard||[])],completed:0},next=advanceSimulation(state,info.seat,roots[c].cards),team=info.seat%2;
   let used=0,cuts=0;const cache=new Map();
   function solve(input,depth,alpha=-Infinity,beta=Infinity){
    const node=input;
    if(node.hands.every(h=>!h.length))return stateUtility(node,team,config.weights);
    const tail=forcedTailValue(node,team);if(tail!==null)return tail;
    if(depth<=0)return stateUtility(node,team,config.weights);
    if(used>=quota||performance.now()>deadline){cuts++;return stateUtility(node,team,config.weights);}
    used++;stats.nodes++;
    const key=JSON.stringify([node.hands,node.trick,node.turn,node.captured,depth]),entry=cache.get(key),a0=alpha,b0=beta;
    if(entry){if(entry.flag==='exact')return entry.value;if(entry.flag==='lower')alpha=Math.max(alpha,entry.value);else beta=Math.min(beta,entry.value);if(alpha>=beta)return entry.value;}
    const maximizing=node.turn%2===team,moves=orderedMoves(node),before=cuts;let best=maximizing?-Infinity:Infinity;
    for(let moveIndex=0;moveIndex<moves.length;moveIndex++){const cards=moves[moveIndex],value=solve(advanceSimulation(node,node.turn,cards),depth-1,alpha,beta);best=maximizing?Math.max(best,value):Math.min(best,value);if(maximizing)alpha=Math.max(alpha,best);else beta=Math.min(beta,best);if(beta<=alpha)break;if(used>=quota&&moveIndex<moves.length-1){cuts++;break;}}
    if(!Number.isFinite(best))best=stateUtility(node,team,config.weights);
    if(cuts===before)cache.set(key,{value:best,flag:best<=a0?'upper':best>=b0?'lower':'exact'});
    return best;
   }
   let value;
   if(late){value=solve(next,Math.min(16,next.hands.reduce((n,h)=>n+h.length,0)));if(!cuts)stats.solvedRoots++;}
   else{let node=next;while(node.hands.some(h=>h.length)&&node.completed<2&&used<quota){if(performance.now()>deadline)break;used++;stats.nodes++;node=advanceSimulation(node,node.turn,quickMove(node,node.turn));}value=stateUtility(node,team,config.weights);}
   stats.nodeCutoffs=(stats.nodeCutoffs||0)+cuts;round.push(value);
  }
  if(round.length!==roots.length){stats.cutoff=true;break;}
  for(let i=0;i<round.length;i++)totals[i]+=round[i]*selected[w].weight;totalWeight+=selected[w].weight;stats.completeRounds++;stats.worlds++;
 }
 if(!stats.completeRounds){stats.budgetFallback=true;return roots[0].cards;}
 let best=0,value=-Infinity;for(let i=0;i<roots.length;i++){const candidate=totals[i]/totalWeight*60+roots[i].score*(late?(info.hand.length<=2?.000001:.04):.16);if(candidate>value){value=candidate;best=i;}}
 return roots[best].cards;
}
