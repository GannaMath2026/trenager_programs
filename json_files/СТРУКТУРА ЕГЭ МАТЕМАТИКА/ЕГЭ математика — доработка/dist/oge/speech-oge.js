(() => {
 'use strict';
 const synth=window.speechSynthesis;
 if(!synth)return;
 const originalSpeak=synth.speak.bind(synth),originalCancel=synth.cancel.bind(synth);
 const setting='oge.voice.rate.v1';
 let rate=Number(localStorage.getItem(setting))||1.25,job=null,queue=[],paused=false,generation=0,bar=null;
 const pieces=text=>Array.from(new Intl.Segmenter('ru',{granularity:'sentence'}).segment(text),item=>({text:item.segment,offset:item.index})).filter(s=>s.text.trim());
 function send(target,name,detail={}){
  const ev=new Event(name);
  for(const [key,value] of Object.entries(detail))Object.defineProperty(ev,key,{value});
  target.dispatchEvent(ev);
 }
 const voiceKey='oge.voice.name';
 const voices=()=>synth.getVoices().filter(v=>/^ru(?:-|_|$)/i.test(v.lang));
 const selected=()=>voices().find(v=>v.voiceURI===localStorage.getItem(voiceKey))||voices().find(v=>/pavel|павел/i.test(v.name))||voices()[0];
 const label=v=>/pavel|павел/i.test(v.name)?'Павел':/irina|ирина/i.test(v.name)?'Ирина':v.name;
 function choose(uri){if(voices().some(v=>v.voiceURI===uri))localStorage.setItem(voiceKey,uri);if(job&&!paused){generation++;originalCancel();play();}}
 function controls(){
  const target=document.querySelector('dialog[open]')||document.body;
  if(!target)return;
  if(!bar){
   bar=document.createElement('div');bar.className='oge-voice-controls';
   bar.innerHTML='<label>Скорость <input type="range" min="1" max="3" step="0.05" aria-label="Скорость озвучки"> <output></output></label><button type="button" class="quiet" data-voice-pause>Пауза</button><button type="button" class="quiet" data-voice-stop>Стоп</button>';
   bar.querySelector('input').oninput=e=>setRate(e.target.value);
   bar.querySelector('[data-voice-pause]').onclick=()=>paused?resume():pause();
   bar.querySelector('[data-voice-stop]').onclick=cancel;
  }
  if(bar.parentElement!==target)target.append(bar);
  bar.hidden=!job;
  bar.querySelector('input').value=rate;
  bar.querySelector('output').textContent=String(rate).replace('.',',')+'×';
  bar.querySelector('[data-voice-pause]').textContent=paused?'Продолжить':'Пауза';
 }
 function setRate(value){rate=Math.min(3,Math.max(1,Number(value)||1));localStorage.setItem(setting,String(rate));controls();if(job&&!paused){generation++;originalCancel();play();}}
 function cancel(){generation++;queue=[];job=null;paused=false;originalCancel();controls();}
 function pause(){if(!job||paused)return;paused=true;generation++;originalCancel();controls();}
 function resume(){if(!job||!paused)return;paused=false;play();}
 function next(){job=queue.shift()||null;controls();if(job)play();}
 function play(){
  if(!job||paused)return;
  const active=job;const sentence=active.parts[active.at];const token=++generation;
  const utter=new SpeechSynthesisUtterance(sentence.text);
  utter.lang='ru-RU';utter.rate=rate;utter.volume=active.original.volume;utter.pitch=1;
  const voice=localStorage.getItem(voiceKey)?selected():(active.original.voice||selected());
  if(!voice){const old=job;cancel();send(old.original,'error',{error:'voice-unavailable'});const status=document.createElement('p');status.role='status';status.textContent='Русский голос недоступен в этом браузере.';(document.querySelector('dialog[open]')||document.body).append(status);return;}
  utter.voice=voice;
  utter.onstart=()=>{if(token===generation&&!active.started){active.started=true;send(active.original,'start');}};
  utter.onboundary=e=>{if(token===generation)send(active.original,'boundary',{charIndex:sentence.offset+e.charIndex,name:e.name});};
  utter.onend=()=>{if(token!==generation)return;if(++active.at<active.parts.length){play();return;}job=null;send(active.original,'end',{charIndex:active.original.text.length});if(!job)next();};
  utter.onerror=e=>{if(token!==generation)return;job=null;send(active.original,'error',{error:e.error});if(!job)next();};
  controls();originalSpeak(utter);
 }
 synth.getVoices();
 synth.speak=utter=>{const parts=pieces(utter.text);if(!parts.length)return;queue.push({original:utter,at:0,parts,started:false});if(!job)next();};
 synth.cancel=cancel;synth.pause=pause;synth.resume=resume;
 window.OgeSpeech={voices,selected,label,choose,pause,resume,cancel,setRate,read(text){cancel();synth.speak(new SpeechSynthesisUtterance(text));}};
 window.addEventListener('pagehide',cancel);
 window.addEventListener('storage',e=>{if(e.key===setting){rate=Number(e.newValue)||1.25;controls();}});
 const style=document.createElement('style');style.textContent='.oge-voice-controls:not([hidden]){position:fixed;bottom:10px;right:12px;z-index:2147483640;background:#fff;color:#21324a;border:1px solid #cbd6e3;border-radius:12px;padding:8px 12px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font:14px system-ui;box-shadow:0 2px 14px #18283d22}.oge-voice-controls label{display:flex;gap:5px;align-items:center}.oge-voice-controls input{width:90px}.oge-voice-controls button{font:inherit;cursor:pointer}.oge-voice-controls[hidden]{display:none!important}@media print{.oge-voice-controls{display:none!important}}';document.head.append(style);
})();
