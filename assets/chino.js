/* Chino: original catalog, fresh per-entry reviews. Exploring/listening never records. */
(function(root){'use strict';
const SETTINGS_KEY='asallam_chino_settings_v1';
const defaults={direction:'mixed',length:10,autoAudio:true,rate:1,theme:'dark'};
function settingsValid(v){return v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>Object.hasOwn(defaults,k))&&(!Object.hasOwn(v,'direction')||['mixed','zh_es','es_zh'].includes(v.direction))&&(!Object.hasOwn(v,'length')||[0,10,20,40].includes(v.length))&&(!Object.hasOwn(v,'autoAudio')||typeof v.autoAudio==='boolean')&&(!Object.hasOwn(v,'rate')||[.7,.85,1].includes(v.rate))&&(!Object.hasOwn(v,'theme')||['dark','light'].includes(v.theme));}
// Preserve pre-existing review records for the two corrected entries.
const legacyReviewIds={
  '氣||qì||aire, energía (chino tradicional)':'気||qì||aire, energía (chino tradicional)',
  '珍珠||zhēnzhū||perla':'珍贝||zhēnbèi||perla'
};
function audioPath(pinyin){
 const key=pinyin.trim().toLowerCase().normalize('NFC').replace(/\s+/g,'_');
 return 'data/audios/chino/vocabulario/'+encodeURIComponent(key).replace(/'/g,'%27')+'.mp3';
}
function normalize(raw){if(!Array.isArray(raw)||!raw.length)throw Error('Catálogo vacío o incompatible.');const map=new Map();for(const row of raw){if(!row||['hanzi','pinyin','es'].some(k=>typeof row[k]!=='string'||!row[k].trim()))throw Error('Hay una entrada incompleta en el catálogo.');const item={hanzi:row.hanzi.trim(),pinyin:row.pinyin.trim(),es:row.es.trim()};const key=[item.hanzi,item.pinyin,item.es].join('||');item.id=legacyReviewIds[key]||key;if(!map.has(item.id))map.set(item.id,item);}return [...map.values()];}
function shuffle(list,random=Math.random){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function choices(item,direction,catalog,random=Math.random){const prompt=direction==='zh_es'?'hanzi':'es',answer=direction==='zh_es'?'es':'hanzi';// Exclude all translations of the same visible prompt: no competing valid answer.
const valid=new Set(catalog.filter(x=>x[prompt]===item[prompt]).map(x=>x[answer]));const distractors=[...new Set(catalog.map(x=>x[answer]))].filter(x=>!valid.has(x));return shuffle([item[answer],...shuffle(distractors,random).slice(0,2)],random);}
const searchText=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').replace(/\s+/g,' ').trim();
function matchingConflicts(a,b){const meanings=x=>searchText(x.es).replace(/\([^)]*\)/g,'').split(/\s*(?:[;,/]|\s+o\s+)\s*/).map(t=>t.trim()).filter(Boolean);const aa=meanings(a),bb=meanings(b);return searchText(a.hanzi)===searchText(b.hanzi)||aa.some(x=>bb.includes(x));}
const core={normalize,audioPath,choices,settingsValid,searchText,matchingConflicts,SETTINGS_KEY,defaults};
if(typeof module!=='undefined'&&module.exports)module.exports=core;
if(!root.document)return;
const $=id=>document.getElementById(id), ledger=root.AsallamReviews;
let settings={...defaults},settingsBroken=false;
try{const raw=localStorage.getItem(SETTINGS_KEY);if(raw!==null){const v=JSON.parse(raw);if(!settingsValid(v))throw Error('Ajustes incompatibles.');settings={...defaults,...v};}else if(localStorage.getItem('asallam_ecosystem_theme')==='light')settings.theme='light';}catch{settingsBroken=true;}
let catalog=[],current=null,activity='quiz',loaded=false,answered=false,session={correct:0,wrong:0,skipped:0,errors:new Set()},reviewIds=null,pageSize=24,noticeTimer,summaryOpen=false;
const matcher=root.AsallamLanguageMatching?.create({host:$('matching'),ledger,audioBusy:()=>Boolean(speaking||audioQueue.length),app:'chino',items:()=>catalog,labels:x=>[x.hanzi,x.es],langs:['zh-CN','es'],sideNames:['Chino','Español'],conflicts:matchingConflicts,changed:()=>{if(loaded)updateStats();}});
const quizMusic=root.MatchMusic?.create({isBusy:()=>Boolean(speaking||audioQueue.length)});
function notice(message){clearTimeout(noticeTimer);$('notice').textContent=message;$('notice').hidden=false;noticeTimer=setTimeout(()=>{$('notice').hidden=true;},6000);}
function saveSettings(){quizMusic?.cancel();if(settingsBroken){notice('Los ajustes guardados no se han modificado porque no se pudieron leer. Puedes continuar sin guardar cambios.');return;}try{localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings));}catch{notice('No se pudieron guardar los ajustes en este navegador.');}}
function applyTheme(){$('theme').textContent=settings.theme==='light'?'☾':'☀';$('theme').setAttribute('aria-label',settings.theme==='light'?'Activar tema oscuro':'Activar tema claro');document.documentElement.dataset.theme=settings.theme;}
applyTheme();for(const id of ['direction','length','rate'])$(id).value=String(settings[id]);$('autoAudio').checked=settings.autoAudio;
$('theme').onclick=()=>{settings.theme=settings.theme==='dark'?'light':'dark';applyTheme();saveSettings();};
for(const id of ['direction','length','rate'])$(id).onchange=()=>{settings[id]=id==='direction'?$(id).value:Number($(id).value);saveSettings();updateStats();};
$('autoAudio').onchange=()=>{settings.autoAudio=$('autoAudio').checked;if(!settings.autoAudio)discardPendingAutoAudio();saveSettings();};
// MP3 stays the default each time the app opens. Device voice is opt-in,
 // is offered only for recognizable Mandarin voices, and never follows a failed MP3.
const synth=root.speechSynthesis, source=$('audioSource'), sourceGroup=$('audioSourceGroup');
let speaking=false,audioQueue=[],stopPlayback=null;
function mandarinVoice(){
 if(!synth||!root.SpeechSynthesisUtterance)return null;
 const candidates=(synth.getVoices?.()||[]).filter(v=>{
  const tag=String(v.lang).toLowerCase().replace(/_/g,'-');
  if(/(?:^|-)(?:yue|hk|mo)(?:-|$)/.test(tag)||/cantonese|廣東話|广东话|粵語|粤语/i.test(v.name||''))return false;
  return /^(?:cmn|zh-cmn)(?:-|$)|^zh(?:-(?:hans|hant))?-(?:cn|sg|tw)(?:-|$)|^zh-hans(?:-|$)/.test(tag)||(/^zh(?:-|$)/.test(tag)&&/mandarin|普通話|普通话|國語|国语|華語|华语/i.test(v.name||''));
 });
 return candidates.find(v=>/^zh[-_]CN$/i.test(v.lang))||candidates[0]||null;
}
function resetAudio(){audioQueue=[];stopPlayback?.();}
function syncVoice(){
 const available=Boolean(mandarinVoice());
 if(!available&&source.value==='device'){source.value='mp3';resetAudio();}
 sourceGroup.hidden=!available;
}
source.value='mp3';
source.addEventListener('change',()=>{resetAudio();syncVoice();});
synth?.addEventListener?.('voiceschanged',syncVoice);
syncVoice();
function pumpAudio(){
 if(speaking||!audioQueue.length)return;
 const request=audioQueue.shift(),device=request.mode==='device';
 const voice=device?mandarinVoice():null;
 if(device&&!voice){syncVoice();if(!request.automatic)notice('Ya no hay una voz de mandarín disponible. Pulsa Escuchar para usar el MP3.');pumpAudio();return;}
 speaking=true;
 let ended=false,stop=()=>{};
 const timeout=root.setTimeout(()=>finish('failed'),12000);
 function finish(result){
  if(ended)return;ended=true;root.clearTimeout(timeout);stop(result);
  speaking=false;stopPlayback=null;
  if(result==='failed'||(result==='blocked'&&!request.automatic))notice(device?'No se pudo reproducir la voz del dispositivo. Puedes seleccionar Grabaciones (MP3).':'No se pudo reproducir este MP3. Puedes seguir practicando.');
  pumpAudio();
 }
 stopPlayback=()=>finish('cancelled');
 if(device){
  const utterance=new root.SpeechSynthesisUtterance(request.hanzi);
  utterance.voice=voice;utterance.lang=voice.lang;utterance.rate=request.rate;
  utterance.onend=()=>finish('ok');utterance.onerror=()=>finish('failed');
  stop=result=>{utterance.onend=null;utterance.onerror=null;if(result==='cancelled'||result==='failed')synth.cancel();};
  try{synth.speak(utterance);}catch{finish('failed');}
  return;
 }
 const player=new root.Audio();
 stop=result=>{player.onended=null;player.onerror=null;if(result!=='ok'){player.pause();player.removeAttribute('src');}};
 player.onended=()=>finish('ok');player.onerror=()=>finish('failed');
 player.src=request.url;player.playbackRate=request.rate;
 try{player.play()?.catch(err=>finish(err?.name==='NotAllowedError'?'blocked':'failed'));}catch{finish('failed');}
}
function discardPendingAutoAudio(){audioQueue=audioQueue.filter(request=>!request.automatic);}
function speak(item,automatic=false){
 const mode=source.value==='device'?'device':'mp3';
 if(mode==='mp3'&&!root.Audio){notice('Este navegador no puede reproducir el MP3.');return;}
 if(audioQueue.length>=8){if(!automatic)notice('Espera a que termine la cola de audio.');return;}
 audioQueue.push({mode,hanzi:item.hanzi,url:audioPath(item.pinyin),rate:settings.rate,automatic});pumpAudio();
}
root.addEventListener('pagehide',resetAudio);
function answerText(){return current.direction==='zh_es'?current.item.es:current.item.hanzi;}
function purpose(){return current.direction==='zh_es'?'Chino → español':'Español → chino';}
function sessionTotal(){return session.correct+session.wrong+session.skipped;}
function updateStats(){let text='';try{const s=ledger.summary('chino');text=`${s.seen} / ${s.total??catalog.length} entradas practicadas · ${s.reviews} repasos · ${s.correct} aciertos · ${s.wrong} errores · ${s.skipped} sin responder`;}catch{text='Historial no disponible. Tus datos guardados no se han modificado.';}$('stats').textContent=text;const done=sessionTotal(),pct=settings.length?Math.min(100,done/settings.length*100):0;$('roundCount').textContent=activity==='quiz'?`${done}${settings.length?' / '+settings.length:''} respuestas`:'';$('bar').style.width=pct+'%';$('progressTrack').setAttribute('aria-valuenow',String(pct));$('progressTrack').hidden=activity!=='quiz'||!settings.length;}
function showPanels(){$('practice').hidden=!loaded||activity!=='quiz'||summaryOpen;$('exploring').hidden=!loaded||activity!=='explore';$('matching').hidden=!loaded||activity!=='match';$('summary').hidden=!loaded||activity!=='quiz'||!summaryOpen;$('finish').hidden=!loaded||activity!=='quiz'||summaryOpen;$('keyboardHint').hidden=activity!=='quiz'||summaryOpen;$('badge').textContent=activity==='explore'?'Explorar':activity==='match'?'Emparejar':reviewIds?'Repaso de la sesión':'Quiz';for(const [id,active]of [['quizTab',activity==='quiz'],['exploreTab',activity==='explore'],['matchTab',activity==='match']]){$(id).setAttribute('aria-pressed',String(active));$(id).classList.toggle('is-active',active);}updateStats();}
function nextQuestion(){if(!loaded)return;discardPendingAutoAudio();if(settings.length&&sessionTotal()>=settings.length){finishSession();return;}const pool=reviewIds?catalog.filter(x=>reviewIds.has(x.id)):catalog;const candidates=pool.length>1?pool.filter(x=>x.id!==current?.item.id):pool;if(!candidates.length){finishSession();return;}const item=candidates[Math.floor(Math.random()*candidates.length)];const direction=settings.direction==='mixed'?(Math.random()<.5?'zh_es':'es_zh'):settings.direction;current={item,direction,options:choices(item,direction,catalog)};answered=false;summaryOpen=false;$('prompt').textContent=direction==='zh_es'?item.hanzi:item.es;$('prompt').lang=direction==='zh_es'?'zh-CN':'es';$('prompt').classList.toggle('hanzi',direction==='zh_es');$('pinyin').textContent=direction==='zh_es'?item.pinyin:'';$('questionLabel').textContent=direction==='zh_es'?'¿Qué significa en español?':'¿Cómo se dice en chino?';$('feedback').hidden=true;$('feedback').replaceChildren();$('next').disabled=true;$('skip').disabled=false;$('options').replaceChildren();current.options.forEach((text,i)=>{const b=document.createElement('button');b.className='option-button';b.lang=direction==='es_zh'?'zh-CN':'es';const key=document.createElement('span');key.className='option-letter';key.textContent='ABC'[i];const label=document.createElement('span');label.textContent=text;b.append(key,label);const question=current;b.onclick=()=>{if(current===question)respond(text);};$('options').append(b);});showPanels();if(settings.autoAudio&&activity==='quiz')speak(item,true);}
function respond(choice){if(!current||answered||activity!=='quiz'||summaryOpen)return;answered=true;const outcome=choice===null?'skipped':choice===answerText()?'correct':'wrong';session[outcome]++;if(outcome==='correct')quizMusic?.correct(current);if(outcome==='wrong')session.errors.add(current.item.id);ledger.record('chino',current.item.id,purpose(),outcome);for(const [i,b]of [...$('options').children].entries()){const correct=current.options[i]===answerText();b.disabled=true;b.classList.add(correct?'correct':'wrong');const mark=document.createElement('span');mark.className='option-mark';mark.textContent=correct?'✓ Correcta':'✕';b.append(mark);}$('skip').disabled=true;$('next').disabled=false;const item=current.item;$('feedback').textContent=(outcome==='correct'?'✓ ¡Correcto!':outcome==='wrong'?'✕ Esta vez no.':'Sin responder · no cuenta como error.')+'\n'+item.hanzi+' · '+item.pinyin+'\n'+item.es;$('feedback').hidden=false;const history=document.createElement('div');history.innerHTML=ledger.render('chino',item.id);$('feedback').append(history);updateStats();}
function finishSession(){discardPendingAutoAudio();summaryOpen=true;$('summaryText').textContent=`${session.correct} aciertos · ${session.wrong} errores · ${session.skipped} sin responder. Las preguntas sin responder al salir no se registran.`;$('reviewSession').disabled=!session.errors.size;showPanels();}
function startSession(ids=null){quizMusic?.reset();session={correct:0,wrong:0,skipped:0,errors:new Set()};reviewIds=ids;summaryOpen=false;activity='quiz';nextQuestion();}
function explore(){const q=searchText($('search').value);const found=catalog.filter(x=>searchText([x.hanzi,x.pinyin,x.es].join(' ')).includes(q));$('exploreCount').textContent=`${found.length} de ${catalog.length} entradas · abrir y escuchar no registra repasos`;$('wordGrid').replaceChildren();if(!found.length){const p=document.createElement('p');p.className='empty-state';p.textContent='No se encontraron entradas. Prueba con hanzi, pinyin o español.';$('wordGrid').append(p);}for(const item of found.slice(0,pageSize)){const card=document.createElement('article');card.className='word-card explore-card';const title=document.createElement('h3');title.className='hanzi';title.lang='zh-CN';title.textContent=item.hanzi;const pin=document.createElement('p');pin.lang='zh-Latn';pin.textContent=item.pinyin;const es=document.createElement('p');es.textContent=item.es;const button=document.createElement('button');button.className='listen-button';button.textContent='🔊 Escuchar';button.setAttribute('aria-label','Escuchar '+item.hanzi);button.onclick=()=>speak(item);const history=document.createElement('div');history.innerHTML=ledger.render('chino',item.id);card.append(title,pin,es,button,history);$('wordGrid').append(card);}$('more').hidden=found.length<=pageSize;}
$('quizTab').onclick=()=>{quizMusic?.cancel();matcher?.deactivate();activity='quiz';showPanels();};$('matchTab').onclick=()=>{quizMusic?.cancel();if(!matcher){notice('No se pudo cargar Emparejar. Recarga la página para intentarlo de nuevo.');return;}discardPendingAutoAudio();activity='match';if(loaded)matcher.activate();showPanels();};$('exploreTab').onclick=()=>{quizMusic?.cancel();matcher?.deactivate();discardPendingAutoAudio();activity='explore';if(loaded)explore();showPanels();};$('search').oninput=()=>{pageSize=24;explore();};$('more').onclick=()=>{pageSize+=24;explore();};$('listen').onclick=()=>{if(current)speak(current.item);};$('skip').onclick=()=>respond(null);$('next').onclick=()=>{if(answered){quizMusic?.cancel();nextQuestion();}};$('finish').onclick=()=>{quizMusic?.cancel();finishSession();};$('repeat').onclick=()=>startSession();$('reviewSession').onclick=()=>startSession(new Set(session.errors));
$('resetReviews').onclick=()=>{if(!root.confirm('¿Reiniciar solo los repasos registrados de chino? No se borrará el progreso de otros aplicativos.'))return;if(ledger.clear('chino')){quizMusic?.reset();matcher?.reset();session={correct:0,wrong:0,skipped:0,errors:new Set()};reviewIds=null;summaryOpen=false;if(loaded){nextQuestion();if(activity==='explore')explore();}updateStats();notice('Repasos de chino reiniciados.');}};
document.addEventListener('keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.target?.isContentEditable||/INPUT|SELECT|TEXTAREA|BUTTON|A|SUMMARY/.test(e.target?.tagName||'')||activity!=='quiz'||summaryOpen||!loaded)return;const key=e.key.toLowerCase(),index='abc'.indexOf(key);if((index>=0&&key.length===1)||/^[1-3]$/.test(key)){const i=index>=0?index:Number(key)-1;if(!answered&&current.options[i]!==undefined){e.preventDefault();respond(current.options[i]);}}else if(key==='enter'&&answered){e.preventDefault();quizMusic?.cancel();nextQuestion();}else if(key==='r'){e.preventDefault();speak(current.item);}});
root.addEventListener('storage',e=>{if(e.key==='asallam_reviews_v1_chino'||e.key===null){updateStats();if(activity==='explore'&&loaded)explore();}});
async function load(){loaded=false;$('loading').hidden=false;$('loading').textContent='Cargando vocabulario…';$('retry').hidden=true;showPanels();try{if(!ledger)throw Error('No se pudo cargar el registro de repasos. Recarga la página.');const response=await fetch('data/chino.json');if(!response.ok)throw Error('No se pudo descargar el vocabulario.');catalog=normalize(await response.json());ledger.registerCatalog('chino',catalog.map(x=>x.id));loaded=true;$('loading').hidden=true;$('poolCount').textContent=catalog.length+' entradas disponibles';$('catalogIntro').textContent=catalog.length+' entradas con hanzi, pinyin y significado. Escucha, descubre y practica.';nextQuestion();if(activity==='explore')explore();if(activity==='match')matcher?.activate();if(settingsBroken)notice('No se pudieron leer los ajustes guardados. Se usan valores predeterminados sin sobrescribirlos.');}catch(error){$('loading').textContent=error.message||'No se pudo cargar el vocabulario.';$('retry').hidden=false;$('poolCount').textContent='Catálogo no disponible';showPanels();}}
$('retry').onclick=load;load();
})(typeof window!=='undefined'?window:globalThis);
