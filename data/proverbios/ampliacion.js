/* Material nuevo: usa la misma estructura editorial, sin reescribir las veinte unidades iniciales. */
(function(root){
 'use strict';
 const pad=n=>String(n).padStart(2,'0');
 const yuki=new Set([21,23,24,26,27,28,30,31]);
 const el=(tag,children=[],attrs='')=>({etiqueta:tag,contenido:children,...(attrs?{atributos_html:' '+attrs}:{})});
 const cls=(tag,c,children=[],attrs='')=>el(tag,children,'class="'+c+'"'+(attrs?' '+attrs:''));
 const links=href=>'href="'+href+'" target="_blank" rel="noopener noreferrer"';
 const folio=()=>cls('footer','folio',[el('span',['Asallam Sensei · Desapendéjate']),cls('span','page-num',[{folio:true}])]);
 const head=(label,stage)=>cls('header','page-head',[cls('span','eyebrow',[label]),cls('span','stage',[stage])]);
 const practiceHeading=(a,b)=>cls('div','practice-heading',[el('span',[a]),el('span',[b])]);
 const reading=(c,k)=>el('ruby',[c,el('rp',['（']),el('rt',[k]),el('rp',['）'])]);
 const sourceName=u=>u.source.includes('kanjipedia.jp')?'Kanjipedia ↗':'Kotobank · diccionarios japoneses ↗';
 const square=(c='',kind='')=>cls('span','square'+(kind?' '+kind:''),c?[cls('span','practice-glyph',[c])]:[],'aria-hidden="true"');
 const grid=(n,chars=[],lang=true,c='squares')=>cls('div',c,[...chars.map(x=>square(x,'model')),...chars.map(x=>square(x,'trace')),...Array.from({length:n-2*chars.length},()=>square())],lang?'lang="ja"':'');
 function stage(u,type,suffix,label,content,moreStyle=''){
   const n=pad(u.id), category='Más proverbios · Proverbio '+n;
   return {id:'p'+n+'-'+suffix,tipo:type,clase:type,unidad:u.id,unidades:String(u.id),estilo:'--accent:#a81421'+moreStyle,etiqueta_accesible:'Página {pagina}: '+category,previo_html:'\n',contenido:[head(category,label),cls('div','page-content',content),folio()]};
 }
 function build(u) {
   const id=u.id,n=pad(id),note='respuesta-'+n;
   const kana=u.ruby.map(p=>p.at(-1)).join('');
   if(kana!==u.kana||u.ruby.map(p=>p[0]).join('')!==u.jp||!/^https:\/\/(?:kotobank\.jp|www\.kanjipedia\.jp)\//.test(u.source))throw Error('Ficha nueva no válida: '+id);
   const ficha={id,jp:u.jp,kana,romaji:u.romaji,title:u.title,speech:kana,synthetic:true,habits:u.habits,audio:'data/proverbios/'+id+(yuki.has(id)?'-yuki':'')+'.mp3'};
   const translation=(label,text,c)=>el('div',[cls('span','label',[label]),cls('p',c,[text])]);
   const life=stage(u,'life','vida','01 / 03 · Comprende',[
    cls('div','unit-title',[cls('span','unit-number',[n]),el('h2',[u.title])]),
    cls('div','proverb-block',[
      cls('p','proverb jp',u.ruby.map(([c,k])=>k?reading(c,k):c),'lang="ja"'),
      cls('p','romaji',[u.romaji]),
      cls('div','reading-tools screen-only',[cls('button','listen',['▶',' Escuchar'],'type="button" data-audio="'+id+'" aria-label="Escuchar proverbio '+id+'"'),cls('span','audio-note',['MP3 o voz japonesa'],'id="audio-note-'+id+'" role="status"')])
    ]),
    cls('div','translations',[translation('LITERAL · QUÉ DICE',u.literal,'translation'),translation('NATURAL · QUÉ QUIERE DECIR',u.natural,'translation natural')]),
    cls('div','origin',[el('b',['Origen o imagen']),u.origin]),
    cls('div','life-columns',[el('div',[el('h3',['Llévalo a tu vida']),el('p',[u.life])]),el('div',[el('h3',['El error que podemos evitar']),el('p',[u.error])])]),
    cls('div','your-turn',[el('h3',['Ahora te toca']),el('label',[u.prompt],'for="'+note+'"'),cls('textarea','answer',[],'id="'+note+'" data-note="'+note+'" maxlength="600" rows="2"'),cls('div','print-answer',[],'data-print-note="'+note+'"')]),
    cls('div','habits-proposed',[el('h3',['Del proverbio al hábito · elige, adapta o crea']),cls('p','examples-label',['Ejemplos:']),cls('ul','habit-examples',u.habits.map(h=>el('li',[h]))),cls('p','habit-destination',['Al final del libro tienes un calendario para seguirlo.'])])
   ]);
   const kanaByChar=new Map(u.ruby.filter(p=>p.length===2&&Array.from(p[0]).length===1));
   const vocab=stage(u,'vocabulary','japones','02 / 03 · Descubre',[
     cls('div','vocab-intro',[cls('h2','vocab-title',['El japonés, pieza a pieza']),cls('p','mini-proverb jp',[u.jp],'lang="ja"')]),
     cls('section','vocab-words',[el('h3',['Palabras de la frase']),cls('table','vocab-table',[
      el('thead',[el('tr',['Palabra','Lectura','Qué significa aquí'].map(h=>el('th',[h],'scope="col"')))]),
      el('tbody',u.words.map(([jp,ka,rj,es])=>el('tr',[cls('td','jp',[jp],'lang="ja"'),el('td',[cls('span','kana',[ka],'lang="ja"'),cls('span','romaji extra-help',[rj])]),el('td',[es])])))
     ])]),
     cls('section','vocab-kanji',[el('h3',['Kanji sin complicarte']),cls('p','table-caption',['Lectura y significado en esta frase. Aprende los compuestos como palabras completas.']),cls('div','kanji-grid',
       u.kanji.map(([c,es])=>cls('div','kanji-card',[cls('span','kanji-big',[c],'lang="ja"'),el('div',[cls('span','reading',[kanaByChar.get(c)||''],'lang="ja"'),cls('p','meaning',[es])])]))
     )]),
     cls('div','grammar',[el('h3',['La pequeña clave']),u.grammar]),
     cls('p','source-line',['Fuente: ',el('a',[sourceName(u)],links(u.source)),' · '+n])
   ]);
   const words=u.words.map(w=>w[0]).filter(w=>/\p{Script=Han}/u.test(w)&&Array.from(w).length<=3).slice(0,3);
   const practice=stage(u,'practice','practica','03 / 03 · Practica',[
    cls('div','practice-intro-group',[el('h2',['De la vista a la mano']),cls('p','practice-intro',['Observa el orden de los trazos en el primer modelo. Repasa las letras grises y continúa en los cuadros vacíos: un carácter por cuadro.'])]),
    cls('section','practice-words-section',[practiceHeading('01 · Palabras','Mira → repasa → escribe'),...words.map(w=>cls('div','practice-word',[cls('div','word-label jp',[w],'lang="ja"'),grid(8,Array.from(w))]))]),
    cls('section','practice-kanji-section',[practiceHeading('02 · Kanji','Observa la forma y el espacio'),cls('div','practice-kanji',u.kanji.map(([c,es])=>el('div',[cls('div','mini-label',[es]),grid(5,[c],true,'squares jp')])))]),
    cls('section','practice-extra',[practiceHeading('03 · Repaso extra','Repite lo que quieras practicar'),cls('div','extra-squares',[grid(8,[],false),grid(8,[],false)])])
   ],';--practice-cols:8;--kanji-cols:5');
   return {ficha,paginas:[life,vocab,practice]};
 }
 function extend(bank,items){
   if(!Array.isArray(items)||items.length!==11||items.some((u,i)=>u.id!==21+i))throw Error('Faltan proverbios nuevos.');
   bank.grupos.unidades.push(...items.map(build));
   const refs=bank.grupos.referencias;
   // Una hoja por grupo para que las referencias sigan legibles en el PDF.
   for(let i=0;i<items.length;i+=6){
     const group=items.slice(i,i+6), id='fuentes-'+(refs.length+1), range=group[0].id+'–'+group.at(-1).id;
     refs.push({id,tipo:'references',clase:'references',unidad:0,unidades:'0',estilo:'--accent:#a81421',
       etiqueta_accesible:'Página {pagina}: Fuentes · '+range,previo_html:'\n',
       contenido:[head('Para seguir explorando','Referencias editoriales'),cls('div','page-content',[
         el('h2',['Fuentes · Proverbios '+range]),cls('p','references-intro',['Lecturas y significados contrastados en diccionarios japoneses.']),
         cls('ol','reference-list',group.map(u=>el('li',[cls('span','ref-jp',[pad(u.id)+' · '+u.jp],'lang="ja"'),cls('a','ref-link',[sourceName(u)],links(u.source))]))),
         ...(i===0?[cls('p','reference-note',['Audios 21–31: voz sintética japonesa. Yuki (TTSMaker) y Open JTalk (22, 25 y 29; CC BY 3.0). ',el('a',['Créditos y licencia ↗'],links('data/proverbios/creditos-audio-yuki.txt'))])]:[])
       ]),folio()]});
     bank.orden_paginas.push(id);
   }
   const guide=bank.grupos.inicio.find(p=>p.id==='guia');
   function revise(ns){for(const o of ns)if(o&&Array.isArray(o.contenido)){
     o.contenido=o.contenido.map(t=>typeof t==='string'?t.replace('repartidos en cinco hojas','repartidos en ocho hojas'):t);
     revise(o.contenido);
   }}
   if(guide)revise(guide.contenido);
   return bank;
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={extend};
 else root.ProverbiosAmpliacion={extend};
})(typeof window==='undefined'?globalThis:window);
