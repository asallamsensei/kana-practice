/* Chino: original catalog, fresh per-entry reviews. Exploring/listening never records. */
(function(root){'use strict';
const SETTINGS_KEY='asallam_chino_settings_v1';
const defaults={direction:'mixed',length:40,autoAudio:true,rate:1,theme:'dark'};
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
function itemAudio(item){return item.audio?'data/audios/chino/'+item.audio.split('/').map(encodeURIComponent).join('/'):audioPath(item.pinyin);}
const themes=["Números y cantidades", "Tiempo y fechas", "Posición y tamaño", "Personas y familia", "Cuerpo y sentidos", "Estudio e idiomas", "Naturaleza y animales", "Lugares y transporte", "Comida y bebida", "Objetos y materiales", "Colores y cultura", "Acciones y expresiones"];
function normalize(raw){if(!Array.isArray(raw)||!raw.length)throw Error('Catálogo vacío o incompatible.');const map=new Map();for(const row of raw){if(!row||['hanzi','pinyin','es'].some(k=>typeof row[k]!=='string'||!row[k].trim()))throw Error('Hay una entrada incompleta en el catálogo.');const item={hanzi:row.hanzi.trim(),pinyin:row.pinyin.trim(),es:row.es.trim()};item.group=typeof row.group==='string'&&themes.includes(row.group)?row.group:'Otros';if(typeof row.audio==='string'&&/^desde-cero\/[^/]+\.mp3$/.test(row.audio))item.audio=row.audio;if(row.alias&&typeof row.alias==='object')item.alias=row.alias;const key=[item.hanzi,item.pinyin,item.es].join('||');item.id=legacyReviewIds[key]||key;if(!map.has(item.id))map.set(item.id,item);}return [...map.values()];}
function shuffle(list,random=Math.random){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function choices(item,direction,catalog,random=Math.random){const prompt=direction==='zh_es'?'hanzi':'es',answer=direction==='zh_es'?'es':'hanzi';// Exclude all translations of the same visible prompt: no competing valid answer.
const valid=new Set(catalog.filter(x=>x[prompt]===item[prompt]).map(x=>x[answer]));const distractors=[...new Set(catalog.map(x=>x[answer]))].filter(x=>!valid.has(x));return shuffle([item[answer],...shuffle(distractors,random).slice(0,3)],random);}
const searchText=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').replace(/\s+/g,' ').trim();
function matchingConflicts(a,b){const meanings=x=>searchText(x.es).replace(/\([^)]*\)/g,'').split(/\s*(?:[;,/]|\s+o\s+)\s*/).map(t=>t.trim()).filter(Boolean);const aa=meanings(a),bb=meanings(b);return searchText(a.hanzi)===searchText(b.hanzi)||aa.some(x=>bb.includes(x));}
function dictationChoices(item,direction,catalog,random=Math.random){
 const answer=direction==='zh_es'?'es':'hanzi', reading=x=>x.pinyin.toLowerCase().normalize('NFC').replace(/\s+/g,'');
 const valid=new Set(catalog.filter(x=>x.hanzi===item.hanzi||reading(x)===reading(item)).map(x=>x[answer]));
 const distractors=[...new Set(catalog.map(x=>x[answer]))].filter(x=>!valid.has(x));
 return shuffle([item[answer],...shuffle(distractors,random).slice(0,3)],random);
}
const core={normalize,audioPath,itemAudio,themes,choices,dictationChoices,settingsValid,searchText,matchingConflicts,SETTINGS_KEY,defaults};
if(typeof module!=='undefined'&&module.exports)module.exports=core;
if(!root.document)return;
const $=id=>document.getElementById(id), ledger=root.AsallamReviews;
let settings={...defaults},settingsBroken=false;
try{const raw=localStorage.getItem(SETTINGS_KEY);if(raw!==null){const v=JSON.parse(raw);if(!settingsValid(v))throw Error('Ajustes incompatibles.');settings={...defaults,...v};}else if(localStorage.getItem('asallam_ecosystem_theme')==='light')settings.theme='light';}catch{settingsBroken=true;}
let catalog=[],current=null,activity='match',loaded=false,answered=false,session={correct:0,wrong:0,skipped:0,errors:new Set()},reviewIds=null,pageSize=24,noticeTimer,summaryOpen=false;
let exerciseMode='quiz';
const poolChoice=$('vocabGroups'), activeGroups=new Set(), groupButtons=new Map();
let groupNames=[],allButton=null;
const allGroups=()=>activeGroups.size===groupNames.length;
const activeCatalog=()=>catalog.filter(x=>activeGroups.has(x.group));
function drawGroups(){
 groupNames=[...new Set(catalog.map(x=>x.group))].sort((a,b)=>(themes.indexOf(a)+themes.length+1)%(themes.length+1)-(themes.indexOf(b)+themes.length+1)%(themes.length+1));
 activeGroups.clear();groupNames.forEach(x=>activeGroups.add(x));groupButtons.clear();poolChoice.replaceChildren();
 function button(label,action){const b=document.createElement('button');b.type='button';b.className='vocab-group';b.textContent=label;b.onclick=action;poolChoice.append(b);return b;}
 allButton=button('Todos',()=>{if(allGroups())return;groupNames.forEach(x=>activeGroups.add(x));changeGroups();});
 for(const group of groupNames){const b=button(group,()=>{if(allGroups()){activeGroups.clear();activeGroups.add(group);}else if(activeGroups.has(group)){if(activeGroups.size===1)return;activeGroups.delete(group);}else activeGroups.add(group);changeGroups();});groupButtons.set(group,b);}
 showGroups();
}
function showGroups(){allButton?.setAttribute('aria-pressed',String(allGroups()));for(const [name,b] of groupButtons)b.setAttribute('aria-pressed',String(activeGroups.has(name)&&!allGroups()));}
const isExercise=()=>activity==='quiz'||activity==='dictation';
function updatePoolCount(){$('poolCount').textContent=activeCatalog().length+' entradas disponibles';}
const matcher=root.AsallamLanguageMatching?.create({host:$('matching'),ledger,audioBusy:()=>Boolean(speaking||audioQueue.length),app:'chino',items:activeCatalog,boardSize:4,mixedTiles:true,concise:true,reviewErrors:true,sessionLength:40,onCorrectAudio:item=>speak(item),onAudioStop:resetAudio,waitForCorrectAudio:true,waitForCue:cue=>Promise.race([cue,new Promise(resolve=>setTimeout(resolve,2600))]),labels:x=>[x.hanzi,x.es],langs:['zh-CN','es'],sideNames:['Chino','Español'],conflicts:matchingConflicts,changed:()=>{if(loaded)updateStats();}});
const quizMusic=root.MatchMusic?.create({isBusy:()=>Boolean(speaking||audioQueue.length)});
function notice(message){clearTimeout(noticeTimer);$('notice').textContent=message;$('notice').hidden=false;noticeTimer=setTimeout(()=>{$('notice').hidden=true;},6000);}
function saveSettings(){quizMusic?.cancel();if(settingsBroken){notice('Los ajustes guardados no se han modificado porque no se pudieron leer. Puedes continuar sin guardar cambios.');return;}try{localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings));}catch{notice('No se pudieron guardar los ajustes en este navegador.');}}
function applyTheme(){$('theme').textContent=settings.theme==='light'?'☾':'☀';$('theme').setAttribute('aria-label',settings.theme==='light'?'Activar tema oscuro':'Activar tema claro');document.documentElement.dataset.theme=settings.theme;}
applyTheme();for(const id of ['direction','length','rate'])$(id).value=String(settings[id]);$('autoAudio').checked=settings.autoAudio;
$('theme').onclick=()=>{settings.theme=settings.theme==='dark'?'light':'dark';applyTheme();saveSettings();};
for(const id of ['direction','length','rate'])$(id).onchange=()=>{settings[id]=id==='direction'?$(id).value:Number($(id).value);saveSettings();updateStats();};
$('autoAudio').onchange=()=>{settings.autoAudio=$('autoAudio').checked;if(!settings.autoAudio)discardPendingAutoAudio();saveSettings();};
let speaking=false,audioQueue=[],stopPlayback=null;
function resetAudio(){for(const request of audioQueue)request.resolve?.();audioQueue=[];stopPlayback?.();}
function pumpAudio(){
 if(speaking||!audioQueue.length)return;
 const request=audioQueue.shift();
 speaking=true;
 let ended=false,stop=()=>{};
 const timeout=root.setTimeout(()=>finish('failed'),12000);
 function finish(result){
  if(ended)return;ended=true;root.clearTimeout(timeout);stop(result);
  speaking=false;stopPlayback=null;request.resolve?.();
  if(result==='failed'||(result==='blocked'&&!request.automatic))notice('No se pudo reproducir este MP3. Puedes seguir practicando.');
  pumpAudio();
 }
 stopPlayback=()=>finish('cancelled');
 const player=new root.Audio();
 stop=result=>{player.onended=null;player.onerror=null;if(result!=='ok'){player.pause();player.removeAttribute('src');}};
 player.onended=()=>finish('ok');player.onerror=()=>finish('failed');
 player.src=request.url;player.playbackRate=request.rate;
 try{player.play()?.catch(err=>finish(err?.name==='NotAllowedError'?'blocked':'failed'));}catch{finish('failed');}
}
function discardPendingAutoAudio(){audioQueue=audioQueue.filter(request=>{if(request.automatic)request.resolve?.();return !request.automatic;});}
function speak(item,automatic=false){
 if(!root.Audio){notice('Este navegador no puede reproducir el MP3.');return;}
 if(audioQueue.length>=8){if(!automatic)notice('Espera a que termine la cola de audio.');return;}
 return new Promise(resolve=>{audioQueue.push({url:itemAudio(item),rate:settings.rate,automatic,resolve});pumpAudio();});
}
root.addEventListener('pagehide',resetAudio);
function answerText(){return current.direction==='zh_es'?current.item.es:current.item.hanzi;}
function purpose(){if(activity==='dictation')return current.direction==='zh_es'?'Dictado · significado':'Dictado · hanzi';return current.direction==='zh_es'?'Chino → español':'Español → chino';}
function sessionTotal(){return session.correct+session.wrong+session.skipped;}
function updateStats(){let text='';try{const s=ledger.summary('chino');text=`${s.seen} / ${s.total??catalog.length} entradas practicadas · ${s.reviews} repasos · ${s.correct} aciertos · ${s.wrong} errores · ${s.skipped} sin responder`;}catch{text='Historial no disponible. Tus datos guardados no se han modificado.';}$('stats').textContent=text;const done=sessionTotal(),pct=settings.length?Math.min(100,done/settings.length*100):0;$('roundCount').textContent=isExercise()?`${done}${settings.length?' / '+settings.length:''} respuestas`:'';$('bar').style.width=pct+'%';$('progressTrack').setAttribute('aria-valuenow',String(pct));$('progressTrack').hidden=!isExercise()||!settings.length;}
function showPanels(){$('practice').hidden=!loaded||!isExercise()||summaryOpen;$('exploring').hidden=!loaded||activity!=='explore';$('matching').hidden=!loaded||activity!=='match';$('summary').hidden=!loaded||!isExercise()||!summaryOpen;$('finish').hidden=!loaded||!isExercise()||summaryOpen;$('keyboardHint').hidden=!isExercise()||summaryOpen;$('badge').textContent=activity==='explore'?'Explorar':activity==='match'?'Emparejar':reviewIds?'Repaso de la sesión':activity==='dictation'?'Dictado':'Quiz';for(const [id,active]of [['quizTab',activity==='quiz'],['dictationTab',activity==='dictation'],['exploreTab',activity==='explore'],['matchTab',activity==='match']]){$(id).setAttribute('aria-pressed',String(active));$(id).classList.toggle('is-active',active);}updateStats();}
function nextQuestion(){if(!loaded)return;discardPendingAutoAudio();if(settings.length&&sessionTotal()>=settings.length){finishSession();return;}const available=activeCatalog(),pool=reviewIds?available.filter(x=>reviewIds.has(x.id)):available;const candidates=pool.length>1?pool.filter(x=>x.id!==current?.item.id):pool;if(!candidates.length){finishSession();return;}const item=candidates[Math.floor(Math.random()*candidates.length)];const direction=settings.direction==='mixed'?(Math.random()<.5?'zh_es':'es_zh'):settings.direction;const dictation=activity==='dictation';const pickOptions=dictation?dictationChoices:choices;let options=pickOptions(item,direction,available);if(options.length<4)options=pickOptions(item,direction,catalog);current={item,direction,options};answered=false;summaryOpen=false;$('prompt').textContent=dictation?'':direction==='zh_es'?item.hanzi:item.es;$('prompt').hidden=dictation;$('prompt').lang=!dictation&&direction==='zh_es'?'zh-CN':'es';$('prompt').classList.toggle('hanzi',!dictation&&direction==='zh_es');$('pinyin').textContent=!dictation&&direction==='zh_es'?item.pinyin:'';$('questionLabel').textContent=dictation?(direction==='zh_es'?'Escucha y elige el significado.':'Escucha y elige los hanzi.'):(direction==='zh_es'?'¿Qué significa en español?':'¿Cómo se dice en chino?');$('feedback').hidden=true;$('feedback').replaceChildren();$('next').disabled=true;$('skip').disabled=false;$('options').replaceChildren();current.options.forEach((text,i)=>{const b=document.createElement('button');b.className='option-button';b.lang=direction==='es_zh'?'zh-CN':'es';const key=document.createElement('span');key.className='option-letter';key.textContent='ABCD'[i];const label=document.createElement('span');label.textContent=text;b.append(key,label);const question=current;b.onclick=()=>{if(current===question)respond(text);};$('options').append(b);});showPanels();if(settings.autoAudio&&isExercise())speak(item,true);}
function respond(choice){if(!current||answered||!isExercise()||summaryOpen)return;answered=true;const outcome=choice===null?'skipped':choice===answerText()?'correct':'wrong';session[outcome]++;if(outcome==='correct')quizMusic?.correct(current);if(outcome==='wrong')session.errors.add(current.item.id);ledger.record('chino',current.item.id,purpose(),outcome);for(const [i,b]of [...$('options').children].entries()){const correct=current.options[i]===answerText();b.disabled=true;b.classList.add(correct?'correct':'wrong');const mark=document.createElement('span');mark.className='option-mark';mark.textContent=correct?'✓ Correcta':'✕';b.append(mark);}$('skip').disabled=true;$('next').disabled=false;const item=current.item;$('feedback').textContent=(outcome==='correct'?'✓ ¡Correcto!':outcome==='wrong'?'✕ Esta vez no.':'Sin responder · no cuenta como error.')+'\n'+item.hanzi+' · '+item.pinyin+'\n'+item.es;$('feedback').hidden=false;const history=document.createElement('div');history.innerHTML=ledger.render('chino',item.id);$('feedback').append(history);updateStats();}
function finishSession(){discardPendingAutoAudio();summaryOpen=true;$('summaryText').textContent=`${session.correct} aciertos · ${session.wrong} errores · ${session.skipped} sin responder. Las preguntas sin responder al salir no se registran.`;$('reviewSession').disabled=!session.errors.size;showPanels();}
function startSession(ids=null){quizMusic?.reset();session={correct:0,wrong:0,skipped:0,errors:new Set()};reviewIds=ids;summaryOpen=false;activity=exerciseMode;nextQuestion();}
function explore(){const q=searchText($('search').value);const available=activeCatalog();const found=available.filter(x=>searchText([x.hanzi,x.pinyin,x.es,x.alias?.pinyin,x.alias?.es].join(' ')).includes(q));$('exploreCount').textContent=`${found.length} de ${available.length} entradas · abrir y escuchar no registra repasos`;$('wordGrid').replaceChildren();if(!found.length){const p=document.createElement('p');p.className='empty-state';p.textContent='No se encontraron entradas. Prueba con hanzi, pinyin o español.';$('wordGrid').append(p);}for(const item of found.slice(0,pageSize)){const card=document.createElement('article');card.className='word-card explore-card';const title=document.createElement('h3');title.className='hanzi';title.lang='zh-CN';title.textContent=item.hanzi;const pin=document.createElement('p');pin.lang='zh-Latn';pin.textContent=item.pinyin;const es=document.createElement('p');es.textContent=item.es;const button=document.createElement('button');button.className='listen-button';button.textContent='🔊 Escuchar';button.setAttribute('aria-label','Escuchar '+item.hanzi);button.onclick=()=>speak(item);const history=document.createElement('div');history.innerHTML=ledger.render('chino',item.id);card.append(title,pin,es,button,history);$('wordGrid').append(card);}$('more').hidden=found.length<=pageSize;}
function openExercise(mode){
 quizMusic?.cancel();matcher?.deactivate();resetAudio();
 const changed=exerciseMode!==mode||!current||!activeCatalog().some(x=>x.id===current.item.id&&x.es===current.item.es&&itemAudio(x)===itemAudio(current.item));exerciseMode=mode;activity=mode;
 $('directionLabel').textContent=mode==='dictation'?'Respuestas del dictado':'Dirección del Quiz';
 const labels=mode==='dictation'?['Mixto · significado o hanzi','Elegir significado','Elegir hanzi']:['Mixto · ambas direcciones','Chino → español','Español → chino'];
 [...$('direction').options].forEach((option,i)=>{option.textContent=labels[i];});
 if(loaded&&changed)startSession();else showPanels();
}
$('quizTab').onclick=()=>openExercise('quiz');$('dictationTab').onclick=()=>openExercise('dictation');
function changeGroups(){if(!loaded)return;showGroups();resetAudio();quizMusic?.reset();updatePoolCount();pageSize=24;reviewIds=null;current=null;summaryOpen=false;session={correct:0,wrong:0,skipped:0,errors:new Set()};if(activity==='match')matcher?.reset();else if(activity==='explore')explore();else nextQuestion();showPanels();}
$('matchTab').onclick=()=>{quizMusic?.cancel();if(!matcher){notice('No se pudo cargar Emparejar. Recarga la página para intentarlo de nuevo.');return;}discardPendingAutoAudio();activity='match';if(loaded)matcher.activate();showPanels();};$('exploreTab').onclick=()=>{quizMusic?.cancel();matcher?.deactivate();discardPendingAutoAudio();activity='explore';if(loaded)explore();showPanels();};$('search').oninput=()=>{pageSize=24;explore();};$('more').onclick=()=>{pageSize+=24;explore();};$('listen').onclick=()=>{if(current)speak(current.item);};$('skip').onclick=()=>respond(null);$('next').onclick=()=>{if(answered){quizMusic?.cancel();nextQuestion();}};$('finish').onclick=()=>{quizMusic?.cancel();finishSession();};$('repeat').onclick=()=>startSession();$('reviewSession').onclick=()=>startSession(new Set(session.errors));
$('resetReviews').onclick=()=>{if(!root.confirm('¿Reiniciar solo los repasos registrados de chino? No se borrará el progreso de otros aplicativos.'))return;if(ledger.clear('chino')){quizMusic?.reset();matcher?.reset();session={correct:0,wrong:0,skipped:0,errors:new Set()};reviewIds=null;summaryOpen=false;if(loaded){nextQuestion();if(activity==='explore')explore();}updateStats();notice('Repasos de chino reiniciados.');}};
document.addEventListener('keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.target?.isContentEditable||/INPUT|SELECT|TEXTAREA|BUTTON|A|SUMMARY/.test(e.target?.tagName||'')||!isExercise()||summaryOpen||!loaded)return;const key=e.key.toLowerCase(),index='abcd'.indexOf(key);if((index>=0&&key.length===1)||/^[1-4]$/.test(key)){const i=index>=0?index:Number(key)-1;if(!answered&&current.options[i]!==undefined){e.preventDefault();respond(current.options[i]);}}else if(key==='enter'&&answered){e.preventDefault();quizMusic?.cancel();nextQuestion();}else if(key==='r'){e.preventDefault();speak(current.item);}});
root.addEventListener('storage',e=>{if(e.key==='asallam_reviews_v1_chino'||e.key===null){updateStats();if(activity==='explore'&&loaded)explore();}});
async function load(){loaded=false;$('loading').hidden=false;$('loading').textContent='Cargando vocabulario…';$('retry').hidden=true;showPanels();try{if(!ledger)throw Error('No se pudo cargar el registro de repasos. Recarga la página.');const response=await fetch('data/chino.json?v=temas-20261216');if(!response.ok)throw Error('No se pudo descargar el vocabulario.');catalog=normalize(await response.json());drawGroups();ledger.registerCatalog('chino',catalog.map(x=>x.id));loaded=true;$('loading').hidden=true;updatePoolCount();$('catalogIntro').textContent=catalog.length+' entradas con hanzi, pinyin y significado. Escucha, descubre y practica.';if(isExercise())nextQuestion();else showPanels();if(activity==='explore')explore();if(activity==='match')matcher?.activate();if(settingsBroken)notice('No se pudieron leer los ajustes guardados. Se usan valores predeterminados sin sobrescribirlos.');}catch(error){$('loading').textContent=error.message||'No se pudo cargar el vocabulario.';$('retry').hidden=false;$('poolCount').textContent='Catálogo no disponible';showPanels();}}
$('retry').onclick=load;load();
})(typeof window!=='undefined'?window:globalThis);
