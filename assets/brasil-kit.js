'use strict';
const q=s=>document.querySelector(s), qa=s=>[...document.querySelectorAll(s)];
const chapters=qa('.chapter'),toc=qa('.index a'),find=q('#find'),stat=q('#status'),all=q('#all'),index=q('#indice');
const pillars=qa('.book-pillar');
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s+/g,' ').trim();
const synth=window.speechSynthesis;
synth?.getVoices();
let playing=null,utterance=null,errorButton=null,errorNote=null;
for(const c of chapters)c.querySelector('.section-title').tabIndex=-1;
index.querySelector('h2').tabIndex=-1;
const sourceText=el=>{
 const c=el.cloneNode(true);
 c.querySelectorAll('button,[role="status"]').forEach(x=>x.remove());
 c.querySelectorAll('br').forEach(x=>x.replaceWith(' '));
 const cells=[...c.querySelectorAll('td,th')];
 return normalize(cells.length?cells.map(v=>v.textContent).join(' '):c.textContent);
};
const searchable=chapters.map(c=>({
 c,title:sourceText(c.querySelector('.section-title')),
 blocks:[...c.querySelectorAll('.block')].map(b=>{
  const body=b.querySelector('tbody');
  if(!body)return {b,text:sourceText(b)};
  const rows=[...body.rows];
  const header=sourceText(b.querySelector('thead')||document.createElement('div'));
  // Group listenable source rows with their continuations (gloss, note, or example).
  // If cells span rows, filtering individual rows alters column assignment.
  const spans=rows.some(r=>[...r.cells].some(td=>td.rowSpan>1));
  const groups=[];let group=[];
  for(const r of rows){
   if(!spans&&group.length&&
      (r.querySelector('.listen')||!group[0].querySelector('.listen'))) {
      groups.push(group);group=[];
   }
   group.push(r);
  }
  if(group.length)groups.push(group);
  return {b,header,groups:groups.map(rows=>({rows,text:rows.map(sourceText).join(' ')}))};
 })
}));
function clearAudioError(){
 if(errorButton)errorButton.removeAttribute('aria-describedby');
 errorNote?.remove();errorNote=null;errorButton=null;
}
function stop(){
 const old=playing;playing=null;utterance=null;synth?.cancel();clearAudioError();
 if(old){old.textContent='Escuchar';old.setAttribute('aria-label',old.dataset.label);old.setAttribute('aria-pressed','false')}
}
function announceError(button,message){
 clearAudioError();
 errorNote=document.createElement('span');errorNote.className='audio-error';errorNote.id='audio-error-current';
 errorNote.setAttribute('role','status');button.after(errorNote);errorNote.textContent=message;
 errorButton=button;button.setAttribute('aria-describedby',errorNote.id);
}
function render(id){
 const selected=[...chapters,...pillars].some(c=>c.id===id)?id:'';stop();
 for(const c of chapters){
  c.hidden=!!selected&&c.id!==selected&&c.closest('.book-pillar').id!==selected;
  c.querySelectorAll('.block,tbody tr').forEach(x=>x.hidden=false);
 }
 syncPillars();
 toc.forEach(x=>x.getAttribute('href')==='#'+selected?x.setAttribute('aria-current','location'):x.removeAttribute('aria-current'));
 all.hidden=!selected;
}
function syncPillars(){for(const p of pillars)p.hidden=!p.querySelector('.chapter:not([hidden])');}
function focusSection(el,scroll=true){
 const heading=el?.querySelector('h2,.section-title');if(!heading)return;
 heading.focus({preventScroll:true});if(scroll)el.scrollIntoView();
}
function go(id,move=false){
 find.value=''; stat.textContent='';render(id);
 if(move&&id)focusSection(document.getElementById(id));
}
function navigate(hash){
 if(location.hash!==hash)history.pushState(null,'',hash);
 go(hash.slice(1),true);
}
document.addEventListener('click',e=>{
 const l=e.target.closest('a[href^="#cap-"],a[href^="#pilar-"],a[href="#apendice"],a[href="#indice"]');
 if(l&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();navigate(l.getAttribute('href'));return}
 const b=e.target.closest('.listen');if(!b)return;
 if(playing===b){stop();return}stop();
 const voice=synth?.getVoices().find(v=>v.lang.toLowerCase().replace('_','-')==='pt-br');
 if(!voice){announceError(b,'Este navegador no tiene una voz de portugués de Brasil.');return}
 try{
  const u=new SpeechSynthesisUtterance(b.dataset.phrase);u.lang='pt-BR';u.rate=.9;u.voice=voice;
  utterance=u;playing=b;b.dataset.label=b.getAttribute('aria-label');b.textContent='Detener';
  b.setAttribute('aria-label','Detener '+b.dataset.phrase);b.setAttribute('aria-pressed','true');
  u.onend=()=>{if(utterance===u)stop()};
  u.onerror=()=>{if(utterance===u){stop();announceError(b,'No se pudo reproducir la voz del navegador.')}};
  synth.speak(u);
 }catch(_){stop();announceError(b,'No se pudo reproducir la voz del navegador.')}
});
all.addEventListener('click',()=>{
 history.replaceState(null,'',location.pathname+location.search);
 go('');find.focus({preventScroll:true});
});
window.addEventListener('popstate',()=>go(location.hash.slice(1),!!location.hash));
render(location.hash.slice(1));
if(location.hash.match(/^#(?:cap-\d+|pilar-[1-4]|apendice)$/))document.getElementById(location.hash.slice(1))?.scrollIntoView();
find.addEventListener('input',()=>{
 const value=normalize(find.value);render(value?'':location.hash.slice(1));
 if(!value){stat.textContent='';return}
 let total=0;
 for(const {c,title,blocks} of searchable){
  let n=0;
  const pillarTitle=normalize(c.closest('.book-pillar').querySelector('.pillar-heading').textContent);
  const matchTitle=title.includes(value)||pillarTitle.includes(value);
  for(const {b,text,header,groups} of blocks){
   if(groups){
    let found=0;const showAll=matchTitle||header.includes(value);
    for(const g of groups){const visible=showAll||g.text.includes(value);for(const r of g.rows)r.hidden=!visible;found+=visible;}
    b.hidden=!found;n+=found;
   }else{b.hidden=!(matchTitle||text.includes(value));n+=!b.hidden}
  }
  c.hidden=!n;total+=n;
 }
 syncPillars();
 stat.textContent=total?total+(total===1?' resultado en el libro.':' resultados en el libro.'):'No encontré coincidencias.';
});
