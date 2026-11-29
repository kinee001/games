import {SUITS,category,card,strength,winning,points,dunRank} from './rules.mjs';
import {unknownCards,seededRandom,observationSeed} from './strategy-common.mjs';
// A belief is conditional on public evidence only. Synthetic hands never leave this module's callers.
export function buildBelief(info,{samples=8,seed=observationSeed(info)}={}){
 const g={level:info.level,trump:info.trump},random=seededRandom(seed),seat=info.seat,counts=info.counts||[0,0,0,0],unknown=unknownCards(info),voids=(info.publicVoids||[[],[],[],[]]).map(v=>new Set(v)),physical=Array.from({length:4},()=>new Set()),soft=[];
 for(const event of info.history||[]){if(event.seat===seat)continue;if(dunRank(event.leadCards)){for(const s of SUITS)if(!event.cards.some(id=>card(id).s===s))physical[event.seat].add(s);}else if(event.leadCards?.length){const lead=category(event.leadCards[0],g);if(event.cards.filter(id=>category(id,g)===lead).length<event.leadCards.length)voids[event.seat].add(lead);
  if(event.before?.length&&points([...event.before.flatMap(p=>p.cards),...event.cards])>=10){const winner=winning(event.before,g);if(winner%2!==event.seat%2&&winning([...event.before,{seat:event.seat,cards:event.cards}],g)%2!==event.seat%2)soft.push({seat:event.seat,category:lead,high:Math.max(...event.cards.map(id=>strength(id,g)))});}
 }}
 const played=new Set(info.played||[]),discarded=new Set(info.publicDiscard||[]),knownDealer=new Set((info.publicBottom||[]).filter(id=>!discarded.has(id)&&!played.has(id)&&!info.hand.includes(id))),fixed=Array.from({length:5},()=>[]);
 for(const id of unknown)if(knownDealer.has(id)&&info.dealer!==seat)fixed[info.dealer].push(id);
 const rest=unknown.filter(id=>!knownDealer.has(id)||info.dealer===seat),capacity=counts.map((n,i)=>i===seat?0:n-fixed[i].length);capacity.push(rest.length-capacity.reduce((a,b)=>a+b,0));
 const can=(id,s)=>s===4||(!voids[s].has(category(id,g))&&!physical[s].has(card(id).s));
 const possible=rest.map(id=>({id,seats:[0,1,2,3,4].filter(s=>s!==seat&&capacity[s]>0&&can(id,s))}));
 const worlds=[];let attempts=0;if(capacity.every(n=>Number.isInteger(n)&&n>=0)&&fixed.every((h,s)=>s===4||h.every(id=>can(id,s)))&&possible.every(item=>item.seats.length))for(;worlds.length<samples&&attempts<samples*3;attempts++){
  const assigned=Array.from({length:5},()=>[]),order=[...possible].map(item=>({...item,tie:random()})).sort((a,b)=>a.seats.length-b.seats.length||a.tie-b.tie);
  function place(id,seen){const candidates=[0,1,2,3,4].filter(s=>s!==seat&&capacity[s]>0&&!seen.has(s)&&can(id,s)).map(s=>{let weight=capacity[s];if(info.bidder===s&&card(id).s===info.trump)weight*=1.3;for(const clue of soft.slice(-8))if(clue.seat===s&&category(id,g)===clue.category&&strength(id,g)>clue.high)weight*=.65;return {s,key:Math.pow(Math.max(.000001,random()),1/Math.max(.01,weight))};}).sort((a,b)=>b.key-a.key);
   for(const {s}of candidates){if(assigned[s].length<capacity[s]){assigned[s].push(id);return true;}const nextSeen=new Set([...seen,s]);for(let j=0;j<assigned[s].length;j++){const old=assigned[s][j];if(place(old,nextSeen)){assigned[s][j]=id;return true;}}}return false;}
  if(order.every(item=>place(item.id,new Set()))){const hands=assigned.slice(0,4).map((h,i)=>i===seat?[...info.hand]:[...fixed[i],...h]);worlds.push(hands);}
 }
 const marginal=Object.fromEntries(unknown.map(id=>[id,[0,0,0,0]]));for(const hands of worlds)for(let s=0;s<4;s++)if(s!==seat)for(const id of hands[s])if(marginal[id])marginal[id][s]+=1/worlds.length;
 return {worlds,marginal,consistent:worlds.length>0,unknown,attempts,voidProbability(s,suit){if(voids[s]?.has(suit))return 1;if(!worlds.length)return Math.pow(.72,counts[s]||0);return worlds.filter(h=>!h[s].some(id=>category(id,g)===suit)).length/worlds.length;}};
}
export function teamWinProbability(info,cards,belief){const trick=[...(info.trick||[]),{seat:info.seat,cards}],g={level:info.level,trump:info.trump},current=winning(trick,g),future=Array.from({length:4-trick.length},(_,i)=>(info.seat+1+i)%4);if(!future.length)return current%2===info.seat%2?1:0;
 if(!belief.worlds.length)return current%2===info.seat%2?.7:.2;
 let wins=0;for(const hands of belief.worlds){let plays=[...trick];for(const s of future){const hand=hands[s],lead=plays[0].cards,n=lead.length;let response=null;if(dunRank(lead)){const top=dunRank(plays.find(p=>p.seat===winning(plays,g)).cards);for(let rank=top+1;rank<=14;rank++){const q=SUITS.map(suit=>suit+rank);if(q.every(id=>hand.includes(id))){response=q;break;}}}else{const suit=category(lead[0],g),matching=hand.filter(id=>category(id,g)===suit),choices=[];if(matching.length>=n)choices.push([...matching].sort((a,b)=>strength(b,g)-strength(a,g)).slice(0,n));else if(matching.length===0){const trumps=hand.filter(id=>category(id,g)==='T');if(trumps.length>=n)choices.push([...trumps].sort((a,b)=>strength(b,g)-strength(a,g)).slice(0,n));}response=choices.find(ids=>winning([...plays,{seat:s,cards:ids}],g)===s);}
   // Partners do not deliberately take a secure trick. A possible enemy overtake is conservatively modeled.
   if(response&&winning(plays,g)%2!==s%2)plays.push({seat:s,cards:response});
  }if(winning(plays,g)%2===info.seat%2)wins++;}
 return wins/belief.worlds.length;
}
