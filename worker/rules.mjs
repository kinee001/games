// Shared authoritative card rules used by live play and synthetic search.
export const SUITS=['S','H','C','D'];
export const names={S:'黑桃',H:'红桃',C:'梅花',D:'方块',N:'无主'};
export const rankName=n=>({11:'J',12:'Q',13:'K',14:'A',15:'小王',16:'大王'}[n]||String(n));
const CARD_DATA=new Map([...SUITS.flatMap(s=>Array.from({length:13},(_,i)=>s+(i+2))),'SJ','BJ'].map(id=>[id,Object.freeze({id,s:id==='BJ'||id==='SJ'?'J':id[0],r:id==='BJ'?16:id==='SJ'?15:Number(id.slice(1))})]));
export function card(id){return CARD_DATA.get(id)||{id,s:id[0],r:Number(id.slice(1))};}
export function dunRank(ids){if(!Array.isArray(ids)||ids.length!==4||new Set(ids).size!==4)return 0;const first=card(ids[0]);return SUITS.includes(first.s)&&ids.every(id=>{const c=card(id);return SUITS.includes(c.s)&&c.r===first.r;})?first.r:0;}
export function followsDun(hand,ids){return SUITS.every(suit=>!hand.some(id=>card(id).s===suit)||ids.some(id=>card(id).s===suit));}
export function deck(){return [...SUITS.flatMap(s=>Array.from({length:13},(_,i)=>s+(i+2))),'SJ','BJ'];}
export function category(id,g){const c=card(id);return c.s==='J'||c.r===g.level||c.s===g.trump?'T':c.s;}
export function strength(id,g){const c=card(id);if(c.s==='J')return 100+c.r;if(c.r===g.level)return c.s===g.trump?100:99;return c.r;}
export function sorted(hand,g){return [...hand].sort((a,b)=>{const aa=category(a,g),bb=category(b,g);return (aa==='T'?9:SUITS.indexOf(aa))-(bb==='T'?9:SUITS.indexOf(bb))||strength(a,g)-strength(b,g)||SUITS.indexOf(card(a).s)-SUITS.indexOf(card(b).s);});}
export const points=ids=>ids.reduce((v,id)=>v+({5:5,10:10,13:10}[card(id).r]||0),0);

function beatsPlay(a,b,g,lead){const ac=a.cards||[a.card],bc=b.cards||[b.card],cat=category(ac[0],g),other=category(bc[0],g);if(!ac.every(x=>category(x,g)===cat)||!['T',lead].includes(cat))return false;if(cat==='T'&&other!=='T')return true;if(cat!==other)return false;// A complete trump cut compares the highest trump, including level cards and jokers.
if(cat==='T')return Math.max(...ac.map(id=>strength(id,g)))>Math.max(...bc.map(id=>strength(id,g)));
const aa=ac.map(x=>strength(x,g)).sort((x,y)=>x-y),bb=bc.map(x=>strength(x,g)).sort((x,y)=>x-y);return aa.every((x,i)=>x>=bb[i])&&aa.some((x,i)=>x>bb[i]);}
export function winning(trick,g){if(dunRank(trick[0].cards)){let best=trick[0];for(const p of trick.slice(1))if(dunRank(p.cards)>dunRank(best.cards))best=p;return best.seat;}const lead=category((trick[0].cards||[trick[0].card])[0],g);let best=trick[0];for(const p of trick.slice(1))if(beatsPlay(p,best,g,lead))best=p;return best.seat;}
export function advanceLevel(from,steps){const target=from+steps,stop=[5,10,11,13].find(n=>n>from&&n<target);const to=stop??target;return {from,to:Math.min(14,to),steps:Math.min(to,15)-from,requestedSteps:steps,champion:to>14};}
