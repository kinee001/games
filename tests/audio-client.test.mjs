import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const catalog=JSON.parse(readFileSync(new URL('../shared/table-messages.json',import.meta.url),'utf8'));
function harness(savedPrefs){const nodes=new Map(),events={},spoken=[],timers=new Map();let canceled=0,timer=0,created=0,current=null,plays=0;
 const document={hidden:false,getElementById(id){return nodes.get(id)||null;},createElement(){created++;return element('created-'+created);},addEventListener(type,fn){(events[type]??=[]).push(fn);}};
 function element(id){const node={id,hidden:true,dataset:{},children:[],innerHTML:'',textContent:'',attrs:{},checked:false,value:'',setAttribute(k,v){this.attrs[k]=v;},querySelectorAll(){return [];},append(...children){for(const child of children){this.children.push(child);if(child.id)nodes.set(child.id,child);}},replaceChildren(){for(const child of this.children)nodes.delete(child.id);this.children=[];},remove(){nodes.delete(this.id);},addEventListener(type,fn){this['on'+type]=fn;},focus(){}};nodes.set(id,node);return node;}
 for(const id of ['soundBtn','socialBtn','socialPicker','socialPickerTitle','socialTabs','socialChoices','socialHint','socialBubbles','socialAnnounce','audio-music','audio-effects','audio-voice','audio-volume','audioMasterNote','tableMusic'])element(id);
 const music=nodes.get('tableMusic');music.paused=true;music.play=async()=>{plays++;music.paused=false;};music.pause=()=>{music.paused=true;};
 const local=new Map();if(savedPrefs)local.set('sj-audio-v1',JSON.stringify(savedPrefs));
 const synth={getVoices:()=>[{lang:'zh-CN',name:'中文测试'}],speak:u=>spoken.push(u),cancel:()=>{canceled++;}};
 const window={speechSynthesis:synth,SpeechSynthesisUtterance:function(text){this.text=text;},addEventListener(){}};
 const context=vm.createContext({document,window,localStorage:{getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v)},setTimeout:fn=>{timers.set(++timer,fn);return timer;},clearTimeout:id=>timers.delete(id),console});
 const source=readFileSync(new URL('../client/table-extras.js',import.meta.url),'utf8').replace('/* message catalog */ null',JSON.stringify(catalog));vm.runInContext(source,context);
 const extras=context.createTableExtras({getState:()=>current,sendAction:async()=>{},message:()=>{},onOpenPopup:()=>{}});
 return {nodes,spoken,music,local,extras,events,timers,document,plays:()=>plays,canceled:()=>canceled,setState(next,previous){current=next;extras.onState(next,previous);},unlock(){for(const f of events.pointerdown||[])f();}};
}
const snapshot=(version,events=[])=>({code:'123456',version,round:1,phase:'lobby',seat:0,players:[{name:'甲'},{name:'乙'},{name:'丙'},{name:'丁'}],tableEvents:events});
const event=(id,kind='voice',key='nice')=>({id,seat:1,kind,key,remainingMs:6000});
test('music starts only after user interaction and a single instance pauses in background',async()=>{
 const h=harness();assert.equal(h.plays(),0);h.unlock();await Promise.resolve();await Promise.resolve();assert.equal(h.plays(),1);h.unlock();assert.equal(h.plays(),1);h.document.hidden=true;for(const f of h.events.visibilitychange)f();assert.equal(h.music.paused,true);h.document.hidden=false;for(const f of h.events.visibilitychange)f();await Promise.resolve();assert.equal(h.music.paused,false);
});
test('first snapshot and duplicate polling never replay old speech; new preset is spoken once',()=>{
 const h=harness();h.unlock();const first=snapshot(1,[event('old')]);h.setState(first,null);assert.equal(h.spoken.length,0);
 const next=snapshot(2,[event('old'),event('new')]);h.setState(next,first);assert.equal(h.spoken.length,1);assert.equal(h.spoken[0].text,'这牌打得漂亮！');assert.equal(h.spoken[0].lang,'zh-CN');h.setState(next,next);assert.equal(h.spoken.length,1);assert.ok(h.nodes.get('table-bubble-1'));
});
test('mute suppresses speech while bubbles remain visible; voice setting cancels active speech',()=>{
 const h=harness({enabled:false,music:true,effects:true,voice:true,volume:.45});h.unlock();const first=snapshot(1);h.setState(first,null);h.setState(snapshot(2,[event('new')]),first);assert.equal(h.spoken.length,0);assert.ok(h.nodes.get('table-bubble-1'));assert.equal(h.plays(),0);
 const live=harness();live.unlock();live.setState(first,null);live.setState(snapshot(2,[event('live')]),first);assert.equal(live.spoken.length,1);live.nodes.get('audio-voice').onchange({target:{checked:false}});assert.equal(live.canceled(),1);assert.equal(JSON.parse(live.local.get('sj-audio-v1')).voice,false);
});
test('short bubble expiry removes the overlay without waiting for another room update',()=>{
 const h=harness(),first=snapshot(1);h.setState(first,null);h.setState(snapshot(2,[event('emoji','emoji','clap')]),first);const bubble=h.nodes.get('table-bubble-1');assert.equal(bubble.children[1].textContent,'👏');for(const finish of [...h.timers.values()])finish();assert.equal(h.nodes.has('table-bubble-1'),false);
});
