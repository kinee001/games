/* Original audio and fixed table interactions. No microphone or free-form uploads. */
(() => {
  const catalog = /* message catalog */ null;
  const calls = /* audio catalog */ [];
  const svg = path => '<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>';
  const speaker = svg('<path d="M11 5 6 9H3v6h3l5 4V5ZM15 8c3 2 3 6 0 8M18 5c5 4 5 10 0 14"/>');
  const mutedSpeaker = svg('<path d="M11 5 6 9H3v6h3l5 4V5ZM16 9l5 6M21 9l-5 6"/>');
  globalThis.createTableExtras = ({getState,sendAction,message,onOpenPopup}) => {
    const $ = id => document.getElementById(id);
    const defaults = {enabled:true,music:true,effects:true,voice:true,announcer:true,volume:.45};
    let prefs = {...defaults};
    try { const saved=JSON.parse(localStorage.getItem('sj-audio-v1')||'{}'); for(const key of ['enabled','music','effects','voice','announcer'])if(typeof saved[key]==='boolean')prefs[key]=saved[key];if(Number.isFinite(saved.volume))prefs.volume=Math.max(0,Math.min(1,saved.volume)); } catch {}
    let unlocked=false,context=null,music=null,tab='emoji',pending=false,coolUntil=0,seen=new Set(),bubbleTimers=new Map(),queue=[],speaking=false,voiceSource=null,voiceGain=null,voiceTimer=null,voiceGeneration=0,voiceBuffers=new Map(),playingKind=null,announced=new Set();
    const escape = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    function save(){try{localStorage.setItem('sj-audio-v1',JSON.stringify(prefs));}catch{}render();syncAudio();}
    function musicLevel(){return prefs.volume*(speaking ? .15 : .34);}
    function syncAudio(){
      const active=unlocked&&prefs.enabled&&!document.hidden;
      if(voiceGain)voiceGain.gain.value=prefs.volume;
      if(!active||!prefs.music){music?.pause();}else{
        if(!music)music=$('tableMusic');
        music.volume=musicLevel();
        if(music.paused){try{Promise.resolve(music.play()).catch(()=>{}).finally(()=>{if(document.hidden||!prefs.enabled||!prefs.music)music.pause();});}catch{}}
      }
      if(!active||(playingKind==='voice'&&!prefs.voice)||(playingKind==='call'&&!prefs.announcer))stopVoices();
      queue=queue.filter(item=>item.kind==='voice'?prefs.voice:prefs.announcer);
      if(!active&&context?.state==='running')context.suspend().catch(()=>{});
      if(active&&context?.state==='suspended')context.resume().catch(()=>{});
    }
    function unlock(){
      if(!unlocked){unlocked=true;try{const AudioCtx=window.AudioContext||window.webkitAudioContext;if(AudioCtx)context=new AudioCtx();}catch{}}
      if(prefs.enabled&&context?.state==='suspended')context.resume().catch(()=>{});
      if(prefs.enabled&&context){if(prefs.voice)for(const item of catalog.voice)loadVoice(item.id,'voice').catch(()=>{});if(prefs.announcer)for(const item of calls)loadVoice(item.id,'call').catch(()=>{});}
      syncAudio();
    }
    function effect(type){
      if(!unlocked||!prefs.enabled||!prefs.effects||document.hidden||prefs.volume===0||!context||context.state!=='running')return;
      const notes={deal:[[720,0,.035]],play:[[420,0,.05],[550,.03,.045]],bid:[[659,0,.1],[880,.09,.17]],turn:[[784,0,.1],[1046,.13,.1]],trick:[[523,0,.08],[659,.07,.13]],result:[[523,0,.12],[659,.12,.12],[784,.24,.25]]}[type]||[];
      for(const [frequency,delay,length]of notes){const oscillator=context.createOscillator(),gain=context.createGain(),start=context.currentTime+delay;oscillator.type=type==='deal'?'triangle':'sine';oscillator.frequency.value=frequency;gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(Math.max(.001,prefs.volume*.09),start+.007);gain.gain.exponentialRampToValueAtTime(.0001,start+length);oscillator.connect(gain);gain.connect(context.destination);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};oscillator.start(start);oscillator.stop(start+length+.01);}
    }
    function loadVoice(key,kind='voice'){const cacheKey=kind+':'+key;
      if(!voiceBuffers.has(cacheKey)){
        const promise=fetch('/assets/audio/'+kind+'-'+key+'-v1.mp3').then(response=>{if(!response.ok)throw new Error('语音音频暂时无法加载');return response.arrayBuffer();}).then(bytes=>context.decodeAudioData(bytes));
        voiceBuffers.set(cacheKey,promise);promise.catch(()=>voiceBuffers.delete(cacheKey));
      }
      return voiceBuffers.get(cacheKey);
    }
    function stopVoices(){
      queue=[];voiceGeneration++;clearTimeout(voiceTimer);voiceTimer=null;
      if(voiceSource){voiceSource.onended=null;try{voiceSource.stop();}catch{}voiceSource.disconnect();voiceSource=null;}
      voiceGain?.disconnect();voiceGain=null;playingKind=null;speaking=false;if(music)music.volume=musicLevel();
    }
    async function speakNext(){
      if(speaking||!queue.length||!unlocked||!prefs.enabled||document.hidden||!context)return;
      const item=queue.shift(),{key,kind}=item;if(kind==='voice'?!prefs.voice:!prefs.announcer){speakNext();return;}const generation=voiceGeneration;playingKind=kind;speaking=true;if(music)music.volume=musicLevel();
      let finished=false,source=null,gain=null;
      const finish=()=>{if(finished||generation!==voiceGeneration)return;finished=true;clearTimeout(voiceTimer);source?.disconnect();gain?.disconnect();voiceSource=null;voiceGain=null;playingKind=null;speaking=false;if(music)music.volume=musicLevel();speakNext();};
      try{
        const buffer=await loadVoice(key,kind);if(generation!==voiceGeneration)return;
        if(document.hidden||!prefs.enabled||(kind==='voice'?!prefs.voice:!prefs.announcer)||context.state!=='running'){finish();return;}
        source=context.createBufferSource();gain=context.createGain();voiceSource=source;voiceGain=gain;source.buffer=buffer;gain.gain.value=prefs.volume;source.connect(gain);gain.connect(context.destination);source.onended=finish;
        voiceTimer=setTimeout(()=>{try{source.stop();}catch{}finish();},Math.max(6500,buffer.duration*1000+500));source.start();
      }catch{finish();}
    }
    function enqueueVoice(key,kind='voice'){if(!unlocked||!prefs.enabled||(kind==='voice'?!prefs.voice:!prefs.announcer)||document.hidden||!context)return;if(queue.length>=6){const stale=queue.findIndex(item=>item.kind==='call');if(stale>=0)queue.splice(stale,1);else return;}queue.push({key,kind});speakNext();}
    function announceState(next,previous){
      const g=next.g;if(!g)return;const first=!previous||previous.code!==next.code,roundChanged=first||previous.round!==next.round;
      if(roundChanged)announced.clear();
      const say=(id,key)=>{if(announced.has(id))return;announced.add(id);if(!first&&calls.some(item=>item.id===key))enqueueVoice(key,'call');};
      const number=['trickReview','result'].includes(next.phase)?g.tricks:g.tricks+1,prefix=next.round+':'+number+':',automatic=next.phase==='trickReview'&&g.lastTrick?.automatic;
      const plays=g.trick||[],cat=id=>id==='BJ'||id==='SJ'||Number(id.slice(1))===g.level||id[0]===g.trump?'T':id[0],strength=id=>id==='BJ'?116:id==='SJ'?115:Number(id.slice(1))===g.level?(id[0]===g.trump?100:99):Number(id.slice(1));
      if(automatic)say(prefix+'auto','last');
      for(let i=0;i<plays.length;i++){
        const play=plays[i],id=prefix+play.seat+':'+play.cards.join(','),count=play.cards.length;
        if(automatic){announced.add(id);continue;}
        let key=i>0&&count>1?'follow':count>=6?'throw-huge':count>=4?'throw-big':count>1?'throw':'rank-'+(play.cards[0]==='BJ'||play.cards[0]==='SJ'?play.cards[0]:Number(play.cards[0].slice(1)));
        const dun=cards=>cards.length===4&&cards.every(card=>card!=='BJ'&&card!=='SJ'&&Number(card.slice(1))===Number(cards[0].slice(1)));if(dun(play.cards)){const earlier=plays.slice(0,i).filter(p=>dun(p.cards)),top=earlier.length?Math.max(...earlier.map(p=>Number(p.cards[0].slice(1)))):0;key=i>0&&dun(plays[0].cards)&&Number(play.cards[0].slice(1))>top?'dun-higher':'dun';}
        if(count>1&&i>0&&!dun(plays[0].cards)&&cat(plays[0].cards[0])!=='T'&&play.cards.every(card=>cat(card)==='T')){const earlier=plays.slice(1,i).filter(p=>p.cards.every(card=>cat(card)==='T')),high=Math.max(...play.cards.map(strength)),previousHigh=earlier.length?Math.max(...earlier.flatMap(p=>p.cards.map(strength))):-Infinity;if(high>previousHigh)key=earlier.length?'overcut':'cut';}
        say(id,key);
      }
      if(g.bidder!==null&&['dealing','bid'].includes(next.phase)&&g.trump&&g.trump!=='N')say(next.round+':bid','bid-'+g.trump);
      if(next.phase==='trickReview'&&!automatic&&g.lastTrick?.points>=20)say(prefix+'points',g.lastTrick.points>=40?'points-big':'points');
      if(g.throwNotice&&JSON.stringify(g.throwNotice)!==JSON.stringify(previous?.g?.throwNotice))say(prefix+'failed:'+g.throwNotice.seat,'failed');
      if(next.phase==='result'&&previous?.phase!=='result')say(next.round+':result','result');
      if(announced.size>300)announced=new Set([...announced].slice(-120));
    }
    function close(){ $('socialPicker').hidden=true;$('socialBtn').setAttribute('aria-expanded','false'); }
    function renderPicker(){
      $('socialPickerTitle').textContent=tab==='emoji'?'发个表情':'说句牌桌话';
      for(const button of $('socialTabs').querySelectorAll('button'))button.setAttribute('aria-selected',String(button.dataset.socialTab===tab));
      $('socialChoices').className='social-choices '+tab;
      $('socialChoices').innerHTML=catalog[tab].map(item=>'<button type="button" data-social-key="'+item.id+'" '+(pending||Date.now()<coolUntil?'disabled':'')+' aria-label="'+escape(item.text)+'">'+(tab==='emoji'?'<span aria-hidden="true">'+item.symbol+'</span>':svg('<path d="M11 5 6 9H3v6h3l5 4V5ZM15 8c3 2 3 6 0 8"/>'))+'<b>'+escape(item.text)+'</b></button>').join('');
      $('socialHint').textContent=pending?'正在发送…':Date.now()<coolUntil?'稍等一下就能再发':tab==='voice'?'全桌可见 · 中文短句播报':'全桌可见';
    }
    function render(){
      const button=$('soundBtn');button.innerHTML=prefs.enabled?speaker:mutedSpeaker;button.title=prefs.enabled?'关闭所有声音':'开启声音';button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed',String(prefs.enabled));
      $('socialBtn').hidden=!getState();
      for(const key of ['music','effects','voice','announcer'])$('audio-'+key).checked=prefs[key];
      $('audio-volume').value=String(Math.round(prefs.volume*100));$('audioMasterNote').textContent=prefs.enabled?'仅对本机生效':'声音已静音，点顶部喇叭开启';
      if(!$('socialPicker').hidden)renderPicker();
    }
    function clearBubbles(){for(const timer of bubbleTimers.values())clearTimeout(timer);bubbleTimers.clear();$('socialBubbles').replaceChildren();}
    function showEvent(event,s){
      const item=catalog[event.kind]?.find(x=>x.id===event.key);if(!item||!s.players[event.seat]||!Number.isInteger(event.seat))return;
      const relative=(event.seat-s.seat+4)%4,position=['self','right','top','left'][relative],id='table-bubble-'+event.seat;
      document.getElementById(id)?.remove();clearTimeout(bubbleTimers.get(event.seat));
      const bubble=document.createElement('div');bubble.id=id;bubble.className='table-bubble bubble-'+position+' '+event.kind;
      const sender=document.createElement('small');sender.textContent=relative===0?'我':s.players[event.seat].name;
      const text=document.createElement('span');text.textContent=event.kind==='emoji'?item.symbol:(item.spoken||item.text);if(event.kind!=='emoji')bubble.append(sender);bubble.append(text);$('socialBubbles').append(bubble);
      $('socialAnnounce').textContent=sender.textContent+'：'+(item.spoken||item.text);
      const remaining=Math.max(0,Math.min(6500,event.remainingMs||0));bubbleTimers.set(event.seat,setTimeout(()=>{bubble.remove();bubbleTimers.delete(event.seat);},remaining));
    }
    function onState(next,previous){
      const first=!previous||previous.code!==next.code;
      if(first){seen=new Set();clearBubbles();stopVoices();close();}
      for(const event of next.tableEvents||[]){if(seen.has(event.id)||event.remainingMs<=0)continue;seen.add(event.id);showEvent(event,next);if(!first&&event.kind==='voice'){const item=catalog.voice.find(x=>x.id===event.key);if(item)enqueueVoice(item.id);}}
      if(seen.size>100)seen=new Set((next.tableEvents||[]).map(e=>e.id));
      if(!first&&previous.round===next.round&&next.g){const g=next.g,old=previous.g;
        if(g.bidder!==null&&g.bidder!==old?.bidder)effect('bid');
        else if(next.phase==='result'&&previous.phase!=='result')effect('result');
        else if(next.phase==='trickReview'&&(previous.phase!=='trickReview'||g.tricks!==old?.tricks))effect('trick');
        else if((next.phase==='play'&&g.turn===next.seat&&(previous.phase!=='play'||old?.turn!==g.turn))||(next.phase==='discard'&&next.dealer===next.seat&&previous.phase!=='discard'))effect('turn');
        else if(next.phase==='dealing'&&g.dealt>old?.dealt)effect('deal');
        else if(g.trick.length>(old?.trick.length||0))effect('play');
      }
      announceState(next,previous);render();
    }
    async function send(key){
      if(pending||!getState())return;if(Date.now()<coolUntil){message('歇一小会儿，再发吧');return;}
      const kind=tab;if(!catalog[kind].some(item=>item.id===key))return;
      unlock();pending=true;renderPicker();
      try{await sendAction({kind,key});coolUntil=Date.now()+2000;close();}catch(error){message(error.message||'发送失败，请再试一次');}finally{pending=false;renderPicker();}
    }
    $('soundBtn').onclick=()=>{prefs.enabled=!prefs.enabled;unlock();save();if(prefs.enabled)effect('turn');};
    $('socialBtn').onclick=()=>{if(!$('socialPicker').hidden){close();return;}onOpenPopup();renderPicker();$('socialPicker').hidden=false;$('socialBtn').setAttribute('aria-expanded','true');};
    $('socialPicker').addEventListener('click',event=>{const chosen=event.target.closest('[data-social-key]');if(chosen&&!chosen.disabled){send(chosen.dataset.socialKey);return;}const chosenTab=event.target.closest('[data-social-tab]');if(chosenTab){tab=chosenTab.dataset.socialTab;renderPicker();}if(event.target.closest('[data-close-social]'))close();});
    document.addEventListener('click',event=>{if(!event.target.closest('#socialPicker,#socialBtn'))close();});
    document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('socialPicker').hidden){close();$('socialBtn').focus();}});
    document.addEventListener('pointerdown',unlock,{passive:true});
    document.addEventListener('visibilitychange',syncAudio);
    window.addEventListener('pageshow',syncAudio);
    window.addEventListener('pagehide',()=>{music?.pause();stopVoices();});
    for(const key of ['music','effects','voice','announcer'])$('audio-'+key).onchange=event=>{prefs[key]=event.target.checked;unlock();save();};
    $('audio-volume').oninput=event=>{prefs.volume=Number(event.target.value)/100;save();};
    render();return {onState,render,close};
  };
})();
