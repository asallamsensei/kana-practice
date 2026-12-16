'use strict';
const q=s=>document.querySelector(s), qa=s=>[...document.querySelectorAll(s)];
const chapters=qa('.chapter'),toc=qa('.index a'),find=q('#find'),stat=q('#status'),all=q('#all'),index=q('#indice');
const pillars=qa('.book-pillar');
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s+/g,' ').trim();
const synth=window.speechSynthesis;
synth?.getVoices();
const saludosMp3=new Map(Object.entries({"olá!":"ola.mp3","oi!":"oi.mp3","bom dia!":"bom-dia.mp3","boa tarde!":"boa-tarde.mp3","boa noite!":"boa-noite.mp3","beleza?":"beleza.mp3","tudo bem?":"tudo-bem.mp3","tudo bom?":"tudo-bom.mp3","como vai?":"como-vai.mp3","tudo certo?":"tudo-certo.mp3","tudo bem! e você?":"tudo-bem-e-voce.mp3","tudo ótimo!":"tudo-otimo.mp3","mais ou menos.":"mais-ou-menos.mp3","tudo certo!":"tudo-certo-resposta.mp3","vou levando.":"vou-levando.mp3","dado":"dado.mp3","doce":"doce.mp3","duro":"duro.mp3","dia":"dia.mp3","dinheiro":"dinheiro.mp3","diferente":"diferente.mp3","empurrando com a barriga!":"empurrando-com-a-barriga.mp3","tchau!":"tchau.mp3","até logo!":"ate-logo.mp3","até mais!":"ate-mais.mp3","adeus!":"adeus.mp3","falou!":"falou.mp3","até amanhã!":"ate-amanha.mp3","a gente se vê!":"a-gente-se-ve.mp3","boa sorte!":"boa-sorte.mp3"}));
const frasesMp3=new Map(Object.entries({"onde posso pegar minha mala?":"onde-posso-pegar-minha-mala.mp3","o café da manhã está incluído?":"o-cafe-da-manha-esta-incluido.mp3","o quarto tem ar-condicionado?":"o-quarto-tem-ar-condicionado.mp3","como chego neste endereço?":"como-chego-neste-endereco.mp3","onde fica a estação de metrô mais próxima?":"onde-fica-a-estacao-de-metro-mais-proxima.mp3","com licença, pode me ajudar?":"com-licenca-pode-me-ajudar.mp3","tem uma padaria perto daqui?":"tem-uma-padaria-perto-daqui.mp3","quanto custa isso?":"quanto-custa-isso.mp3","aceita cartão?":"aceita-cartao.mp3","posso experimentar?":"posso-experimentar.mp3","perdi meu passaporte. o que eu faço?":"perdi-meu-passaporte-o-que-eu-faco.mp3","preciso de um médico. onde tem um hospital?":"preciso-de-um-medico-onde-tem-um-hospital.mp3","socorro! chame a polícia!":"socorro-chame-a-policia.mp3","esse ônibus vai para o centro?":"esse-onibus-vai-para-o-centro.mp3","preciso preencher algum formulário?":"preciso-preencher-algum-formulario.mp3","meu voo foi cancelado, o que posso fazer?":"meu-voo-foi-cancelado-o-que-posso-fazer.mp3","posso levar essa mala como bagagem de mão?":"posso-levar-essa-mala-como-bagagem-de-mao.mp3","onde posso pegar um táxi ou pedir um carro por aplicativo?":"onde-posso-pegar-um-taxi-ou-pedir-um-carro-por-aplicativo.mp3","tenho uma reserva em nome de leyla.":"tenho-uma-reserva-em-nome-de-leyla.mp3","o wi-fi é gratuito? qual a senha?":"o-wi-fi-e-gratuito-qual-a-senha.mp3","você pode chamar um táxi para mim, por favor?":"voce-pode-chamar-um-taxi-para-mim-por-favor.mp3","tem um ponto de ônibus aqui perto?":"tem-um-ponto-de-onibus-aqui-perto.mp3","quanto custa o ônibus?":"quanto-custa-o-onibus.mp3","onde fica este lugar?":"onde-fica-este-lugar.mp3","onde tem um supermercado?":"onde-tem-um-supermercado.mp3","pode me ajudar? estou perdida.":"pode-me-ajudar-estou-perdida.mp3","tem desconto para turista?":"tem-desconto-para-turista.mp3","tem uma agência do banco santander por aqui?":"tem-uma-agencia-do-banco-santander-por-aqui.mp3","fui assaltada. o que eu faço?":"fui-assaltada-o-que-eu-faco.mp3","onde fica a embaixada da colômbia?":"onde-fica-a-embaixada-da-colombia.mp3"}));
const origenMp3=new Map(Object.entries({"açaí":"acai.mp3","maçã":"maca.mp3","licença":"licenca.mp3","coração":"coracao.mp3","diferença":"diferenca.mp3","desgraça":"desgraca.mp3","faça":"faca-hacer.mp3","educação":"educacao.mp3","começar":"comecar.mp3","almoçar":"almocar.mp3","força":"forca.mp3","recepção":"recepcao.mp3","braço":"braco.mp3","dança":"danca.mp3","atração":"atracao.mp3","praça":"praca.mp3","açúcar":"acucar.mp3","adoçar":"adocar.mp3","vinho":"vinho.mp3","jaiminho":"jaiminho.mp3","farinha":"farinha.mp3","ganhar":"ganhar.mp3","minha":"minha.mp3","montanha":"montanha.mp3","tamanho":"tamanho.mp3","chiquinha":"chiquinha.mp3","rainha":"rainha.mp3","vizinha":"vizinha.mp3","sonho":"sonho.mp3","carinho":"carinho.mp3","banho":"banho.mp3","senhor":"senhor.mp3","manhã":"manha.mp3","sozinha":"sozinha.mp3","senhora":"senhora.mp3","café da manhã":"cafe-da-manha.mp3","avó":"avo-abuela.mp3","prova":"prova.mp3","resolver":"resolver.mp3","avô":"avo-abuelo.mp3","verdade":"verdade.mp3","voltar":"voltar.mp3","lavar":"lavar.mp3","ovelha":"ovelha.mp3","favor":"favor.mp3","velho":"velho.mp3","chuva":"chuva.mp3","serviço":"servico.mp3","movimento":"movimento.mp3","revolução":"revolucao.mp3","viajar":"viajar.mp3","violão":"violao.mp3","visão":"visao.mp3","viver":"viver.mp3"}));
const numerosMp3=new Map(Object.entries({"zero":"zero.mp3","um":"um.mp3","uma":"uma.mp3","dois":"dois.mp3","duas":"duas.mp3","três":"tres.mp3","quatro":"quatro.mp3","cinco":"cinco.mp3","seis":"seis.mp3","sete":"sete.mp3","oito":"oito.mp3","nove":"nove.mp3","dez":"dez.mp3","onze":"onze.mp3","doze":"doze.mp3","treze":"treze.mp3","quatorze":"quatorze.mp3","quinze":"quinze.mp3","dezesseis":"dezesseis.mp3","dezessete":"dezessete.mp3","dezoito":"dezoito.mp3","dezenove":"dezenove.mp3","vinte":"vinte.mp3","trinta":"trinta.mp3","quarenta":"quarenta.mp3","cinquenta":"cinquenta.mp3","sessenta":"sessenta.mp3","setenta":"setenta.mp3","oitenta":"oitenta.mp3","noventa":"noventa.mp3","cem":"cem.mp3","duzentos":"duzentos.mp3","duzentas":"duzentas.mp3","trezentos":"trezentos.mp3","trezentas":"trezentas.mp3","quatrocentos":"quatrocentos.mp3","quatrocentas":"quatrocentas.mp3","quinhentos":"quinhentos.mp3","quinhentas":"quinhentas.mp3","seiscentos":"seiscentos.mp3","seiscentas":"seiscentas.mp3","setecentos":"setecentos.mp3","setecentas":"setecentas.mp3","oitocentos":"oitocentos.mp3","oitocentas":"oitocentas.mp3","novecentos":"novecentos.mp3","novecentas":"novecentas.mp3","mil":"mil.mp3","dois mil":"dois-mil.mp3","dez mil":"dez-mil.mp3","cem mil":"cem-mil.mp3","um milhão":"um-milhao.mp3","cento e um":"cento-e-um.mp3","cento e dois":"cento-e-dois.mp3","vinte e três":"vinte-e-tres.mp3","um café":"um-cafe.mp3","uma água":"uma-agua.mp3","dois cafés":"dois-cafes.mp3","duas águas":"duas-aguas.mp3","cem reais":"cem-reais.mp3","duzentos reais":"duzentos-reais.mp3","duzentas pessoas":"duzentas-pessoas.mp3","meio":"meio.mp3","meia":"meia.mp3","um terço":"um-terco.mp3","um quarto":"um-quarto.mp3","um oitavo":"um-oitavo.mp3","um e meio":"um-e-meio.mp3","uma e meia":"uma-e-meia.mp3","um meio":"um-meio.mp3","meio quilo":"meio-quilo.mp3","meia hora":"meia-hora.mp3","um quilo e meio":"um-quilo-e-meio.mp3","uma hora e meia":"uma-hora-e-meia.mp3","me dá um, por favor.":"me-da-um-por-favor.mp3","quero dois, por favor.":"quero-dois-por-favor.mp3","quero três desses.":"quero-tres-desses.mp3","uma mesa para dois, por favor.":"uma-mesa-para-dois-por-favor.mp3","isso custa trinta e cinco reais.":"isso-custa-trinta-e-cinco-reais.mp3","pegue o ônibus vinte e três.":"pegue-o-onibus-vinte-e-tres.mp3","o ônibus sai às oito e meia.":"o-onibus-sai-as-oito-e-meia.mp3","o hotel fica a duas quadras daqui.":"o-hotel-fica-a-duas-quadras-daqui.mp3","me vê um café e dois pães, por favor.":"me-ve-um-cafe-e-dois-paes-por-favor.mp3","quero meio quilo de queijo.":"quero-meio-quilo-de-queijo.mp3"}));
const numerosAudio=q("#numeros-audio-completo");
let playing=null,utterance=null,recording=null,errorButton=null,errorNote=null;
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
 numerosAudio?.pause();
 const old=playing;playing=null;utterance=null;
 if(recording){const a=recording;recording=null;a.onended=null;a.onerror=null;a.pause();}
 synth?.cancel();clearAudioError();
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
 const mp3=b.closest('#cap-01')?origenMp3:b.closest('#cap-02')?saludosMp3:b.closest('#cap-03')?frasesMp3:b.closest('#cap-04')?numerosMp3:null;
 if(mp3){
  const file=mp3.get(b.dataset.phrase.normalize('NFC').toLowerCase().trim());
  if(file){
   const a=new Audio(new URL('data/portugues/'+encodeURIComponent(file),document.baseURI));
   recording=a;markPlaying(b);
   const fallback=()=>{
    if(recording!==a)return;
    stop();if(b.closest('#cap-04'))announceError(b,'No se pudo reproducir el MP3.');else speakPortuguese(b);
   };
   a.onended=()=>{if(recording===a)stop()};
   a.onerror=fallback;
   try{a.play().catch(fallback)}catch(_){fallback()}
   return;
  }
 }
 if(b.closest('#cap-04'))announceError(b,'No hay MP3 para esta entrada.');else speakPortuguese(b);
});
numerosAudio?.addEventListener('play',()=>{if(playing){const a=recording;recording=null;if(a){a.onended=null;a.onerror=null;a.pause()}const b=playing;playing=null;utterance=null;synth?.cancel();clearAudioError();b.textContent='Escuchar';b.setAttribute('aria-label',b.dataset.label);b.setAttribute('aria-pressed','false')}});
function markPlaying(b){
 playing=b;b.dataset.label=b.getAttribute('aria-label');b.textContent='Detener';
 b.setAttribute('aria-label','Detener '+b.dataset.phrase);b.setAttribute('aria-pressed','true');
}
function speakPortuguese(b){
 const voice=synth?.getVoices().find(v=>v.lang.toLowerCase().replace('_','-')==='pt-br');
 if(!voice){announceError(b,'Este navegador no tiene una voz de portugués de Brasil.');return}
 try{
  const u=new SpeechSynthesisUtterance(b.dataset.phrase);u.lang='pt-BR';u.rate=.9;u.voice=voice;
  utterance=u;markPlaying(b);
  u.onend=()=>{if(utterance===u)stop()};
  u.onerror=()=>{if(utterance===u){stop();announceError(b,'No se pudo reproducir la voz del navegador.')}};
  synth.speak(u);
 }catch(_){stop();announceError(b,'No se pudo reproducir la voz del navegador.')}
}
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
