/* Shared matching for language catalogs. One result per pair; no global-only score. */
(function(root){'use strict';
function shuffle(list,random=Math.random){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function selectPairs(items,conflicts,count=3,random=Math.random){const selected=[];for(const item of shuffle(items,random)){if(!selected.some(x=>x.id===item.id||conflicts(x,item)))selected.push(item);if(selected.length===count)break;}return selected;}
function create(config){const {host,ledger,app}=config,doc=host.ownerDocument||root.document;let active=false,first=null,locked=false,timer=null,generation=0,tiles=[],pairs=[],round=0,correct=0,wrong=0,streak=0,sessionId=0,finished=false;
const mistakes=new Map(),completed=new Set();let reviewPool=null,boardCues=[],advancing=false;
function sessionLength(){const value=Number(typeof config.sessionLength==='function'?config.sessionLength():config.sessionLength);if(reviewPool)return reviewPool.length;return Number.isSafeInteger(value)&&value>0?(config.reviewErrors?Math.min(value,config.items().length):value):0;}
const music=root.MatchMusic?.create({isBusy:()=>Boolean(config.audioBusy?.()||root.speechSynthesis?.speaking||root.speechSynthesis?.pending)});
const make=(tag,text,cls)=>{const el=doc.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
const intro=make('p','Une cada elemento con su pareja. Puedes cambiar la selección en el mismo lado. Una pareja incorrecta cuenta como error del primer elemento elegido.','setting-help');
const counter=make('p','','setting-help'),board=make('div',undefined,'language-match-board'),feedback=make('div','','feedback'),controls=make('div',undefined,'controls'),next=make('button','Otro tablero →','primary'),finish=make('button','Terminar sesión'),restart=make('button','Nueva sesión','primary');feedback.setAttribute('role','status');board.setAttribute('aria-label','Emparejar');controls.append(next,finish,restart);const review=config.reviewErrors?make('button','Repasar errores'):null;if(review)controls.append(review);if(!config.concise)host.append(intro);host.append(counter,board,feedback,controls);
function cancel(){generation++;advancing=false;next.disabled=false;if(timer!==null)root.clearTimeout(timer);timer=null;locked=false;first=null;for(const tile of tiles){tile.button.classList.remove('is-selected','is-wrong');tile.button.setAttribute('aria-pressed','false');}}
function stats(){const length=sessionLength();counter.textContent=config.concise?wrong+(wrong===1?" error":" errores"):`${round} tableros completados · ${correct}${length?' / '+length:''} parejas acertadas · ${wrong} errores`;config.changed();}
function show(){next.hidden=Boolean(config.autoAdvance)||finished||!pairs.length||tiles.some(x=>!x.matched);finish.hidden=finished;restart.hidden=!finished;if(review)review.hidden=!finished||!mistakes.size;}
function finishSession(complete=false){cancel();if(!complete){music?.cancel?.();config.onAudioStop?.();}finished=true;board.replaceChildren();feedback.textContent=(complete?'Sesión completada: '+correct+' parejas acertadas · '+wrong+' errores.':'Sesión terminada. Las parejas sin responder no se registran.');stats();show();}
function newBoard(){boardCues=[];cancel();music?.reset();config.onAudioStop?.();const length=sessionLength();if(length&&correct>=length){finishSession(true);return;}finished=false;const items=reviewPool||config.items();let pool=config.reviewErrors?items.filter(item=>!completed.has(item.id)):items;if(config.reviewErrors&&correct>0&&!pool.length){if(length||!items.length){finishSession(true);return;}completed.clear();pool=items;}const chosen=typeof config.boardSize==='function'?config.boardSize():config.boardSize;const size=[3,4,6].includes(chosen)?chosen:3;pairs=selectPairs(pool,config.conflicts,length?Math.min(size,length-correct):size);tiles=[];board.replaceChildren();feedback.textContent=pairs.length?'Elige una tarjeta y su pareja.':'No hay elementos compatibles en esta selección.';const columns=[shuffle(pairs),shuffle(pairs)];const arranged=pairs.flatMap((_,i)=>[{item:columns[0][i],side:0},{item:columns[1][i],side:1}]);for(const {item,side} of config.mixedTiles?shuffle(arranged):arranged){const button=make('button',config.labels(item)[side],'language-match-tile');button.type='button';button.lang=config.langs[side];button.setAttribute('aria-pressed','false');button.setAttribute('aria-label',config.sideNames[side]+': '+config.labels(item)[side]);const tile={item,side,button,matched:false};button.onclick=()=>pick(tile);tiles.push(tile);board.append(button);}stats();show();}
// Auto mode waits for every earned cue in order, including the board's last MP3.
function advanceAutomatically(endSession=false){
 if(!active||finished||advancing)return;
 advancing=true;const epoch=generation;
 Promise.all(boardCues).then(()=>{
  if(!active||finished||epoch!==generation)return;
  advancing=false;
  if(endSession)finishSession(true);
  else newBoard();
 });
}
function pick(tile){if(!active||finished||locked||!tiles.includes(tile)||tile.matched||tile===first)return;if(first&&first.side===tile.side){first.button.classList.remove('is-selected');first.button.setAttribute('aria-pressed','false');first=null;}tile.button.classList.add('is-selected');tile.button.setAttribute('aria-pressed','true');if(!first){first=tile;return;}const previous=first;first=null;if(previous.item.id===tile.item.id){for(const t of [previous,tile]){t.matched=true;t.button.disabled=true;t.button.classList.remove('is-selected');t.button.classList.add('is-matched');t.button.setAttribute('aria-pressed','false');}correct++;streak++;completed.add(tile.item.id);const complete=tiles.every(x=>x.matched);if(config.onCorrectAudio){
const epoch=generation,valid=()=>active&&epoch===generation&&tiles.includes(tile)&&tile.matched;
const separateFanfare=complete&&config.fanfareAfterAudio&&typeof music?.correct==='function';
let done;const cue=new Promise(resolve=>{done=resolve;});
if(config.waitForCorrectAudio)boardCues.push(cue);
const afterAudio=()=>{
 if(!separateFanfare||!valid()){done();return;}
 try{music.correct(undefined,done);}catch{done();}
};
const after=cancelled=>{
 if(cancelled||!valid()){done();return;}
 try{Promise.resolve(config.onCorrectAudio(tile.item,{valid,automatic:true})).then(afterAudio,afterAudio);}catch{afterAudio();}
};
if(music)music.match({complete:complete&&!separateFanfare,after});else after();
}else music?.match({complete});ledger.record(app,tile.item.id,'Emparejar','correct');feedback.textContent='✓ '+config.labels(tile.item).join(' · ');if(tiles.every(x=>x.matched)){round++;feedback.textContent+=' · Tablero completo.';}const atTarget=Boolean(sessionLength()&&correct>=sessionLength());
if(config.autoAdvance&&complete){stats();show();advanceAutomatically(atTarget);return;}
if(atTarget){finishSession(true);return;}stats();show();return;}wrong++;streak=0;if(review)mistakes.set(previous.item.id,previous.item);ledger.record(app,previous.item.id,'Emparejar','wrong');stats();feedback.textContent='✕ No son pareja. Inténtalo otra vez.';locked=true;for(const t of [previous,tile])t.button.classList.add('is-wrong');const epoch=generation;timer=root.setTimeout(()=>{if(epoch!==generation||!active)return;for(const t of [previous,tile]){t.button.classList.remove('is-selected','is-wrong');t.button.setAttribute('aria-pressed','false');}locked=false;timer=null;},650);}
function activate(){active=true;if(!tiles.length)newBoard();
else if(config.autoAdvance&&!finished&&tiles.every(tile=>tile.matched)){advanceAutomatically(Boolean(sessionLength()&&correct>=sessionLength()));}
else {stats();show();}}
function deactivate(){active=false;cancel();music?.cancel?.();config.onAudioStop?.();}
function reset(items=null){boardCues=[];cancel();music?.reset();config.onAudioStop?.();tiles=[];pairs=[];round=correct=wrong=streak=0;sessionId++;finished=false;reviewPool=items;mistakes.clear();completed.clear();if(active)newBoard();}
if(review)review.onclick=()=>{if(active&&finished&&mistakes.size)reset([...mistakes.values()]);};
next.onclick=()=>{
 if(!active||finished||advancing||tiles.some(x=>!x.matched))return;
 if(!config.waitForCorrectAudio||!boardCues.length){newBoard();return;}
 const epoch=generation;
 advancing=true;next.disabled=true;
 config.waitForCue(Promise.all(boardCues)).then(()=>{
  if(epoch!==generation||!active||finished)return;
  advancing=false;next.disabled=false;newBoard();
 });
};finish.onclick=()=>{if(active)finishSession();};restart.onclick=()=>{if(active){reset();}};
return {activate,deactivate,reset,getState:()=>({correct,wrong,streak,sessionId,round,finished,length:sessionLength()})};}
const api={selectPairs,create};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.AsallamLanguageMatching=api;
})(typeof window!=='undefined'?window:globalThis);
