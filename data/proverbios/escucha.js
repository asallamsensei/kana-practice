/* Cinco proverbios por ronda. Los audios y los ejemplos salen del propio libro. */
(() => {
 'use strict';
 const opener=document.getElementById('open-listening');
 const $=s=>document.querySelector(s);
 const entries=[
  ['Hasta el más experto puede equivocarse.','El mono sabe trepar, pero la experiencia no elimina el riesgo de caerse.'],
  ['Vuelve a levantarte, aunque tropieces muchas veces.','Lo importante no es cuántas veces caes, sino que vuelvas a intentarlo.'],
  ['El tercer intento puede ser el que salga bien.','El proverbio anima a intentarlo otra vez; no garantiza que todo se resuelva a la tercera.'],
  ['Saca algo útil incluso de un tropiezo.','La imagen es la de alguien que se levanta de la caída llevándose algo: no deja pasar la oportunidad.'],
  ['Ten paciencia y persevera aunque el avance sea lento.','Hasta una piedra fría se entibia con el tiempo. Aquí el énfasis está en aguantar con paciencia.'],
  ['Un esfuerzo pequeño y repetido puede vencer algo difícil.','Una gota sola no perfora la piedra: el cambio viene de repetir ese pequeño golpe.'],
  ['Si tienes prisa, el camino seguro puede ser el más rápido.','Un atajo arriesgado puede hacerte perder más tiempo que un rodeo seguro.'],
  ['Levantarse temprano puede traer pequeñas ventajas.','Las tres monedas de la imagen representan una ganancia modesta, no una gran recompensa.'],
  ['Quien tiene habilidad no necesita presumir de ella.','El halcón capaz no exhibe sus garras para demostrar lo que puede hacer.'],
  ['A veces es mejor dejar algo sin decir.','No se trata de temer que te escuchen, sino de que callar puede ser la mejor elección.'],
  ['Ten cuidado: alguien podría estar escuchando o mirando.','Las paredes y los paneles simbolizan que una conversación no siempre es tan privada como parece.'],
  ['Un consejo útil puede ser difícil de aceptar.','Como un remedio amargo, algo que hace bien no siempre resulta agradable.'],
  ['La confianza no quita la necesidad de tratarse con respeto.','La cercanía no es excusa para descuidar los modales ni los límites.'],
  ['Al observar a otros, revisa también tu propia conducta.','Usa lo que ves en otras personas como espejo de lo que tú haces.'],
  ['Cada persona tiene gustos y maneras de pensar distintos.','Los diez colores representan la variedad, no la obligación de estar de acuerdo.'],
  ['La ayuda que das a otros también puede volver a ti.','No significa que ayudar haga daño al otro: subraya que la bondad también beneficia a quien la ofrece.'],
  ['Lo que hoy parece buena o mala suerte puede cambiar.','La historia del caballo muestra que el desenlace puede invertir nuestra primera impresión.'],
  ['Tendemos a idealizar lo que se nos escapó.','El pez perdido parece cada vez más grande, precisamente porque ya no podemos verlo.'],
  ['No fuerces a quedarse a quien ha decidido marcharse.','La idea es respetar su decisión, no perseguir por obligación a quien se va.'],
  ['Nadie reúne todas las virtudes a la vez.','Tener una gran capacidad no significa tenerlas todas; no hace falta ser perfecto.']
 ];
 const closeMeanings=[[2,3,4,5,6],[1,3,4,5,6],[1,2,4,5,6],[1,2,3,5,6],[1,2,3,4,6],[1,2,3,4,5],[8],[7],[10,13],[9,11,13],[10],[14],[9,10,14],[12,13],[20],[17],[16,18],[17,19],[18],[15],[24],[6,30],[24],[21,23],[2,3,5,6],[22,30],[29],[9,13],[27],[22,26],[8,16,17]];
 const shuffled=list=>{
   const result=[...list];
   for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
   return result;
 };
 const bank=window.ProverbiosFichas.map(f=>{
   const page=$('[data-kind="life"][data-unit="'+f.id+'"]');
   const natural=page?.querySelector('.translation.natural')?.textContent.trim();
   const literal=page?.querySelector('.translation:not(.natural)')?.textContent.trim();
   const phrase=page?.querySelector('.proverb[lang="ja"]');
   if(!natural||!literal||!phrase||!f.audio)return null;
   const [meaning,explanation]=entries[f.id-1]||[natural,page.querySelector('.origin')?.childNodes[1]?.textContent.trim()||natural];
   return {...f,meaning,explanation,literal,phrase};
 }).filter(Boolean);
 if(bank.length<3)return;
 const dlg=document.createElement('dialog');
 dlg.id='listening-dialog';dlg.setAttribute('aria-labelledby','listening-title');
 dlg.innerHTML='<div class="dialog-head"><h2 id="listening-title">Escucha y adivina</h2><button type="button" data-close aria-label="Cerrar Escucha y adivina">✕</button></div>'+
  '<p id="listening-counter" role="status"></p>'+
  '<div id="listening-round"><p>Escucha el proverbio. ¿Qué quiere decir?</p>'+
  '<button type="button" id="listening-play">▶ Escuchar</button><p id="listening-audio-status" role="status"></p>'+
  '<ol id="listening-options" aria-label="Elige un significado"></ol>'+
  '<section id="listening-answer" aria-labelledby="listening-verdict" hidden><h3 id="listening-verdict" tabindex="-1"></h3><div id="listening-jp"></div><p id="listening-romaji"></p><p id="listening-literal"></p><p id="listening-meaning"></p><p id="listening-explain"></p></section>'+
  '<button type="button" id="listening-next" hidden>Siguiente</button></div>'+
  '<section id="listening-summary" hidden><h3 id="listening-score" tabindex="-1"></h3><p id="listening-end"></p>'+
  '<div class="listening-actions"><button type="button" id="listening-review">Repasar mis errores</button><button type="button" id="listening-new">Nueva ronda</button></div></section>';
 document.body.append(dlg);
 const el=id=>dlg.querySelector('#listening-'+id);
 let round=[], pos=0, correct=0, missed=[], waiting=false, reviewing=false, audio=null, audioPlayed=false, choices=[];
 function stopAudio(){
   if(audio){const old=audio;audio=null;old.pause();old.removeAttribute('src');old.load();}
   el('play').textContent=audioPlayed?'▶ Escuchar otra vez':'▶ Escuchar';
   el('play').setAttribute('aria-pressed','false');
 }
 function newQuestion(focus){
   stopAudio();audioPlayed=false;waiting=true;
   const q=round[pos], banned=new Set(closeMeanings[q.id-1]||[]);
   const other=bank.filter(f=>f.id!==q.id && f.meaning!==q.meaning);
   const preferred=shuffled(other.filter(f=>!banned.has(f.id)));
   const distinct=[...preferred,...other].filter((f,i,a)=>a.findIndex(g=>g.meaning===f.meaning)===i);
   choices=shuffled([q,...distinct.slice(0,2)]);
   el('counter').textContent=(reviewing?'Repaso':'Ronda')+' · '+(pos+1)+' de '+round.length;
   el('play').textContent='▶ Escuchar';el('audio-status').textContent='';
   el('answer').hidden=true;el('jp').replaceChildren();el('romaji').textContent='';el('literal').textContent='';el('meaning').textContent='';el('explain').textContent='';
   el('next').hidden=true;el('summary').hidden=true;el('round').hidden=false;
   el('options').replaceChildren(...choices.map((f,i)=>{
     const li=document.createElement('li'), b=document.createElement('button');
     b.type='button';b.dataset.choice=i;b.textContent=f.meaning;li.append(b);return li;
   }));
   if(focus)el('play').focus();
 }
 function start(items,review=false,focus=true){
   round=shuffled(items);pos=0;correct=0;missed=[];reviewing=review;
   newQuestion(focus);
 }
 el('play').addEventListener('click',async()=>{
   if(audio){stopAudio();el('audio-status').textContent='';return;}
   window.dispatchEvent(new Event('proverbios-stop-audio'));
   const playing=new Audio(round[pos].audio);audio=playing;
   el('play').textContent='■ Detener';el('play').setAttribute('aria-pressed','true');
   el('audio-status').textContent='Cargando audio…';
   const fail=()=>{
     if(audio!==playing)return;
     stopAudio();el('audio-status').textContent='No se pudo reproducir. Pulsa Escuchar para volver a intentar.';
   };
   playing.addEventListener('error',fail,{once:true});
   playing.addEventListener('playing',()=>{
     if(audio!==playing)return;audioPlayed=true;el('audio-status').textContent='';
   });
   playing.addEventListener('ended',()=>{if(audio===playing)stopAudio();},{once:true});
   try{await playing.play();}catch(_){fail();}
 });
 el('options').addEventListener('click',e=>{
   const option=e.target.closest('[data-choice]');
   if(!option||!waiting)return;
   waiting=false;
   const q=round[pos], picked=choices[Number(option.dataset.choice)], right=picked.id===q.id;
   if(right)correct++;else missed.push(q);
   for(const b of el('options').querySelectorAll('button')){
     b.disabled=true;
     if(choices[Number(b.dataset.choice)].id===q.id)b.classList.add('is-correct');
     else if(b===option)b.classList.add('is-incorrect');
   }
   el('verdict').textContent=right?'¡Acertaste!':'Esta vez no';
   el('jp').replaceChildren(q.phrase.cloneNode(true));
   el('romaji').textContent=q.romaji;
   el('literal').textContent='Literal: '+q.literal;
   el('meaning').textContent='Significado: '+q.meaning;
   el('explain').textContent=q.explanation===q.meaning?'':q.explanation;
   el('answer').hidden=false;
   el('next').textContent=pos===round.length-1?'Ver resultado':'Siguiente';
   el('next').hidden=false;el('verdict').focus();
 });
 el('next').addEventListener('click',()=>{
   if(waiting)return;
   if(pos<round.length-1){pos++;newQuestion(true);return;}
   stopAudio();el('round').hidden=true;el('summary').hidden=false;
   el('counter').textContent=reviewing?'Repaso terminado':'Ronda terminada';
   el('score').textContent=correct+' de '+round.length+' correctas';
   el('end').textContent=missed.length?'Puedes repetir solo las preguntas que fallaste.':'¡No quedó ninguna por repasar!';
   el('review').hidden=!missed.length;el('score').focus();
 });
 el('review').addEventListener('click',()=>{if(missed.length)start([...missed],true);});
 el('new').addEventListener('click',()=>start(shuffled(bank).slice(0,5)));
 opener.addEventListener('click',()=>{
   window.dispatchEvent(new Event('proverbios-stop-audio'));
   if(!round.length)start(shuffled(bank).slice(0,5),false,false);
   dlg.showModal();
   if(!el('summary').hidden)el('score').focus();
   else if(!waiting)el('verdict').focus();
   else el('play').focus();
 });
 dlg.addEventListener('close',()=>{stopAudio();el('audio-status').textContent='';});
 window.addEventListener('pagehide',stopAudio);
 opener.hidden=false;
})();
