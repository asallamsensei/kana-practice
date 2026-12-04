/* Turista en Japón: local progress, original JSON/MP3, no account required. */
(function(){'use strict';
const isExtra=document.documentElement.dataset.app==='vocabulario_extra',APP=isExtra?'vocabulario_extra':'turista',APP_NAME=isExtra?'Vocabulario extra':'Turista';
const guided=isExtra?{active:false,done:false,matches:()=>true,count:()=>{},paint:()=>{},checkCatalog:()=>{},lock:()=>{},init:async()=>true}:window.AsallamJourneyHooks.create('turista');
const KEYS=isExtra?{progress:'asallam_vocabulario_extra_progress_v1',prefs:'asallam_vocabulario_extra_preferences_v1',legacy:null}:{progress:'asallam_turista_progress_v2',prefs:'asallam_turista_preferences_v2',legacy:'saludosQuizStats_v1'};
const $=id=>document.getElementById(id), own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k), count=()=>({correct:0,wrong:0,skipped:0,streak:0,best:0}), safeInt=x=>Number.isSafeInteger(x)&&x>=0?x:0;
const defaultPrefs={activity:'quiz',mode:'mix',selected:[],groups:['fundamentos','conversacion'],catalogVersion:1,length:20,boards:5,autoAudio:true,effects:false,romaji:true,theme:'dark'};
const catalog=window.AsallamTuristaCatalog;
const state={items:[],blockInfo:[],groups:[],blocks:[],pool:[],prefs:{...defaultPrefs},prefsHadVersion:false,progress:null,storageBlocked:false,ready:false,loadToken:0,quiz:null,queue:[],lastId:'',session:count(),answered:0,boards:0,finished:false,match:[],first:null,matched:0,locked:false,timer:null,generation:0,audioToken:0,audio:null,audioTimer:null,audioButton:null,exploreQuery:'',reviewRun:null};
function notice(text){$('notice-text').textContent=text;$('notice').hidden=!text;}
function readRaw(key){try{return localStorage.getItem(key);}catch{notice('El navegador no permite guardar el avance. Puedes practicar en esta pestaña.');return null;}}
function persist(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{notice('No se pudo guardar el avance. Revisa el espacio o los permisos del navegador antes de cerrar esta pestaña.');return false;}}
function emptyProgress(){return {version:2,total:count(),byActivity:{quiz:count(),match:count()},byBlock:{},byMode:{},byItem:{},legacy:count(),legacyMigrated:true};}
function loadProgress(migrate=true){const raw=readRaw(KEYS.progress);state.storageBlocked=false;if(raw!==null){try{const p=JSON.parse(raw);window.AsallamProgress.validateValue(KEYS.progress,p);return p;}catch{state.storageBlocked=true;notice('El avance de '+APP_NAME+' guardado no es compatible. No lo sobrescribiremos: expórtalo desde Progreso antes de restablecerlo.');return emptyProgress();}}
 const p=emptyProgress(),old=migrate&&KEYS.legacy?readRaw(KEYS.legacy):null;if(old!==null){try{const data=JSON.parse(old);window.AsallamProgress.validateValue(KEYS.legacy,data);for(const x of Object.values(data)){p.legacy.correct+=safeInt(x.aciertos);p.legacy.wrong+=safeInt(x.errores);p.legacy.best=Math.max(p.legacy.best,safeInt(x.mejorRacha));}if(readRaw(KEYS.progress)===null)persist(KEYS.progress,p);else return loadProgress(false);}catch{notice('El historial antiguo no se pudo interpretar. Se conserva sin cambios; el registro nuevo comienza desde ahora.');}}return p;}
function loadPrefs(){const raw=readRaw(KEYS.prefs);if(raw){try{const p=JSON.parse(raw);window.AsallamProgress.validateValue(KEYS.prefs,p);state.prefsHadVersion=p.catalogVersion===1;state.prefs={...defaultPrefs,...p};}catch{notice('Se usarán los ajustes iniciales porque los guardados no son compatibles.');}}else{const theme=readRaw('asallam_ecosystem_theme');if(['light','dark'].includes(theme))state.prefs.theme=theme;}}
function savePrefs(){matchMusic?.cancel();if(guided.active)return;persist(KEYS.prefs,state.reviewRun?{...state.prefs,activity:state.reviewRun.returnActivity}:state.prefs);}
// Never save a tab snapshot: apply just this attempt to the newest valid copy.
function saveProgress(update,{reset=false,after}={}){
 if(typeof update!=='function'){state.progress=loadProgress(false);return;}
 const commit=()=>{const p=reset?emptyProgress():loadProgress(false);if(reset)state.storageBlocked=false;update(p);if(!state.storageBlocked)persist(KEYS.progress,p);state.progress=p;after?.();if(state.ready)renderStats();};
 // One lock for both apps because their review ledgers share older records.
 // Guided route bookkeeping stays synchronous for the final question/board check.
 const locks=typeof navigator!=='undefined'?navigator.locks:null;
 if(guided.active||!locks?.request){commit();return;}
 let entered=false;
 try{locks.request('asallam_turista_progress_transaction',()=>{entered=true;commit();}).catch(()=>{if(!entered)commit();else notice('No se pudo actualizar el avance. Revisa el almacenamiento del navegador.');});}catch{if(!entered)commit();}
}
function applyTheme(){document.documentElement.dataset.theme=state.prefs.theme;$('theme-toggle').setAttribute('aria-label','Cambiar a tema '+(state.prefs.theme==='dark'?'claro':'oscuro'));const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=state.prefs.theme==='dark'?'#10121b':'#f3f2ef';}
// Apply the meaning-only rule by source block, not by the characters in a word.
const vitalKanjiBlock='Kanjis Vitales para el Turista';
const isVitalKanji=item=>!isExtra&&item?.block===vitalKanjiBlock;
function normalizeData(data){
 const normalized=catalog.normalizeData(data);
 if(isExtra)return normalized;
 const items=normalized.items.map(item=>isVitalKanji(item)?{...item,isKanji:true,romaji:'',reading:'',audioType:'none',audio:null}:item);
 return {...normalized,items,rows:items};
}
function kanjiTag(){
 const tag=document.createElement('span');
 tag.className='vital-kanji-tag';
 tag.lang='es';
 tag.textContent='漢字 · KANJI';
 return tag;
}
function labelJapanese(node,value,isKanji){
 node.textContent=value;
 if(isKanji)node.append(kanjiTag());
}
function setQuizPrompt(item,field){
 const japanese=field==='jp',el=$('prompt'),tag=japanese&&isVitalKanji(item);
 labelJapanese(el,item[field],tag);
 el.className='prompt '+(japanese?'jp':'spanish')+(tag?' vital-kanji-prompt':'');
 el.lang=japanese?'ja':'es';
 $('listen').hidden=isVitalKanji(item);
}
function shuffle(arr){const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function reviewCandidates(){
 return state.pool.filter(item=>{
  const history=state.progress?.byItem?.[item.id];
  return history?.pending&&safeInt(history.wrong)>0;
 });
}
function reviewControls(){
 const available=state.ready&&!guided.active&&reviewCandidates().length>0;
 const button=$('review-errors'),summary=$('summary-review-errors');
 if(button){button.hidden=guided.active||(!available&&!state.reviewRun);button.textContent=state.reviewRun?'Salir del repaso':'Repasar mis errores';}
 if(summary)summary.hidden=!available;
}
function startErrorReview(){
 if(!state.ready||guided.active)return;
 const items=reviewCandidates();
 if(!items.length){reviewControls();notice('No tienes errores pendientes en la selección actual.');return;}
 const returnActivity=state.reviewRun?.returnActivity||state.prefs.activity;
 state.prefs.activity='quiz';
 state.reviewRun={items,returnActivity};
 notice('');
 startSession();
 $('prompt').focus({preventScroll:true});
}
function leaveErrorReview(){
 if(state.reviewRun)state.prefs.activity=state.reviewRun.returnActivity;
 state.reviewRun=null;startSession();
 if(state.prefs.activity==='quiz')$('prompt').focus({preventScroll:true});
}
function quizLength(){return state.reviewRun?.items.length??state.prefs.length;}
function selectedBlocks(){return state.blockInfo.filter(b=>state.prefs.groups.includes(b.group)&&state.prefs.selected.includes(b.id)).map(b=>b.id);}
function updateScope(){const selected=selectedBlocks();state.pool=!isExtra?state.items.filter(x=>guided.matches(x.id)&&selected.includes(x.block)):catalog.selectedPool(state.items,selected);$('scope-count').textContent=state.pool.length+' palabras y frases'+(isExtra?' distintas':'')+' · '+selected.length+(isExtra?' lecciones':' temas');document.querySelectorAll('[data-block]').forEach(el=>{el.checked=state.prefs.selected.includes(el.dataset.block);});document.querySelectorAll('[data-source-group]').forEach(el=>{el.checked=state.prefs.groups.includes(el.dataset.sourceGroup);});for(const group of state.groups){const count=group.blocks.filter(id=>state.prefs.selected.includes(id)).length;const el=$('group-count-'+group.id);if(el)el.textContent=count+' de '+group.blocks.length+' seleccionados';}$('all-blocks').setAttribute('aria-pressed',String(state.prefs.selected.length===state.blocks.length&&state.prefs.groups.length===state.groups.length));}
function changeSelection(){state.reviewRun=null;updateScope();savePrefs();startSession();}
function buildBlocks(){const list=$('block-list');list.replaceChildren();for(const block of state.blockInfo){const row=document.createElement('label');row.className='block-choice';const check=document.createElement('input');check.type='checkbox';check.dataset.block=block.id;check.checked=state.prefs.selected.includes(block.id);check.addEventListener('change',()=>{state.prefs.selected=state.prefs.selected.filter(id=>id!==block.id);if(check.checked)state.prefs.selected.push(block.id);changeSelection();});const text=document.createElement('span');text.textContent=block.label;row.append(check,text);list.append(row);}}
function syncControls(){document.querySelectorAll('[data-activity]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.activity===state.prefs.activity)));document.querySelectorAll('[data-mode]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.mode===state.prefs.mode)));$('session-length').value=state.prefs.length;$('board-length').value=state.prefs.boards;$('auto-audio').checked=state.prefs.autoAudio;$('show-romaji').checked=state.prefs.romaji;$('sound-effects').checked=state.prefs.effects;$('mode-settings').hidden=state.prefs.activity!=='quiz';$('length-settings').hidden=state.prefs.activity!=='quiz'||!!state.reviewRun;$('board-settings').hidden=state.prefs.activity!=='match';applyTheme();}
const audioQueue=[];let activeAudio=null;
const matchMusic=window.MatchMusic?.create({isBusy:()=>Boolean(activeAudio||audioQueue.length)});
const MATCH_MIN_MS=500,MATCH_TONE_GAIN=1.45;
const MATCH_NOTES=[261.6256,293.6648,329.6276,349.2282,391.9954,440,493.8833];
const activeMatchTones=new Set();
let audioCtx=null,matchToneBus=null,matchToneStep=0,matchPronunciations=Promise.resolve(),matchSpeaking=false,matchFinishRequested=false,matchAdvanceTimer=null;
function markJob(job,on){if(!job?.button)return;if(on)state.audioButton=job.button;else if(state.audioButton===job.button)state.audioButton=null;job.button.classList.toggle('playing',on);job.button.setAttribute('aria-pressed',String(on));}
function releaseMedia(job){
 if(!job?.media)return;
 const a=job.media;job.media=null;
 a.onplaying=a.onended=a.onerror=null;
 try{a.pause();a.removeAttribute('src');a.load();}catch{}
 if(state.audio===a)state.audio=null;
}
function releaseSpeech(job,cancel=false){
 job.voiceCleanup?.();
 if(!job?.utterance)return;
 const u=job.utterance;job.utterance=null;
 u.onstart=u.onend=u.onerror=null;
 if(cancel){try{window.speechSynthesis?.cancel();}catch{}}
}
function settleAudio(job,cancel=false){
 clearTimeout(job.timer);releaseMedia(job);releaseSpeech(job,cancel);
 markJob(job,false);job.resolve();
}
function stopAudio(){
 state.audioToken++;
 for(const job of audioQueue.splice(0))job.resolve();
 const job=activeAudio;activeAudio=null;
 if(job)settleAudio(job,true);
}
function cancelTransient(){
 state.generation++;clearTimeout(state.timer);state.timer=null;
 clearTimeout(matchAdvanceTimer);matchAdvanceTimer=null;
 state.first=null;state.locked=false;
 matchPronunciations=Promise.resolve();matchSpeaking=false;matchFinishRequested=false;
 matchMusic?.cancel();stopAudio();
 for(const stop of [...activeMatchTones])stop();
}
function audioPath(item){if(isVitalKanji(item))return null;if(item.audioType==='tts'||item.source==='easy_japanese')return null;if(item.audio)return item.audio;if(!item.romaji)return null;const aliases={'Japan reeru pasu':'japan reeru pasu','eigo ga hanasemasu ka?':'eigo ga hanasemasu ka'};return 'data/audios/turista/'+encodeURIComponent(aliases[item.romaji]||item.romaji)+'.mp3';}
function finishAudio(job,cancel=false){if(activeAudio!==job)return;activeAudio=null;settleAudio(job,cancel);drainAudio();}
const kanaSpeech=/^[ぁ-ゖァ-ヺー々・。、！？!?\s]+$/u;
function speechText(item){
 if(!isExtra)return item.jp.replace(/[～〜]/g,'').trim();
 if(item.wordType==='partícula'&&['は','へ','を'].includes(item.jp))return {'は':'わ','へ':'え','を':'お'}[item.jp];
 const reading=item.readingKana?.trim();
 if(reading&&kanaSpeech.test(reading))return reading;
 const kana=item.jp.replace(/[～〜]/g,'').trim();
 return kanaSpeech.test(kana)?kana:'';
}
function speakFallback(item,job){
 if(activeAudio!==job)return;
 const synth=window.speechSynthesis;
 if(!synth||!window.SpeechSynthesisUtterance){notice('La voz japonesa no está disponible en este dispositivo. Puedes consultar el romaji.');finishAudio(job);return;}
 const text=speechText(item);
 if(!text){notice('No se pudo cargar la lectura de esta ficha. Recarga la página o consulta el romaji.');finishAudio(job);return;}
 const pickVoice=()=>{
  const list=synth.getVoices?.()||[];
  return list.find(v=>/^ja[-_]JP$/i.test(v.lang))||list.find(v=>/^ja(?:[-_]|$)/i.test(v.lang));
 };
 const start=voice=>{
  if(activeAudio!==job)return;
  job.voiceCleanup?.();
  if(!voice){notice('No se encontró una voz japonesa en este dispositivo. Puedes consultar el romaji.');finishAudio(job);return;}
  try{
   const u=new window.SpeechSynthesisUtterance(text);job.utterance=u;
   u.lang='ja-JP';u.voice=voice;u.rate=.85;
   u.onstart=()=>{if(activeAudio!==job)return;clearTimeout(job.timer);job.timer=setTimeout(()=>finishAudio(job,true),30000);markJob(job,true);};
   u.onend=()=>finishAudio(job);
   u.onerror=()=>{if(activeAudio!==job)return;notice('No se pudo reproducir la voz japonesa. Toca Escuchar para intentarlo de nuevo.');finishAudio(job);};
   job.timer=setTimeout(()=>finishAudio(job,true),4500);synth.speak(u);
  }catch{if(activeAudio===job){notice('No se pudo iniciar la pronunciación japonesa.');finishAudio(job,true);}}
 };
 const voice=pickVoice();
 if(voice){start(voice);return;}
 const onVoicesChanged=()=>{const next=pickVoice();if(next)start(next);};
 const wait=setTimeout(()=>start(pickVoice()),1000);
 job.voiceCleanup=()=>{clearTimeout(wait);synth.removeEventListener?.('voiceschanged',onVoicesChanged);job.voiceCleanup=null;};
 synth.addEventListener?.('voiceschanged',onVoicesChanged);
}
function drainAudio(){
 if(activeAudio)return;
 while(audioQueue.length&&audioQueue[0].generation!==state.generation)audioQueue.shift().resolve();
 const job=audioQueue.shift();if(!job)return;activeAudio=job;
 const src=audioPath(job.item);if(!src){speakFallback(job.item,job);return;}
 let a;
 const fail=err=>{
  if(activeAudio!==job||job.media!==a)return;
  clearTimeout(job.timer);releaseMedia(job);markJob(job,false);
  if(err?.name==='NotAllowedError'){notice('El navegador bloqueó el audio automático. Toca Escuchar para activarlo.');finishAudio(job);}
  else speakFallback(job.item,job);
 };
 try{
  a=new window.Audio();job.media=a;state.audio=a;a.preload='none';
  const started=()=>{
   if(activeAudio!==job||job.media!==a)return;
   clearTimeout(job.timer);job.timer=setTimeout(fail,Math.min(60000,Math.max(15000,(a.duration||0)*1000+5000)));markJob(job,true);
  };
  a.onplaying=started;a.onerror=()=>fail();a.onended=()=>{if(job.media===a)finishAudio(job);};
  job.timer=setTimeout(fail,10000);a.src=src;
  Promise.resolve(a.play()).then(started,fail);
 }catch(e){if(a)fail(e);else speakFallback(job.item,job);}
}
function playItem(item,button,automatic=false){
 if(!item||isVitalKanji(item))return Promise.resolve();
 return new Promise(resolve=>{
  audioQueue.push({item,button:button||(state.prefs.activity==='quiz'?$('listen'):null),automatic,generation:state.generation,resolve});
  drainAudio();
 });
}
function playMatchTone(complete){
 const index=matchToneStep++;
 const C=window.AudioContext||window.webkitAudioContext;
 if(!C||window.MatchMusic?.isEnabled?.()===false)return Promise.resolve();
 return new Promise(resolve=>{
  const nodes=[];let timer,settled=false;
  const release=()=>{
   if(settled)return;settled=true;clearTimeout(timer);activeMatchTones.delete(release);
   for(const [o,g] of nodes){o.onended=null;try{o.stop();}catch{}try{o.disconnect();g.disconnect();}catch{}}
   resolve();
  };
  try{
   audioCtx??=new C();
   if(audioCtx.state==='suspended')Promise.resolve(audioCtx.resume()).catch(release);
   if(!matchToneBus&&audioCtx.createDynamicsCompressor){
    matchToneBus=audioCtx.createDynamicsCompressor();matchToneBus.threshold.value=-8;matchToneBus.connect(audioCtx.destination);
   }
   const now=audioCtx.currentTime+.015,out=matchToneBus||audioCtx.destination;
   const tone=(hz,offset,duration,gain,end=false)=>{
    const o=audioCtx.createOscillator(),g=audioCtx.createGain(),when=now+offset;nodes.push([o,g]);
    o.type='sine';o.frequency.setValueAtTime(hz,when);
    g.gain.setValueAtTime(0,when);g.gain.linearRampToValueAtTime(gain*MATCH_TONE_GAIN,when+.012);
    g.gain.exponentialRampToValueAtTime(.0001,when+duration);o.connect(g);g.connect(out);
    o.onended=end?release:()=>{o.disconnect();g.disconnect();};
    o.start(when);o.stop(when+duration+.025);
   };
   activeMatchTones.add(release);timer=setTimeout(release,2200);
   tone(MATCH_NOTES[index%MATCH_NOTES.length],0,.23,.23,!complete);
   if(complete){
    [0,2,4].forEach((n,i)=>tone(MATCH_NOTES[n]*2,.30+i*.11,.18,.18));
    [0,2,4].forEach((n,i)=>tone(MATCH_NOTES[n]*2,.67,.55,.11,i===2));
   }
  }catch{release();}
 });
}
function queueMatchSound(item,complete,atLimit){
 const generation=state.generation,earliest=Date.now()+MATCH_MIN_MS,cue=playMatchTone(complete);
 const sameBoard=()=>generation===state.generation&&!state.finished&&state.prefs.activity==='match';
 matchSpeaking=true;
 const task=matchPronunciations.then(async()=>{
  await cue;
  if(sameBoard()&&state.prefs.autoAudio&&!isVitalKanji(item))await playItem(item,null,true);
 }).catch(()=>{});
 matchPronunciations=task;
 task.then(()=>{
  if(!sameBoard()||matchPronunciations!==task)return;
  matchSpeaking=false;
  const advance=()=>{
   matchAdvanceTimer=null;
   if(!sameBoard()||matchPronunciations!==task)return;
   if(matchFinishRequested||atLimit){finishSession();return;}
   if(complete){
    const focusBoard=document.activeElement===document.body||$('match-board').contains(document.activeElement);
    buildBoard();
    if(focusBoard&&!state.finished)$('match-board').querySelector('button')?.focus({preventScroll:true});
   }
  };
  if(complete||atLimit)matchAdvanceTimer=setTimeout(advance,Math.max(0,earliest-Date.now()));
  else if(matchFinishRequested)advance();
 });
}
function effect(ok){if(!state.prefs.effects)return;try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;audioCtx=audioCtx||new C();if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.connect(gain);gain.connect(audioCtx.destination);osc.frequency.value=ok?750:240;gain.gain.setValueAtTime(.055,audioCtx.currentTime);osc.start();osc.stop(audioCtx.currentTime+.12);}catch{}}
function bump(c,result){c[result]=safeInt(c[result])+1;c.streak=result==='correct'?safeInt(c.streak)+1:0;c.best=Math.max(safeInt(c.best),c.streak);}
const reviewPurposes={jp_es:'Japonés → significado',es_jp:'Español → japonés',dict_es:'Audio → significado',dict_jp:'Audio → japonés',kanji_mc:'Kanji → significado',match:'Emparejar'};
function record(item,result,mode){
 const act=state.prefs.activity;
 bump(state.session,result);renderStats();
 saveProgress(p=>{
  bump(p.total,result);p.byActivity[act]=p.byActivity[act]||count();bump(p.byActivity[act],result);
  p.byBlock[item.block]=p.byBlock[item.block]||count();bump(p.byBlock[item.block],result);p.byMode[mode]=p.byMode[mode]||count();bump(p.byMode[mode],result);
  const x=p.byItem[item.id]||(p.byItem[item.id]={...count(),seen:0,pending:false});bump(x,result);x.seen++;x.pending=result!=='correct';
 },{after:()=>{const reviewSaved=window.AsallamReviews?.record(APP,item.id,reviewPurposes[mode]||mode,result);if(reviewSaved)guided.count(result,act==='match');}});
}
function renderStats(){reviewControls();const s=state.session,total=s.correct+s.wrong;$('stat-correct').textContent=s.correct;$('stat-wrong').textContent=s.wrong;$('stat-accuracy').textContent=total?Math.round(s.correct/total*100)+'%':'—';$('stat-streak').textContent=s.streak;$('session-detail').textContent='Esta sesión · '+s.skipped+' sin responder';const history=window.AsallamReviews?.summary(APP);$('history-summary').textContent=history?history.reviews+' repasos registrados · '+history.correct+' aciertos · '+history.wrong+' errores · '+history.skipped+' sin responder':'Historial de repasos no disponible.';$('legacy-summary').textContent='Abrir o escuchar en Explorar no cuenta como práctica. Se conservan los registros anteriores compatibles.';}
function progressBar(done,max){$('session-progress').hidden=!max;const p=$('session-progress');p.setAttribute('aria-valuemax',String(max||1));p.setAttribute('aria-valuenow',String(Math.min(done,max||1)));$('progress-fill').style.width=(max?Math.min(100,done/max*100):0)+'%';guided.paint();}
function startSession(){if(!state.ready)return;matchMusic?.reset();if(guided.active){state.prefs.activity=guided.step.activity;state.prefs.mode=guided.step.mode;state.prefs.length=0;state.prefs.boards=0;state.prefs.selected=state.blocks.slice();state.prefs.groups=['fundamentos'];updateScope();}cancelTransient();state.quiz=null;state.match=[];$('match-board').replaceChildren();$('answer-options').replaceChildren();$('empty-selection').hidden=true;state.finished=false;state.session=count();state.answered=0;state.boards=0;state.queue=state.reviewRun?shuffle(state.reviewRun.items):[];state.lastId='';$('summary-view').hidden=true;$('explore-view').hidden=state.prefs.activity!=='explore';$('session-stats').hidden=state.prefs.activity==='explore';$('session-caption').hidden=state.prefs.activity==='explore';$('quiz-view').hidden=state.prefs.activity!=='quiz';$('match-view').hidden=state.prefs.activity!=='match';$('end-session').hidden=state.prefs.activity==='explore';syncControls();renderStats();if(state.prefs.activity==='explore'){state.quiz=null;$('exercise-badge').textContent='Explorar';$('round-count').textContent='';progressBar(0,0);renderExplore();}else if(!state.pool.length){state.quiz=null;$('quiz-view').hidden=true;$('match-view').hidden=true;$('empty-selection').hidden=false;$('end-session').hidden=true;$('exercise-badge').textContent='Tu selección';$('round-count').textContent='';progressBar(0,0);}else if(state.prefs.activity==='match')buildBoard();else nextQuestion();}
function nextItem(){if(state.reviewRun)return state.queue.pop();if(!state.queue.length){state.queue=shuffle(state.pool);if(state.queue.length>1&&state.queue[state.queue.length-1].id===state.lastId)[state.queue[0],state.queue[state.queue.length-1]]=[state.queue[state.queue.length-1],state.queue[0]];}const item=state.queue.pop();state.lastId=item?.id||'';return item;}
function nextQuestion(){cancelTransient();if(guided.done||(quizLength()&&state.answered>=quizLength())){finishSession();return;}const item=nextItem();if(!item){notice('Selecciona un tema con palabras para continuar.');return;}const mode=state.prefs.mode==='mix'?(Math.random()<.5?'jp_es':'es_jp'):state.prefs.mode,field=mode==='jp_es'?'es':'jp',questionField=mode==='jp_es'?'jp':'es';const validAnswers=new Set(state.pool.filter(x=>x[questionField]===item[questionField]||catalog.conflicts(item,x)).map(x=>x[field]));const candidates=shuffle(state.pool.filter(x=>!item.isKanji||x.isKanji));const options=[item[field]];for(const x of candidates){if(!validAnswers.has(x[field])&&!options.includes(x[field]))options.push(x[field]);if(options.length===3)break;}state.quiz={item,mode,field,options:shuffle(options),answered:false};$('exercise-badge').textContent=state.reviewRun?'Repaso de errores':isExtra?'Vocabulario extra':item.isKanji?'Kanji · Viaje':'Viaje';$('round-count').textContent='Pregunta '+(state.answered+1)+(quizLength()?' de '+quizLength():'');progressBar(state.answered,quizLength());setQuizPrompt(item,questionField);$('question-label').textContent=mode==='jp_es'?'Elige el significado':'Elige la expresión japonesa';for(const id of ['reveal-jp','reveal-romaji','reveal-es'])$(id).hidden=true;$('answer-status').textContent='';$('next').disabled=true;$('skip').disabled=false;const root=$('answer-options');root.replaceChildren();state.quiz.options.forEach((text,index)=>{const b=document.createElement('button');b.className='option-button'+(mode==='es_jp'?' jp':'');b.type='button';b.lang=mode==='es_jp'?'ja':'es';b.dataset.index=index;const key=document.createElement('span');key.className='option-key';key.textContent='ABC'[index];key.setAttribute('aria-hidden','true');const label=document.createElement('span');labelJapanese(label,text,mode==='es_jp'&&isVitalKanji(item));b.append(key,label);const generation=state.generation;b.addEventListener('click',()=>{if(generation===state.generation)answer(index);});root.append(b);});}
function variantDescription(item){const variants=item.variants||[item];return [...new Set(variants.map(v=>v.es+(v.natural&&v.natural!==v.es?' · '+v.natural:'')))].join(' / ');}
function reveal(){const q=state.quiz;if(!q)return;const item=q.item;setQuizPrompt(item,'jp');$('reveal-jp').hidden=true;$('reveal-romaji').textContent=isVitalKanji(item)?'':(item.readings||[item.reading]).join(' / ');$('reveal-romaji').hidden=isVitalKanji(item)||!state.prefs.romaji||!item.reading;$('reveal-es').textContent=variantDescription(item);$('reveal-es').hidden=false;}
function answer(index){const q=state.quiz;if(!state.ready||state.prefs.activity!=='quiz'||state.finished||!q||q.answered)return;if(index!==null&&(!Number.isInteger(index)||index<0||index>=q.options.length))return;q.answered=true;const result=index===null?'skipped':q.options[index]===q.item[q.field]?'correct':'wrong';state.answered++;const buttons=$('answer-options').querySelectorAll('button');buttons.forEach((b,i)=>{b.disabled=true;const ok=q.options[i]===q.item[q.field];b.classList.add(ok?'is-correct':'is-wrong');const mark=document.createElement('span');mark.className='answer-mark';mark.textContent=ok?'✓':'×';mark.setAttribute('aria-hidden','true');b.append(mark);});$('skip').disabled=true;$('next').disabled=false;reveal();$('answer-status').textContent=result==='correct'?'Correcto.':result==='wrong'?'Respuesta incorrecta. La correcta está marcada en verde.':'Respuesta mostrada. Se guardó como sin responder.';record(q.item,result,q.mode);progressBar(state.answered,quizLength());if(result==='correct')matchMusic?.correct(q);else if(result==='wrong')effect(false);if(state.prefs.autoAudio)playItem(q.item,null,true);}
function next(){if(state.prefs.activity!=='quiz'||state.finished||!state.quiz?.answered)return;matchMusic?.cancel();nextQuestion();}
function buildBoard(){cancelTransient();matchToneStep=0;if(guided.done||(state.prefs.boards&&state.boards>=state.prefs.boards)){finishSession();return;}const chosen=[],jps=new Set(),ess=new Set();for(const x of shuffle(state.pool)){if(jps.has(x.jp)||ess.has(x.es)||chosen.some(y=>catalog.conflicts(x,y)))continue;chosen.push(x);jps.add(x.jp);ess.add(x.es);if(chosen.length===3)break;}if(!chosen.length){notice('Selecciona algún tema o lección para emparejar.');return;}state.matched=0;state.match=shuffle(chosen.flatMap((item,pair)=>[{item,pair,type:'jp',matched:false},{item,pair,type:'es',matched:false}]));$('match-next').hidden=true;$('match-message').textContent='';$('pair-count').textContent='0 / '+chosen.length+' parejas';$('exercise-badge').textContent='Parejas';$('round-count').textContent='Tablero '+(state.boards+1)+(state.prefs.boards?' de '+state.prefs.boards:'');progressBar(state.boards,state.prefs.boards);const board=$('match-board');board.replaceChildren();state.match.forEach((card,index)=>{const b=document.createElement('button');b.className='match-tile'+(card.type==='jp'?' jp':'');b.lang=card.type==='jp'?'ja':'es';b.type='button';labelJapanese(b,card.item[card.type],card.type==='jp'&&isVitalKanji(card.item));b.dataset.index=index;const generation=state.generation;b.addEventListener('click',()=>{if(generation===state.generation)selectMatch(index);});board.append(b);});}
function selectMatch(index){if(guided.done){finishSession();return;}if(!state.ready||state.finished||state.prefs.activity!=='match'||state.locked)return;const card=state.match[index];if(!card||card.matched||state.first===index)return;const buttons=$('match-board').querySelectorAll('button'),button=buttons[index];button.classList.add('is-selected');if(state.first===null){state.first=index;return;}const firstIndex=state.first,first=state.match[firstIndex],firstButton=buttons[firstIndex];if(first.type===card.type){firstButton.classList.remove('is-selected');state.first=index;return;}if(first.pair===card.pair&&first.type!==card.type){first.matched=card.matched=true;firstButton.disabled=button.disabled=true;firstButton.classList.remove('is-selected');button.classList.remove('is-selected');firstButton.classList.add('is-matched');button.classList.add('is-matched');state.first=null;state.matched++;record(card.item,'correct','match');$('match-message').textContent=!isVitalKanji(card.item)&&state.prefs.romaji&&card.item.reading?card.item.reading:'';$('pair-count').textContent=state.matched+' / '+state.match.length/2+' parejas';const complete=state.matched===state.match.length/2;
if(complete){state.boards++;progressBar(state.boards,state.prefs.boards);$('match-message').textContent='Tablero completo.';}
const atLimit=guided.done||Boolean(complete&&state.prefs.boards&&state.boards>=state.prefs.boards);
state.locked=complete||atLimit;queueMatchSound(card.item,complete,atLimit);
return;}state.locked=true;firstButton.classList.add('is-wrong');button.classList.add('is-wrong');record(first.type==='jp'?first.item:card.item,'wrong','match');effect(false);$('match-message').textContent='Prueba otra pareja.';const generation=state.generation;state.timer=setTimeout(()=>{if(generation!==state.generation)return;firstButton.classList.remove('is-selected','is-wrong');button.classList.remove('is-selected','is-wrong');state.first=null;state.locked=false;state.timer=null;},650);}
function finishSession(){if(state.finished||state.prefs.activity==='explore')return;if(state.prefs.activity==='match'&&(matchSpeaking||matchAdvanceTimer!==null)){matchFinishRequested=true;state.locked=true;return;}cancelTransient();state.finished=true;$('quiz-view').hidden=true;$('match-view').hidden=true;$('summary-view').hidden=false;$('end-session').hidden=true;const s=state.session,total=s.correct+s.wrong;$('summary-title').textContent=guided.active?(guided.done?"Actividad de la ruta completada.":"Actividad sin completar; puedes continuar desde el mapa."):('Sesión completada');$('summary-correct').textContent=s.correct;$('summary-accuracy').textContent=total?Math.round(s.correct/total*100)+'%':'—';$('summary-best').textContent=s.best;$('summary-copy').textContent=state.prefs.activity==='match'?state.boards+' tableros completados · '+s.wrong+' intentos incorrectos':state.answered+' preguntas · '+s.wrong+' errores · '+s.skipped+' sin responder';$('summary-title').focus();}
function searchKey(text){return String(text||'').normalize('NFKC').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().replace(/\s+/g,' ').trim();}
function exploreItems(){const query=searchKey(state.exploreQuery);return state.pool.filter(item=>!query||searchKey([item.jp,item.es,item.reading,item.romaji,item.block,variantDescription(item),(item.readings||[]).join(' ')].join(' ')).includes(query));}
function renderExplore(){if(state.prefs.activity!=='explore'||!state.ready)return;const items=exploreItems(),list=$('explore-list');list.replaceChildren();$('explore-count').textContent=items.length+' de '+state.pool.length+' palabras y frases';if(!items.length){const empty=document.createElement('p');empty.className='small-note';empty.textContent='No hay coincidencias en los temas seleccionados.';list.append(empty);return;}for(const item of items){const card=document.createElement('article');card.className='tourist-explore-card';const topic=document.createElement('p');topic.className='topic';topic.textContent=(item.labels||[item.block]).join(' · ');const jp=document.createElement('h3');jp.className='jp';jp.lang='ja';labelJapanese(jp,item.jp,isVitalKanji(item));card.append(topic,jp);if(!isVitalKanji(item)&&item.reading){const reading=document.createElement('p');reading.className='reading';reading.textContent=(item.readings||[item.reading]).join(' / ');if(item.isKanji)reading.lang='ja';card.append(reading);}const translation=document.createElement('p');translation.className='translation';translation.lang='es';translation.textContent=variantDescription(item);card.append(translation);if(!isVitalKanji(item)){const listen=document.createElement('button');listen.type='button';listen.className='button small';listen.textContent='Escuchar';listen.setAttribute('aria-label','Escuchar '+item.jp);listen.setAttribute('aria-pressed','false');listen.addEventListener('click',()=>playItem(item,listen));card.append(listen);}const history=document.createElement('div');if(isExtra){const meta=document.createElement('p');meta.className='small-note';const variants=item.variants||[item];meta.textContent=[...new Set(variants.map(v=>[v.wordType,v.baseForm?'Base: '+v.baseForm:'',v.usageNote||''].filter(Boolean).join(' · ')))].filter(Boolean).join(' / ');if(meta.textContent)card.append(meta);}const sourceIds=[...new Set(item.sourceIds||[item.id])];history.innerHTML=sourceIds.map(id=>{const source=(item.variants||[item]).find(v=>v.id===id)||item;return (sourceIds.length>1?'<strong>'+(source.group==='conversacion'?'Conversación':'Fundamentos')+'</strong>':'')+(window.AsallamReviews?.render(APP,id)||'');}).join('');card.append(history);list.append(card);}}
function setActivity(activity){if(!['quiz','match','explore'].includes(activity)||activity===state.prefs.activity)return;state.reviewRun=null;state.prefs.activity=activity;savePrefs();startSession();}
function setMode(mode){if(!['jp_es','es_jp','mix'].includes(mode)||mode===state.prefs.mode)return;state.prefs.mode=mode;savePrefs();startSession();}
function resetProgress(){if(!window.confirm('¿Borrar el progreso de '+APP_NAME+' en este navegador? No afecta a las otras herramientas. Puedes exportarlo primero desde Progreso.'))return;state.reviewRun=null;saveProgress(()=>{},{reset:true,after:()=>{window.AsallamReviews?.clear(APP);notice('Progreso de '+APP_NAME+' restablecido.');}});startSession();}
async function load(){const token=++state.loadToken;const extraReadings=isExtra?fetch('data/vocabulario-extra-lecturas.json?v=lecturas-20261204').then(r=>r.ok?r.json():null).catch(()=>null):Promise.resolve(null);$('retry-load').hidden=true;$('load-text').textContent='Preparando '+APP_NAME+'…';try{const response=await fetch(isExtra?'data/vocabulario_extra.json':'data/turista.json?v=lecturas-20261204');if(!response.ok)throw Error('No se pudo descargar el vocabulario.');const raw=await response.json(),data=isExtra?catalog.normalizeEasy(raw):normalizeData(raw),readings=await extraReadings;if(token!==state.loadToken)return;state.items=isExtra&&readings?data.items.map(item=>{const value=readings[item.id.slice('easy_japanese:'.length)+'|'+item.romaji];return typeof value==='string'&&kanaSpeech.test(value)?{...item,readingKana:value}:item;}):data.items;state.blockInfo=isExtra?data.blocks:data.blocks.map(id=>({id,label:id,group:'fundamentos'}));state.blocks=state.blockInfo.map(b=>b.id);state.groups=[{id:isExtra?'conversacion':'fundamentos',label:APP_NAME,blocks:state.blocks.slice()}];window.AsallamReviews?.registerCatalog(APP,[...new Set(state.items.map(i=>i.id))]);const hadOtherBlocks=state.prefs.selected.some(x=>!state.blocks.includes(x));state.prefs.selected=state.prefs.selected.filter(x=>state.blocks.includes(x));if(!state.prefsHadVersion||(!isExtra&&hadOtherBlocks&&!state.prefs.selected.length)){state.prefs.selected=state.prefs.selected.length?state.prefs.selected:state.blocks.slice();state.prefs.catalogVersion=1;state.prefsHadVersion=true;}state.prefs.groups=[state.groups[0].id];buildBlocks();updateScope();savePrefs();guided.checkCatalog(state.items.map(i=>i.id));state.ready=true;$('load-status').hidden=true;$('practice').hidden=false;startSession();guided.lock();}catch(e){if(token!==state.loadToken)return;$('load-text').textContent='No se pudo cargar el vocabulario. Comprueba tu conexión y vuelve a intentarlo. Tu historial se conserva.';$('retry-load').hidden=false;}}
function bind(){$('explore-search').addEventListener('input',e=>{state.exploreQuery=e.target.value;stopAudio();renderExplore();});document.querySelectorAll('[data-activity]').forEach(b=>b.addEventListener('click',()=>setActivity(b.dataset.activity)));document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));$('all-blocks').addEventListener('click',()=>{state.reviewRun=null;state.prefs.selected=state.blocks.slice();state.prefs.groups=state.groups.map(g=>g.id);updateScope();savePrefs();startSession();});$('no-blocks').addEventListener('click',()=>{state.prefs.selected=[];changeSelection();});$('session-length').addEventListener('change',e=>{const n=Number(e.target.value);if(![0,10,20,40].includes(n))return;state.prefs.length=n;savePrefs();startSession();});$('board-length').addEventListener('change',e=>{const n=Number(e.target.value);if(![0,5,10,20].includes(n))return;state.prefs.boards=n;savePrefs();startSession();});for(const [id,key] of [['auto-audio','autoAudio'],['show-romaji','romaji'],['sound-effects','effects']])$(id).addEventListener('change',e=>{state.prefs[key]=e.target.checked;savePrefs();if(key==='romaji'&&state.quiz?.answered)reveal();});$('theme-toggle').addEventListener('click',()=>{state.prefs.theme=state.prefs.theme==='dark'?'light':'dark';applyTheme();savePrefs();});$('listen').addEventListener('click',()=>playItem(state.quiz?.item));$('skip').addEventListener('click',()=>answer(null));$('next').addEventListener('click',next);$('match-next').addEventListener('click',buildBoard);$('restart').addEventListener('click',leaveErrorReview);$('review-errors')?.addEventListener('click',()=>state.reviewRun?leaveErrorReview():startErrorReview());$('summary-review-errors')?.addEventListener('click',startErrorReview);$('end-session').addEventListener('click',()=>{cancelTransient();finishSession();});$('match-finish').addEventListener('click',()=>{cancelTransient();finishSession();});$('reset-progress').addEventListener('click',resetProgress);$('dismiss-notice').addEventListener('click',()=>notice(''));$('retry-load').addEventListener('click',load);document.addEventListener('keydown',e=>{if(!state.ready||state.finished||state.prefs.activity!=='quiz'||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;const tag=e.target?.tagName?.toLowerCase();if(['input','select','textarea','button','summary','a'].includes(tag)||e.target?.isContentEditable)return;const k=e.key.toLowerCase(),index='abc'.indexOf(k)>=0?'abc'.indexOf(k):['1','2','3'].includes(k)?Number(k)-1:-1;if(index>=0){e.preventDefault();answer(index);}else if(k==='enter'){e.preventDefault();state.quiz?.answered?next():answer(null);}});window.addEventListener('pagehide',cancelTransient);window.addEventListener('storage',e=>{
 if(e.storageArea&&e.storageArea!==localStorage)return;
 const cleared=e.key===null,progressChanged=cleared||e.key===KEYS.progress,historyChanged=cleared||e.key==='asallam_reviews_v1_'+APP||(isExtra&&e.key==='asallam_reviews_v1_turista');
 if(progressChanged)state.progress=loadProgress(false);
 if(state.ready&&(progressChanged||historyChanged)){
  renderStats();
  if(historyChanged&&state.prefs.activity==='explore'&&!state.audioButton)renderExplore();
 }
 if(!guided.active&&(cleared||e.key===KEYS.prefs)){
  // Update only non-structural preferences. The current round still owns its
  // activity, mode, size and selection even if another tab changes its own.
  const raw=readRaw(KEYS.prefs);let incoming=defaultPrefs;
  if(raw!==null){try{const parsed=JSON.parse(raw);window.AsallamProgress.validateValue(KEYS.prefs,parsed);incoming={...defaultPrefs,...parsed};}catch{return;}}
  const changedRomaji=state.prefs.romaji!==incoming.romaji;
  for(const k of ['theme','autoAudio','effects','romaji'])state.prefs[k]=incoming[k];
  if(state.ready){syncControls();if(changedRomaji&&state.quiz?.answered&&!state.finished&&state.prefs.activity==='quiz')reveal();}
 }
});}

state.progress=loadProgress();loadPrefs();applyTheme();bind();const mobileQuery=window.matchMedia?.('(max-width: 900px)');if(mobileQuery?.matches)$('settings').open=false;mobileQuery?.addEventListener?.('change',e=>{if(!e.matches)$('settings').open=true;});
window.TuristaApp={APP,isExtra,state,KEYS,normalizeData,answer,next,nextQuestion,startSession,finishSession,setActivity,setMode,selectMatch,buildBoard,playItem,audioPath,stopAudio,resetProgress,loadProgress,saveProgress,updateScope,renderExplore,exploreItems,searchKey,selectedBlocks,changeSelection,variantDescription,speechText};if(isExtra)window.VocabularioExtraApp=window.TuristaApp;
(async()=>{if(await guided.init())load();})();
})();




