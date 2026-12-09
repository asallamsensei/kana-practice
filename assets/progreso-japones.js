(function(root){'use strict';
const TOOLS=[
 ['kana','Kana','kana.html','caracteres practicados'],
 ['jlpt','Vocabulario JLPT','jlpt.html','palabras practicadas'],
 ['kanji','Kanji','kanji.html','kanji practicados'],
 ['oraciones','Oraciones','oraciones.html','oraciones practicadas'],
 ['turista','Turista','turista.html','elementos practicados'],
 ['anime','Canciones y series','vocabulario_series_y_anime.html','expresiones practicadas']
];
const LEVELS=['N5','N4','N3','N2','N1'];
const KEYS=['asallam-jlpt-lab-v6','asallam-jlpt-varied-v3'];
const isValidCount=x=>Number.isSafeInteger(x)&&x>=0;
function latestExams(storage){
 const results=new Map(),raw=storage.getItem(KEYS[0])??storage.getItem(KEYS[1]);
 if(!raw)return results;
 const history=JSON.parse(raw)?.history;
 if(!Array.isArray(history))return results;
 for(const h of history.slice(-30).reverse()){
  const level=typeof h?.level==='string'?h.level.toUpperCase():'';
  const full=h?.practice==='exam'||(!h?.practice&&h?.mode==='exam'&&!h?.listenOnly);
  if(!full||h?.listenOnly||!LEVELS.includes(level)||results.has(level)||!isValidCount(h.correct)||!isValidCount(h.total)||h.total===0||h.correct>h.total)continue;
  results.set(level,{correct:h.correct,total:h.total,rate:100*h.correct/h.total});
 }
 return results;
}
if(typeof module!=='undefined'&&module.exports)module.exports={latestExams,TOOLS,LEVELS};
if(!root.document)return;
const $=id=>document.getElementById(id),number=new Intl.NumberFormat('es-CO'),percent=new Intl.NumberFormat('es-CO',{style:'percent',maximumFractionDigits:0});
const n=x=>number.format(x),pct=x=>percent.format(x/100);
const make=(tag,cls='',text='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;};
function bar(rate,label){
 const track=make('span',rate===null?'track empty':'track');
 if(rate===null){track.setAttribute('aria-hidden','true');return track;}
 track.setAttribute('role','progressbar');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');
 track.setAttribute('aria-label',label);track.setAttribute('aria-valuenow',String(Math.floor(rate*100)/100));
 track.append(make('span'));track.style.setProperty('--progress',rate+'%');return track;
}
function practiceCard(entry){
 const [id,label,href,unit]=entry,c=make('article','card'),title=make('h3'),a=make('a','',label);a.href=href;
 const arrow=make('span','',' ›');arrow.setAttribute('aria-hidden','true');a.append(arrow);title.append(a);c.append(title);
 let data;try{data=root.AsallamReviews.summary(id);}catch{}
 const m=make('div','measure');
 if(!data){m.append(make('span','','Sin datos disponibles'));c.append(m,bar(null,''));return[c,false];}
 const hasTotal=isValidCount(data.total)&&data.total>0,seen=isValidCount(data.seen)?data.seen:0,practiced=seen>0;
 if(hasTotal){
  const rate=Math.min(100,100*seen/data.total);
  m.append(make('strong','',n(seen)+' / '+n(data.total)),make('span','',pct(Math.floor(rate))));
  c.append(m,bar(rate,label+': '+n(seen)+' de '+n(data.total)+' '+unit));
 }else{
  m.append(make('strong','',n(seen)),make('span','',practiced?'practicados · total no disponible':'Abre la herramienta para empezar'));
  c.append(m,bar(null,''));
 }
 return[c,practiced];
}
function redraw(){
 const cards=$('practice'),levels=$('levels');let active=0,examError=false,exams=new Map();
 cards.replaceChildren();levels.replaceChildren();
 for(const t of TOOLS){const [c,practiced]=practiceCard(t);cards.append(c);if(practiced)active++;}
 try{exams=latestExams(root.localStorage);}catch{examError=true;}
 if(exams.size)active++;
 for(const label of LEVELS){
  const score=exams.get(label),item=make('div','exam-row');
  const count=score?n(score.correct)+' / '+n(score.total):examError?'No disponible':'Sin intento';
  item.append(make('span','level',label),bar(score?.rate??null,score?label+': '+n(score.correct)+' aciertos de '+n(score.total):''),make('span',score?'value':'value missing',count));
  levels.append(item);
 }
 const max=TOOLS.length+1;
 $('active-count').textContent=n(active)+' / '+n(max);
 const steps=$('active-steps');steps.replaceChildren();
 for(let i=0;i<max;i++)steps.append(make('i',i<active?'on':''));
 $('overview').hidden=false;
}
const theme=$('theme');
function paint(){
 const light=document.documentElement.dataset.theme==='light';
 theme.textContent=light?'☾':'☀';theme.setAttribute('aria-label',light?'Cambiar a tema oscuro':'Cambiar a tema claro');theme.title=theme.getAttribute('aria-label');
}
theme.addEventListener('click',()=>{const next=document.documentElement.dataset.theme==='light'?'dark':'light';document.documentElement.dataset.theme=next;try{root.localStorage.setItem('asallam_ecosystem_theme',next);}catch{}paint();});
paint();redraw();
root.addEventListener('pageshow',redraw);root.addEventListener('storage',redraw);root.addEventListener('asallam-reviews-change',redraw);
})(typeof window!=='undefined'?window:globalThis);
