'use strict';
const q=s=>document.querySelector(s), qa=s=>[...document.querySelectorAll(s)];
const chapters=qa('.chapter'),toc=qa('.index a'),find=q('#find'),stat=q('#status'),all=q('#all');
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();const synth=window.speechSynthesis;synth?.getVoices();let playing=null, utterance=null;
function stop(){const old=playing;playing=null;utterance=null;synth?.cancel();if(old){old.textContent='Escuchar';old.setAttribute('aria-pressed','false')}}
function render(id,move=false){
 const selected=chapters.some(c=>c.id===id)?id:''; stop();
 for(const c of chapters){c.hidden=!!selected&&c.id!==selected;c.querySelectorAll('.block,tbody tr').forEach(x=>x.hidden=false)}
 toc.forEach(x=>x.getAttribute('href')==='#'+selected ? x.setAttribute('aria-current','location') : x.removeAttribute('aria-current'));
 all.hidden=!selected;
 if(move&&selected)document.getElementById(selected).scrollIntoView();
}
function go(id){find.value='';stat.textContent='';render(id,true)}
document.addEventListener('click',e=>{
 const l=e.target.closest('a[href^="#cap-"]');
 if(l){e.preventDefault();const hash=l.getAttribute('href');history.pushState(null,'',hash);go(hash.slice(1));return}
 const b=e.target.closest('.listen');if(!b)return;
 if(playing===b){stop();return}stop();
 const note=q('#sound-status');note.textContent='';
 const voice=synth?.getVoices().find(v=>v.lang.toLowerCase().replace('_','-')==='pt-br');
 if(!voice){note.classList.remove('sr');note.textContent='No hay una voz de portugués de Brasil disponible en este navegador.';return}
 note.classList.add('sr');const u=new SpeechSynthesisUtterance(b.dataset.phrase);u.lang='pt-BR';u.rate=.9;u.voice=voice;
 utterance=u;playing=b;b.textContent='Detener';b.setAttribute('aria-pressed','true');
 u.onend=()=>{if(utterance===u)stop()};u.onerror=()=>{if(utterance===u){stop();note.classList.remove('sr');note.textContent='No se pudo reproducir la voz del navegador.'}};synth.speak(u);
});

all.addEventListener('click',()=>{history.replaceState(null,'',location.pathname);go('')});
window.addEventListener('popstate',()=>go(location.hash.slice(1)));
render(location.hash.slice(1));
find.addEventListener('input',()=>{
 const value=normalize(find.value);render(value?'':location.hash.slice(1));if(!value){stat.textContent='';return}let total=0;
 const match=x=>normalize(x.textContent).includes(value);
 for(const c of chapters){let n=0;const title=match(c.querySelector('h2'));for(const b of c.querySelectorAll('.block')){if(b.classList.contains('table-scroll')){let rows=0;for(const t of b.querySelectorAll('tbody tr')){t.hidden=!(title||match(t));rows+=!t.hidden}b.hidden=!rows;n+=rows}else{b.hidden=!(title||match(b));n+=!b.hidden}}
 c.hidden=!n;total+=n}
 stat.textContent=total?total+' resultados en el libro.':'No encontré coincidencias.';
});
