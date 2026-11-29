import {SUITS,card,category,strength,points,dunRank,followsDun,winning,deck,advanceLevel} from './rules.mjs';
export function seededRandom(seed){let x=(Number(seed)||1)>>>0;return ()=>{x+=0x6D2B79F5;let t=x;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
export function observationSeed(info){let x=2166136261;for(const char of JSON.stringify([info.hand,info.played,info.trick,info.level,info.trump,info.seat,info.captured])){x^=char.charCodeAt(0);x=Math.imul(x,16777619);}return x>>>0;}
export function combinations(items,count,limit=2000){const out=[];function visit(start,picked){if(out.length>=limit)return;if(picked.length===count){out.push([...picked]);return;}for(let i=start;i<=items.length-(count-picked.length);i++){picked.push(items[i]);visit(i+1,picked);picked.pop();}}if(count>=0&&count<=items.length)visit(0,[]);return out;}
export function unknownCards(info){const known=new Set([...info.hand,...(info.played||[]),...(info.publicDiscard||[]),...(info.trick||[]).flatMap(p=>p.cards)]);return deck().filter(id=>!known.has(id));}
export function legalMoves(hand,trick,g,{safeUnknown=null,leads=true}={}){
 if(!trick.length){const moves=hand.map(id=>[id]);for(let rank=2;rank<=14;rank++){const quad=SUITS.map(s=>s+rank);if(quad.every(id=>hand.includes(id)))moves.push(quad);}
  if(leads&&safeUnknown)for(const suit of [...SUITS,'T']){const top=hand.filter(id=>category(id,g)===suit&&!safeUnknown.some(other=>category(other,g)===suit&&strength(other,g)>strength(id,g))).sort((a,b)=>strength(b,g)-strength(a,g));if(top.length>=2){moves.push(top.slice(0,2));if(top.length>=3)moves.push(top.slice(0,top.length));}}
  return moves;
 }
 const lead=trick[0].cards,count=lead.length;if(dunRank(lead))return combinations(hand,count).filter(ids=>followsDun(hand,ids));
 const suit=category(lead[0],g),same=hand.filter(id=>category(id,g)===suit),other=hand.filter(id=>category(id,g)!==suit),required=Math.min(same.length,count);
 return combinations(same,required).flatMap(a=>combinations(other,count-required).map(b=>[...a,...b]));
}
// A proof based only on public cards: close now, or leave an unbeatable final trump.
export function guaranteedClosingMove(info,moves,unknown=unknownCards(info)){
 if(info.trick?.length)return null;
 const n=info.hand.length,unknownSet=new Set(unknown),trumps=unknown.filter(id=>category(id,info)==='T');
 for(const cards of moves){if(cards.length!==n)continue;const dun=dunRank(cards);if(cards.length>1&&!dun&&cards.some(id=>unknown.some(x=>category(x,info)===category(id,info)&&strength(x,info)>strength(id,info))))continue;if(dun){if(!Array.from({length:14-dun},(_,i)=>dun+i+1).some(r=>SUITS.every(s=>unknownSet.has(s+r))))return cards;continue;}
  const suit=category(cards[0],info),safe=suit==='T'?!trumps.some(id=>strength(id,info)>Math.max(...cards.map(x=>strength(x,info)))):trumps.length<n&&!unknown.some(id=>category(id,info)===suit&&strength(id,info)>Math.min(...cards.map(x=>strength(x,info))));
  if(safe)return cards;
 }
 const defending=info.seat%2===(info.dealer??0)%2,score=info.captured||0;
 if(defending&&score<40&&score+points([...info.hand,...unknown])>=40)return null;
 for(const cards of moves){if(cards.length!==n-1)continue;if(cards.length>1&&!dunRank(cards)&&cards.some(id=>unknown.some(x=>category(x,info)===category(id,info)&&strength(x,info)>strength(id,info))))continue;const remaining=info.hand.find(id=>!cards.includes(id));if(remaining&&category(remaining,info)==='T'&&trumps.every(id=>strength(id,info)<strength(remaining,info)))return cards;}
 return null;
}
export function isLegalMove(hand,ids,trick,g){if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length||!ids.every(id=>hand.includes(id)))return false;if(!trick.length)return !!dunRank(ids)||ids.every(id=>category(id,g)===category(ids[0],g));const lead=trick[0].cards;if(ids.length!==lead.length)return false;if(dunRank(lead))return followsDun(hand,ids);const suit=category(lead[0],g);return ids.filter(id=>category(id,g)===suit).length>=Math.min(lead.length,hand.filter(id=>category(id,g)===suit).length);}
export function cardControl(id,g){const c=card(id);if(id==='BJ')return 18;if(id==='SJ')return 15;if(c.r===g.level)return c.s===g.trump?14:12;if(category(id,g)==='T')return 4+c.r*.48;return c.r===14?9:c.r===13?4:c.r===12?2.4:c.r===11?1.6:.35;}
export function terminalUtility(state,team){const defender=state.dealer%2,bottom=state.lastWinner%2!==defender,attackWin=state.captured>=40||bottom,winningTeam=attackWin?1-defender:defender,steps=attackWin?(bottom&&state.captured>=40?1:0):(state.captured<20?2:1),hook=bottom&&state.level===11&&SUITS.includes(state.trump)&&state.lastCards?.includes(state.trump+'11');const earned=advanceLevel(state.levels?.[winningTeam]??state.level,steps).steps;return (winningTeam===team?1:-1)*(1+earned*.12)+(hook?(team===defender?-0.7:0.7):0);}
export function stateUtility(state,team,weights){if(state.hands.every(h=>!h.length))return terminalUtility(state,team);let ours=0,theirs=0;for(let seat=0;seat<4;seat++){let value=0;const h=state.hands[seat];for(const id of h){const c=card(id);value+=(category(id,state)==='T'?cardControl(id,state):c.r===14?4:.15);if(state.level===11&&id===state.trump+'11')value+=5*weights.hook;}if(seat%2===team)ours+=value;else theirs+=value;}
 const sign=team===state.dealer%2?-1:1,pressure=Math.tanh((state.captured-32)/18)*.25*sign,control=(ours-theirs)/Math.max(18,ours+theirs)*.6*weights.bottom;
 const leader=(state.trick.length?winning(state.trick,state):state.turn)%2===team?1:-1;
 if(state.captured>=40){const pOurs=1/(1+Math.exp(-((ours-theirs)/Math.max(18,ours+theirs)*3+leader*.2))),pAttack=sign===1?pOurs:1-pOurs;return sign*(1+.12*pAttack);}
 return Math.tanh(pressure+control+leader*.08)*.94;
}
function rolloutMoves(hand,trick,g){
 if(!trick.length)return legalMoves(hand,trick,g,{safeUnknown:unknownCards({hand,played:g.played||[],publicDiscard:g.publicDiscard||[]})});
 const lead=trick[0].cards,n=lead.length,groups=[];
 const lowCost=ids=>[...ids].sort((a,b)=>cardControl(a,g)-cardControl(b,g)||points([a])-points([b]));
 const highPoints=ids=>[...ids].sort((a,b)=>points([b])-points([a])||cardControl(a,g)-cardControl(b,g));
 const lowPoints=ids=>[...ids].sort((a,b)=>points([a])-points([b])||cardControl(a,g)-cardControl(b,g));
 const highStrength=ids=>[...ids].sort((a,b)=>strength(b,g)-strength(a,g));
 if(dunRank(lead)){
  for(const order of [lowCost(hand),highPoints(hand),lowPoints(hand),highStrength(hand)]){const chosen=SUITS.map(s=>order.find(id=>card(id).s===s)).filter(Boolean);groups.push([...chosen,...order.filter(id=>!chosen.includes(id))].slice(0,4));}
  for(let rank=2;rank<=14;rank++){const q=SUITS.map(s=>s+rank);if(q.every(id=>hand.includes(id)))groups.push(q);}
 }else{
  const suit=category(lead[0],g),same=hand.filter(id=>category(id,g)===suit),other=hand.filter(id=>category(id,g)!==suit),required=Math.min(n,same.length);
  for(const sort of [lowCost,highPoints,lowPoints,highStrength])groups.push([...sort(same).slice(0,required),...sort(other).slice(0,n-required)]);
  if(!same.length){const trumps=hand.filter(id=>category(id,g)==='T');if(trumps.length>=n){groups.push(lowCost(trumps).slice(0,n));const winner=trick.find(p=>p.seat===winning(trick,g)),threshold=winner.cards.every(id=>category(id,g)==='T')?Math.max(...winner.cards.map(id=>strength(id,g))):-1,beat=lowCost(trumps).find(id=>strength(id,g)>threshold);if(beat)groups.push([beat,...lowCost(trumps.filter(id=>id!==beat)).slice(0,n-1)]);}}
 }
 const seen=new Set();return groups.filter(ids=>{const key=[...ids].sort().join(',');if(seen.has(key))return false;seen.add(key);return true;});
}
export function quickMove(state,seat){
 const hand=state.hands[seat],moves=rolloutMoves(hand,state.trick,state);let best=moves[0],score=-Infinity;
 for(const ids of moves){const spent=ids.reduce((s,id)=>s+cardControl(id,state),0),pts=points(ids);let value;
  if(!state.trick.length)value=ids.length*2+(ids.some(id=>category(id,state)==='T')?-4:0)-spent*.35+ids.reduce((n,id)=>n+(card(id).r===14?8:0),0);
  else{const old=winning(state.trick,state),win=winning([...state.trick,{seat,cards:ids}],state),ours=win%2===seat%2;value=ours?(points(state.trick.flatMap(p=>p.cards))+pts+4)*2:-pts*3;value-=spent*.8;if(old%2===seat%2&&win===seat)value-=12;}
  if(value>score){score=value;best=ids;}
 }
 return best;
}
export function advanceSimulation(state,seat,cards){const next={...state,hands:state.hands.map(h=>[...h]),trick:[...state.trick],played:[...state.played]};let ids=cards;
 if(!next.trick.length&&!dunRank(ids)&&ids.length>1){const weak=[...ids].sort((a,b)=>strength(a,next)-strength(b,next)).find(id=>next.hands.some((h,i)=>i!==seat&&h.some(other=>category(other,next)===category(id,next)&&strength(other,next)>strength(id,next))));if(weak)ids=[weak];}
 next.hands[seat]=next.hands[seat].filter(id=>!ids.includes(id));next.played.push(...ids);next.trick.push({seat,cards:[...ids]});next.turn=(seat+1)%4;
 if(next.trick.length===4){const winner=winning(next.trick,next),pts=points(next.trick.flatMap(p=>p.cards));if(winner%2!==next.dealer%2)next.captured+=pts;next.lastWinner=winner;next.lastCards=next.trick.find(p=>p.seat===winner).cards;next.turn=winner;next.trick=[];next.completed=(next.completed||0)+1;}
 return next;
}
