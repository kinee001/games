import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseBotBid,chooseBotDiscard,chooseBotPlay} from '../worker/strategy.mjs';
import {category,strength,winning,points,makeRoom,apply,tickBots,botMove,deck} from '../worker/game.mjs';
const rules={category,strength,winning};
const play=patch=>chooseBotPlay({hand:[],seat:3,level:2,trump:'C',trick:[],played:[],publicDiscard:[],counts:[3,3,3,3],...patch},rules);
test('bid evaluates suit length and high cards, and waits with a weak isolated grade card',()=>{
 const hand=['S2','S3','H2','H14','H13','H7','H9','D4','D8','C3','C6','C8'];
 assert.equal(chooseBotBid(hand,2).suit,'H');
 assert.equal(chooseBotBid(['S2','H4'],2),null);
 assert.equal(chooseBotBid(['S2','S3','H4','H6','C7','C8','D3','D4','D6','H7','C4','D9'],2),null);
 assert.equal(chooseBotBid(['H2','H14','H6','D3','C4'],2).suit,'H');
});
test('feed points to a winning partner instead of overtaking or throwing a small blank',()=>{
 const trick=[{seat:0,cards:['S4']},{seat:1,cards:['S14']},{seat:2,cards:['S7']}];
 assert.deepEqual(play({hand:['S13','S3','H4'],trick}),['S13']);
 const second=[{seat:0,cards:['S4']},{seat:1,cards:['S13']},{seat:2,cards:['S7']}];
 assert.deepEqual(play({hand:['S14','S5','H3'],trick:second}),['S5']);
});
test('capture valuable points with the cheapest winning card, save a joker on a blank trick',()=>{
 const trick=[{seat:0,cards:['S13']},{seat:1,cards:['S4']},{seat:2,cards:['S5']}];
 assert.deepEqual(play({hand:['S14','S3','BJ'],trick}),['S14']);
 const blank=[{seat:0,cards:['S14']},{seat:1,cards:['S3']},{seat:2,cards:['S7']}];
 assert.deepEqual(play({hand:['BJ','H3','D5'],trick:blank}),['H3']);
});
test('only throw publicly safe high cards and account for an opponent known to be void',()=>{
 const hand=['S14','S13'],remaining=[...hand,'S3','S4','H3','H4','D3','D4'],publicDiscard=deck().filter(id=>!remaining.includes(id)).slice(0,6),played=deck().filter(id=>!remaining.includes(id)&&!publicDiscard.includes(id));
 assert.deepEqual(play({seat:0,hand,played,publicDiscard,counts:[2,2,2,2]}),['S14','S13']);
 assert.equal(play({seat:0,hand:['S13','S12','H3']}).length,1);
 assert.equal(play({seat:0,hand:['S14','S13','H3'],publicVoids:[[],['S'],[],[]]}).length,1);
});
test('multi-card follow always follows all available lead suit cards',()=>{
 const trick=[{seat:0,cards:['S14','S13']},{seat:1,cards:['S12','S11']},{seat:2,cards:['S10','S9']}];
 const full=play({hand:['S3','S4','S5','BJ'],trick});assert.equal(full.length,2);assert.ok(full.every(id=>category(id,{level:2,trump:'C'})==='S'));
 const partial=play({hand:['S3','H4','H5','BJ'],trick});assert.equal(partial.length,2);assert.ok(partial.includes('S3'));
});
test('preserve main J for a later bottom trick and discard short weak suits within 30 points',()=>{
 // Trump was led: one of the two trumps must be followed. Save the main J for bottom.
 const trick=[{seat:0,cards:['C14']},{seat:1,cards:['C3']},{seat:2,cards:['C13']}];
 assert.deepEqual(play({hand:['C11','BJ','H3'],level:11,trick}),['BJ']);
 const hand=['C2','C14','C13','C12','C11','C9','C8','S14','S13','S3','H3','H4','H7','D3','D4','D7','SJ','BJ'];
 const discard=chooseBotDiscard(hand,{level:2,trump:'C'},rules);assert.equal(discard.length,6);assert.ok(points(discard)<=30);assert.equal(discard.some(id=>['C2','C14','SJ','BJ'].includes(id)),false);
});
test('changing opponents hidden hands cannot change the bot decision',()=>{
 const token='a'.repeat(32),r=makeRoom('123456',token,'甲');for(let i=1;i<4;i++)apply(r,token,'addBot',{seat:i});apply(r,token,'start');
 r.phase='play';Object.assign(r.g,{dealt:48,trump:'C',turn:1,hands:[['H3','H4','H6'],['S14','S13','D3'],['C3','C4','C6'],['D4','D6','D7']],trick:[],publicBottom:[],publicDiscard:[],played:[]});
 const other=structuredClone(r);other.g.hands[0]=['BJ','SJ','S12'];other.g.hands[2]=['C14','C13','C12'];
 botMove(r,1);botMove(other,1);assert.deepEqual(r.g.throwNotice,other.g.throwNotice);assert.deepEqual(r.g.trick[0].cards,other.g.trick[0].cards);
});
test('bot bidding reaction waits for a sufficiently strong partial hand and uses that suit',()=>{
 const token='a'.repeat(32),r=makeRoom('123456',token,'甲');for(let i=1;i<4;i++)apply(r,token,'addBot',{seat:i});apply(r,token,'start');
 r.g.nextDealAt=100000;r.g.hands[1]=['H2','H14','H7','D3','C4'];r.g.dealt=20;
 tickBots(r,1000);assert.equal(r.g.bidder,null);tickBots(r,1800);assert.equal(r.g.bidder,null);tickBots(r,1900);assert.equal(r.g.bidder,1);assert.equal(r.g.trump,'H');
});
