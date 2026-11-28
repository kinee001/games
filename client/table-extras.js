/* Original audio and fixed table interactions. No microphone or free-form uploads. */
(() => {
  const catalog = /* message catalog */ null;
  const svg = path => '<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>';
  const speaker = svg('<path d="M11 5 6 9H3v6h3l5 4V5ZM15 8c3 2 3 6 0 8M18 5c5 4 5 10 0 14"/>');
  const mutedSpeaker = svg('<path d="M11 5 6 9H3v6h3l5 4V5ZM16 9l5 6M21 9l-5 6"/>');
  globalThis.createTableExtras = ({getState,sendAction,message,onOpenPopup}) => {
    const $ = id => document.getElementById(id);
    const defaults = {enabled:true,music:true,effects:true,voice:true,volume:.45};
    let prefs = {...defaults};
    try { const saved=JSON.parse(localStorage.getItem('sj-audio-v1')||'{}'); for(const key of ['enabled','music','effects','voice'])if(typeof saved[key]==='boolean')prefs[key]=saved[key];if(Number.isFinite(saved.volume))prefs.volume=Math.max(0,Math.min(1,saved.volume)); } catch {}
    let unlocked=false,context=null,music=null,tab='emoji',pending=false,coolUntil=0,seen=new Set(),bubbleTimers=new Map(),queue=[],speaking=false,utterance=null,voiceTimer=null,voiceGeneration=0;
    const escape = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    function save(){try{localStorage.setItem('sj-audio-v1',JSON.stringify(prefs));}catch{}render();syncAudio();}
    function musicLevel(){return prefs.volume*(speaking ? .15 : .34);}
    function syncAudio(){
      const active=unlocked&&prefs.enabled&&!document.hidden;
      if(!active||!prefs.music){music?.pause();}else{
        if(!music)music=$('tableMusic');
        music.volume=musicLevel();
        if(music.paused){try{Promise.resolve(music.play()).catch(()=>{}).finally(()=>{if(document.hidden||!prefs.enabled||!prefs.music)music.pause();});}catch{}}
      }
      if(!active||!prefs.voice)stopVoices();
      if(!active&&context?.state==='running')context.suspend().catch(()=>{});
      if(active&&context?.state==='suspended')context.resume().catch(()=>{});
    }
    function unlock(){
      if(!unlocked){unlocked=true;try{const AudioCtx=window.AudioContext||window.webkitAudioContext;if(AudioCtx)context=new AudioCtx();}catch{}}
      if(prefs.enabled&&context?.state==='suspended')context.resume().catch(()=>{});
      // Voice lists are populated asynchronously on some phones.
      try{window.speechSynthesis?.getVoices();}catch{}
      syncAudio();
    }
    function effect(type){
      if(!unlocked||!prefs.enabled||!prefs.effects||document.hidden||prefs.volume===0||!context||context.state!=='running')return;
      const notes={deal:[[720,0,.035]],play:[[420,0,.05],[550,.03,.045]],bid:[[659,0,.1],[880,.09,.17]],turn:[[784,0,.1],[1046,.13,.1]],trick:[[523,0,.08],[659,.07,.13]],result:[[523,0,.12],[659,.12,.12],[784,.24,.25]]}[type]||[];
      for(const [frequency,delay,length]of notes){const oscillator=context.createOscillator(),gain=context.createGain(),start=context.currentTime+delay;oscillator.type=type==='deal'?'triangle':'sine';oscillator.frequency.value=frequency;gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(Math.max(.001,prefs.volume*.09),start+.007);gain.gain.exponentialRampToValueAtTime(.0001,start+length);oscillator.connect(gain);gain.connect(context.destination);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};oscillator.start(start);oscillator.stop(start+length+.01);}
    }
    function stopVoices(){
      queue=[];voiceGeneration++;clearTimeout(voiceTimer);voiceTimer=null;
      if(speaking){try{window.speechSynthesis?.cancel();}catch{}}
      speaking=false;utterance=null;if(music)music.volume=musicLevel();
    }
    function speakNext(){
      if(speaking||!queue.length||!unlocked||!prefs.enabled||!prefs.voice||document.hidden)return;
      const synth=window.speechSynthesis,Utterance=window.SpeechSynthesisUtterance;
      if(!synth||!Utterance){queue=[];return;}
      const text=queue.shift();utterance=new Utterance(text);utterance.lang='zh-CN';utterance.rate=1.06;utterance.pitch=1.12;utterance.volume=prefs.volume;
      const chinese=synth.getVoices().filter(v=>/^zh[-_]/i.test(v.lang));
      if(chinese.length)utterance.voice=chinese.find(v=>/xiaoxiao|tingting|xiaobei|female|普通话|女/i.test(v.name))||chinese.find(v=>/^zh[-_]CN$/i.test(v.lang))||chinese[0];
      speaking=true;const generation=voiceGeneration;let finished=false;
      const finish=()=>{if(finished||generation!==voiceGeneration)return;finished=true;clearTimeout(voiceTimer);speaking=false;utterance=null;if(music)music.volume=musicLevel();speakNext();};
      utterance.onend=finish;utterance.onerror=finish;if(music)music.volume=musicLevel();voiceTimer=setTimeout(()=>{if(generation===voiceGeneration){try{synth.cancel();}catch{}finish();}},6500);
      try{synth.speak(utterance);}catch{finish();}
    }
    function enqueueVoice(text){if(!unlocked||!prefs.enabled||!prefs.voice||document.hidden)return;if(queue.length<2)queue.push(text);speakNext();}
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
      for(const key of ['music','effects','voice'])$('audio-'+key).checked=prefs[key];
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
      const text=document.createElement('span');text.textContent=event.kind==='emoji'?item.symbol:item.text;bubble.append(sender,text);$('socialBubbles').append(bubble);
      $('socialAnnounce').textContent=sender.textContent+'：'+item.text;
      const remaining=Math.max(0,Math.min(6500,event.remainingMs||0));bubbleTimers.set(event.seat,setTimeout(()=>{bubble.remove();bubbleTimers.delete(event.seat);},remaining));
    }
    function onState(next,previous){
      const first=!previous||previous.code!==next.code;
      if(first){seen=new Set();clearBubbles();stopVoices();close();}
      for(const event of next.tableEvents||[]){if(seen.has(event.id)||event.remainingMs<=0)continue;seen.add(event.id);showEvent(event,next);if(!first&&event.kind==='voice'){const item=catalog.voice.find(x=>x.id===event.key);if(item)enqueueVoice(item.text);}}
      if(seen.size>100)seen=new Set((next.tableEvents||[]).map(e=>e.id));
      if(!first&&previous.round===next.round&&next.g){const g=next.g,old=previous.g;
        if(g.bidder!==null&&g.bidder!==old?.bidder)effect('bid');
        else if(next.phase==='result'&&previous.phase!=='result')effect('result');
        else if(next.phase==='trickReview'&&(previous.phase!=='trickReview'||g.tricks!==old?.tricks))effect('trick');
        else if((next.phase==='play'&&g.turn===next.seat&&(previous.phase!=='play'||old?.turn!==g.turn))||(next.phase==='discard'&&next.dealer===next.seat&&previous.phase!=='discard'))effect('turn');
        else if(next.phase==='dealing'&&g.dealt>old?.dealt)effect('deal');
        else if(g.trick.length>(old?.trick.length||0))effect('play');
      }
      render();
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
    for(const key of ['music','effects','voice'])$('audio-'+key).onchange=event=>{prefs[key]=event.target.checked;unlock();save();};
    $('audio-volume').oninput=event=>{prefs.volume=Number(event.target.value)/100;save();};
    render();return {onState,render,close};
  };
})();
