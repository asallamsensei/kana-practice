/* Palabra del día. A single Canvas renders the preview and the exact PNG. */
(function(root){
'use strict';
const TZ='America/Bogota';
const FORMATS={'1-1':[1080,1080],'3-4':[1080,1440],'9-16':[1080,1920],'4-5':[1080,1350]};
const BACKGROUND_FORMATS=['1-1','3-4','9-16'];
const MAX_CHARACTERS=300,CAST_RELEASE='nombres-limpios-20270102';
const THEMES=[
 {name:'Durazno y lavanda',base:'#fbefd9',top:'#f7e4d4',mid:'#f1e5fb',accent:'#8c4765',doodle:'#df8da6',ink:'#32283f',panel:'#fffaf0f1',soft:'#5e4263'},
 {name:'Laguna menta',base:'#fff2dd',top:'#e2f0dc',mid:'#d5ebf1',accent:'#28695c',doodle:'#86bba7',ink:'#263a38',panel:'#fffff1f3',soft:'#3c625d'},
 {name:'Tinta y miel',base:'#fdf0d6',top:'#f4dfab',mid:'#f3e2cb',accent:'#8c552b',doodle:'#d39e6f',ink:'#3f2e29',panel:'#fffbecf1',soft:'#684c3b'},
 {name:'Sakura',base:'#fcf0df',top:'#f8dbe2',mid:'#efdbea',accent:'#913f64',doodle:'#df93ac',ink:'#40273a',panel:'#fff8f0f1',soft:'#6b4157'},
 {name:'Cielo de papel',base:'#fbf0e1',top:'#e1e7f8',mid:'#e7ddfa',accent:'#50509a',doodle:'#a6a4d4',ink:'#302b4b',panel:'#fffaf0f1',soft:'#4f4673'},
 {name:'Lápiz terracota',base:'#fcf0e3',top:'#efdec8',mid:'#f9dcc8',accent:'#874c3e',doodle:'#d69a85',ink:'#422d34',panel:'#fff9eff1',soft:'#624352'}
];
const LABELS={word:'Palabra',phrase:'Frase',kanji:'Kanji','kanji-approved':'Kanji'};
const KANJI_RE=/\p{Script=Han}/u;
const JP_FONT='"Noto Sans CJK JP", "Noto Sans JP", "Hiragino Sans", "Yu Gothic", Meiryo, sans-serif';
const LATIN_FONT='system-ui, sans-serif';
const KLEE_FONT='"Tarjetitas Klee", "Noto Serif CJK JP", "Noto Serif JP", '+JP_FONT;
const STROKE_MODES=['auto','soft','strong','off'];
const isModern=style=>style===2||style===3||style===4;
const styled=style=>style===3||style===4;
const CARD_FONTS=[
 {name:'Redonda',family:'"Tarjetitas Comic", "Trebuchet MS", system-ui, sans-serif'},
 {name:'Editorial',family:'"Tarjetitas Fraunces", Georgia, serif'},
 {name:'Moderna',family:'"Tarjetitas Lectura", system-ui, sans-serif'},
 {name:'Cartel',family:'"DejaVu Sans", system-ui, sans-serif'}
];
const COMPOSITIONS=['Centrada','En diagonal','Escalonada'];
const LANGUAGE_FLAGS=['ja','es','en','pt','zh','ko'];
function modernDesign(day,itemId,revision,format,lists,palette,formatKey,count,font,composition,locks={}){
 const d=compose(day,itemId,revision,format,lists,palette,formatKey);
 const random=rng([day,itemId,revision,'estilo-v2'].join('|'));
 count=Math.max(0,Math.min(3,Number.isInteger(count)?count:3));
 const names=d.characters.slice(0,count);
 d.characters=names;d.character=names[0]||null;d.extraCharacter=null;d.guests=[[],[]];d.bottomCount=Math.max(1,names.length);d.manual=true;
 d.fontStyle=font>=0&&CARD_FONTS[font]?font:Math.floor(random()*CARD_FONTS.length);
 d.composition=composition>=0&&COMPOSITIONS[composition]?composition:Math.floor(random()*COMPOSITIONS.length);
 for(const [key,value] of Object.entries(locks))d[key]=value;
 return d;
}
const DEFAULTS={
 word:[{id:'local-jikan',jp:'時間',romaji:'jikan',es:'tiempo, hora',kana:'じかん',extra:'Se usa para hablar de duración y horas específicas.'}],
 phrase:[{id:'local-gakkou',jp:'学校へ行きます。',romaji:'gakkou e ikimasu.',es:'Voy a la escuela.',segmentos:[{texto:'学校',lectura:'がっこう'},{texto:'へ',lectura:'へ'},{texto:'行きます',lectura:'いきます'},{texto:'。',lectura:''}]}],
 kanji:[{id:'local-hi',jp:'日',romaji:'',es:'día, sol'}]
};
const str=x=>typeof x==='string'?x.trim():'';
function dateKey(date=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
 const part=type=>parts.find(p=>p.type===type).value;
 return part('year')+'-'+part('month')+'-'+part('day');
}
function hash(text){
 let h=2166136261;for(const c of String(text)){h=Math.imul(h^c.codePointAt(0),16777619);}return h>>>0;
}
function rng(seed){
 let x=hash(seed);return ()=>{x=(x+0x6D2B79F5)|0;let t=Math.imul(x^(x>>>15),1|x);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};
}
const pick=(a,r)=>a.length?a[Math.floor(r()*a.length)]:null;
const chooseDaily=(cards,day,kind)=>pick(cards,rng(day+'|'+kind+'|contenido-v1'));
const assetName=(value,types)=>typeof value==='string'&&new RegExp('^[A-Za-z0-9][A-Za-z0-9._-]{0,120}[+]{0,2}\\.('+types+')$','i').test(value)&&!value.includes('..')?value:null;
function manifestLists(raw){
 const items=(value,types,limit=100)=>Array.isArray(value)?[...new Set(value.map(x=>assetName(x,types)).filter(Boolean))].slice(0,limit):[];
 const imageTypes='png|webp|jpe?g',backgroundsByFormat={};
 for(const key of BACKGROUND_FORMATS){
  const pool=items(raw?.backgroundsByFormat?.[key],imageTypes);
  if(pool.length)backgroundsByFormat[key]=pool;
 }
 // Revision ranks are explicit: ++ > + > original, independent of manifest order.
 // Keep all legacy names in the manifest for exact recipe playback.
 const rawCharacters=items(raw?.characters,'png',MAX_CHARACTERS*3),groups=new Map(),characterFallbacks={};
 const revision=name=>(name.match(/[+]{1,2}(?=\.png$)/i)?.[0]||'').length;
 for(const name of rawCharacters){
  const base=name.replace(/[+]{1,2}(?=\.png$)/i,'');
  if(!groups.has(base))groups.set(base,[]);
  groups.get(base).push(name);
 }
 const characters=[];
 for(const variants of groups.values()){
  variants.sort((a,b)=>revision(b)-revision(a));
  characters.push(variants[0]);
  for(let i=0;i+1<variants.length;i++)characterFallbacks[variants[i]]=variants[i+1];
 }
 characters.splice(MAX_CHARACTERS);
 const archivedCharacters=items(raw?.archivedCharacters,'png',MAX_CHARACTERS*3).filter(name=>rawCharacters.includes(name));
 // Versioned recipe identifiers stay stable, while the active PNGs use clean physical names.
 const activeCharacterFiles={};
 for(const name of characters){
  const canonical=name.replace(/[+]{1,2}(?=\.png$)/i,'');
  if(name!==canonical&&raw?.activeCharacterFiles?.[name]===canonical&&!archivedCharacters.includes(name))activeCharacterFiles[name]=canonical;
 }
 const characterScales=castScalesFor(characters,raw?.characterScales);
 return {backgrounds:items(raw?.backgrounds,imageTypes),backgroundsByFormat,characters,characterScales,characterFallbacks,archivedCharacters,activeCharacterFiles,portrait:assetName(raw?.portrait,imageTypes)};
}
function characterFilePath(name,lists){
 if(!name)return null;
 const archived=lists.archivedCharacters?.includes(name);
 const file=archived?name:lists.activeCharacterFiles?.[name]||name;
 return 'data/palabras/'+(archived?'versiones-anteriores/':'')+encodeURIComponent(file);
}
function compose(day,itemId,revision,format,lists,palette,formatKey){
 const r=rng([day,itemId,revision,'diseño-v1'].join('|'));
 const rollTheme=Math.floor(r()*THEMES.length);
 const theme=Number.isInteger(palette)&&palette>=0&&palette<THEMES.length?palette:rollTheme;
 const dedicated=BACKGROUND_FORMATS.includes(formatKey)?lists.backgroundsByFormat?.[formatKey]:null;
 const backgroundPool=dedicated?.length?dedicated:lists.backgrounds;
 // Sample the background separately so changing format never changes the cast.
 const roll=backgroundPool.length?r():0;
 const background=pick(backgroundPool,()=>roll);
 const fallbackBackground=dedicated?.length?pick(lists.backgrounds,()=>roll):null;
 const castRandom=rng([day,itemId,revision,'elenco-v1'].join('|'));
 const castPool=[...new Set(lists.characters||[])],characters=[];
 for(let i=0;i<4&&castPool.length;i++)characters.push(castPool.splice(Math.floor(castRandom()*castPool.length),1)[0]);
 const extraCharacter=pick(castPool,castRandom);
 const extras=castPool.filter(name=>name!==extraCharacter);
 const groupRandom=rng([day,itemId,revision,'grupitos-v1'].join('|'));
 const guests=Array.from({length:2},()=>{
  const count=Math.floor(groupRandom()*3);
  return Array.from({length:count},()=>extras.splice(Math.floor(groupRandom()*extras.length),1)[0]).filter(Boolean);
 });
 const bottomCount=1+Math.floor(groupRandom()*3);
 return {theme,seed:r(),background,fallbackBackground,characters,character:characters[0]||null,extraCharacter,guests,bottomCount};
}
const alphaCache=new WeakMap(),ART_TOP=.573,ART_BOTTOM=160,BODY_BOTTOM=.561;
function spriteCrop(image,ctx){
 if(alphaCache.has(image))return alphaCache.get(image);
 const width=image.naturalWidth||image.width,height=image.naturalHeight||image.height;
 const original={x:0,y:0,w:width,h:height};
 try{
  // Downsample; a threshold ignores faint matte specks while generous padding
  // retains the pencil contours. Positions use the visible art, not blank PNGs.
  const ratio=Math.min(1,128/Math.max(width,height)),w=Math.max(1,Math.ceil(width*ratio)),h=Math.max(1,Math.ceil(height*ratio));
  const scratch=root.document?.createElement('canvas')||new ctx.canvas.constructor(w,h);
  scratch.width=w;scratch.height=h;
  const probe=scratch.getContext('2d');probe.drawImage(image,0,0,w,h);
  const pixels=probe.getImageData(0,0,w,h).data;
  let l=w,t=h,r=-1,b=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(pixels[(y*w+x)*4+3]>=94){
   l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);
  }
  if(r>=l&&b>=t){
   const pad=Math.max(2,Math.ceil(Math.max(r-l+1,b-t+1)*.04));
   const x=Math.max(0,(l-pad)*width/w),y=Math.max(0,(t-pad)*height/h);
   const crop={x,y,w:Math.min(width,(r+pad+1)*width/w)-x,h:Math.min(height,(b+pad+1)*height/h)-y,
    inkH:(b-t+1)*height/h,inkW:(r-l+1)*width/w,inkTop:t*height/h-y};
   alphaCache.set(image,crop);return crop;
  }
 }catch(e){}
 alphaCache.set(image,original);return original;
}
// Use the same rendered height of visible ink, not the PNG's dimensions.
// A wider or more crowded design can go down a step, but all figures go together.
const CAST_HEIGHT=240;
// The visual pass records integer percentages per PNG. An unreviewed sprite is neutral.
const scaleIsValid=value=>Number.isInteger(value)&&value>=100&&value<=130;
const castNames=d=>[...d.characters,d.extraCharacter,...d.guests.flat()].filter(Boolean);
function castScalesFor(names,source){
 return Object.fromEntries([...new Set(names)].map(name=>{
  const value=source&&Object.hasOwn(source,name)?source[name]:null;
  return [name,scaleIsValid(value)?value:100];
 }));
}
// Kept ONLY to reproduce historical castStyle 2 recipes, never for new cards.
function legacySlenderBoost(crop){
 if(!crop.inkW||!crop.inkH)return 0;
 return Math.max(0,Math.min(.15,(.72-crop.inkW/crop.inkH)*.85));
}
function uniformCast(w,h,images,design,cropFor,textBounds,castStyle=1,castScales){
 const scalesByImage=new Map();
 if(castStyle===3){
  const add=(image,name)=>{
   if(image&&name)scalesByImage.set(image,castScalesFor([name],castScales)[name]/100-1);
  };
  images.characters?.forEach((image,i)=>add(image,design.characters[i]));
  add(images.extraCharacter,design.extraCharacter);
  images.guests?.forEach((group,j)=>group.forEach((image,i)=>add(image,design.guests[j][i])));
 }
 const extra=(image,crop)=>castStyle===3?(scalesByImage.get(image)||0):castStyle===2?legacySlenderBoost(crop):0;
 const cast=(images.characters||[images.character]).filter(Boolean);
 if(!cast.length&&!images.extraCharacter)return [];
 const upper=design.manual?images.characters[0]:(cast.length>=3?cast[0]:null);
 const lower=design.manual?images.characters.slice(1).filter(Boolean):(upper?cast.slice(1):cast).slice(0,design.bottomCount||3);
 const rightGuests=(images.guests?.[0]||[]).filter(Boolean).slice(0,2);
 const leftGuests=(images.guests?.[1]||[]).filter(Boolean).slice(0,2);
 const lean=rng(design.seed)()<.5;
 const gap=6,frame=32,floor=h-ART_BOTTOM-8;
 const clip=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
 const step=(a,b,s)=>{
  if(b<a)return [];
  const points=[a,b];
  for(let n=a+s;n<b;n+=s)points.push(n);
  return points;
 };
 function row(sprites,height,anchor,strength=0){
  const indexes=sprites.length===3?[1,0,2]:sprites.map((_,i)=>i);
  const parts=[];
  let cursor=0;
  for(const i of indexes){
   const image=sprites[i],crop=cropFor(image);
   const visibleHeight=height*(1+extra(image,crop)*strength);
   const scale=visibleHeight/(crop.inkH||crop.h);
   const width=crop.w*scale,hh=crop.h*scale;
   const previous=parts.at(-1),overlap=previous?.w?Math.min(previous.w,width)*(anchor==='bottom'?.20:.15):0;
   const offset=i===0?0:i===1?height*.035:height*.018;
   const y=offset-(crop.inkTop||0)*scale;
   parts.push({image,crop,x:cursor-overlap,y,w:width,h:hh,anchor:i===0,visibleHeight});
   cursor+=width-overlap;
  }
  const minY=Math.min(...parts.map(p=>p.y));
  for(const p of parts)p.y-=minY;
  return {parts,w:cursor,h:Math.max(...parts.map(p=>p.y+p.h))};
 }
 const fits=(g,x,y,obstacles)=>g.parts.every(p=>obstacles.every(o=>!overlaps({x:x+p.x,y:y+p.y,w:p.w,h:p.h},o,gap)));
 function spot(group,zone,obstacles){
  const {w:ww,h:hh}=group;
  if(zone==='bottom'&&ww>w*.88)return null;
  const xMax=w-frame-ww;
  if(xMax<frame)return null;
  const minY=zone==='top'?23:zone==='left'?132:h*ART_TOP;
  const maxY=zone==='top'?Math.min(h*.30, floor-hh):zone==='left'?Math.min(floor-hh,h*.59-hh*.5):floor-hh;
  if(maxY<minY)return null;
  const aimX=zone==='top'?xMax:zone==='left'?frame:clip(w*(lean?.35:.65)-ww/2,frame,xMax);
  const aimY=zone==='top'?minY:zone==='left'?clip(h*.31-hh/2,minY,maxY):minY+(maxY-minY)*.58;
  let x0=frame,x1=xMax;
  if(zone==='top')x0=Math.max(frame,w*.61-ww/2);
  if(zone==='left')x1=Math.min(xMax,w*.40-ww*.28);
  let best=null;
  const ys=[aimY,...step(minY,maxY,15)], xs=[clip(aimX,x0,x1),...step(x0,x1,24)];
  if(x0>x1)return null;
  for(const y of ys)for(const x of xs){
   const score=Math.abs(x-aimX)+Math.abs(y-aimY)*1.4;
   if((!best||score<best.score)&&fits(group,x,y,obstacles)){
    best={x,y,w:ww,h:hh,parts:group.parts,zone,score};
    if(score===0)return best;
   }
  }
  return best;
 }
 let best=null;
 const maxGuestCount=(upper?rightGuests.length:0)+(images.extraCharacter?leftGuests.length:0);
 for(const height of [CAST_HEIGHT,230,220,210,200,190,178,164,150]){
  if(best&&height+maxGuestCount*12<best.score)break;
  const bottom=lower.length?spot(row(lower,height,'bottom'),'bottom',textBounds):null;
  if(lower.length&&!bottom)continue;
  const obstacles=bottom?[...textBounds,bottom]:textBounds;
  for(let n=upper?rightGuests.length:0;n>=0;n--){
   const top=upper?spot(row([upper,...rightGuests.slice(0,n)],height,'top'),'top',obstacles):null;
   if(upper&&!top)continue;
   const leftBounds=top?[...obstacles,top]:obstacles;
   for(let k=images.extraCharacter?leftGuests.length:0;k>=0;k--){
    const left=images.extraCharacter?spot(row([images.extraCharacter,...leftGuests.slice(0,k)],height,'left'),'left',leftBounds):null;
    if(images.extraCharacter&&!left)continue;
    const score=height+(n+k)*12;
    if(!best||score>best.score)best={groups:[top,bottom,left].filter(Boolean),score};
    break;
   }
  }
 }
 // Establish the old layout first so no one gets smaller or disappears just to enlarge a neighbor.
 const fallback=!best&&lower.length?spot(row(lower,150,'bottom'),'bottom',textBounds):null;
 const groups=best?best.groups:fallback?[fallback]:[];
 if(castStyle!==2&&castStyle!==3)return groups;
 for(let i=0;i<groups.length;i++){
  const base=groups[i],{zone}=base;
  if(!base.parts.some(p=>extra(p.image,p.crop)>0))continue;
  const sprites=[...base.parts.filter(p=>p.anchor),...base.parts.filter(p=>!p.anchor)].map(p=>p.image);
  const obstacles=[...textBounds,...groups.filter((_,j)=>i!==j)];
  for(const strength of [1,.67,.34]){
   const next=row(sprites,base.parts[0].visibleHeight,zone,strength);
   const x=zone==='top'?base.x+base.w-next.w:zone==='bottom'?base.x+(base.w-next.w)/2:base.x;
   const y=Math.min(base.y,floor-next.h);
   const minY=zone==='top'?23:zone==='left'?132:h*ART_TOP;
   const maxY=zone==='top'?h*.30:zone==='left'?h*.59-next.h*.5:floor-next.h;
   const same=x>=frame&&x+next.w<=w-frame&&y>=minY&&y<=maxY&&y+next.h<=floor&&
    (zone!=='bottom'||next.w<=w*.88)&&fits(next,x,y,obstacles);
   const position=same?{...next,x,y,zone}:spot(next,zone,obstacles);
   if(position){groups[i]=position;break;}
  }
 }
 return groups;
}
function paintGroup(ctx,{x,y,parts}){
 for(const p of [...parts.filter(p=>!p.anchor),...parts.filter(p=>p.anchor)]){
  const c=p.crop;
  ctx.drawImage(p.image,c.x,c.y,c.w,c.h,x+p.x,y+p.y,p.w,p.h);
 }
}
function overlaps(a,b,padding=0){
 return a.x<b.x+b.w+padding&&a.x+a.w+padding>b.x&&a.y<b.y+b.h+padding&&a.y+a.h+padding>b.y;
}
const cardLabel=(kind,item)=>(LABELS[kind]||LABELS.word)+' #'+(item.number||1);
// Only independently verified character readings are split within a kanji compound.
// Match the existing reading as well as the spelling, so imports can use other readings.
const rubyByCharacter=new Map(Object.entries({
 '火山':'か|ざん','旅行':'りょ|こう','写真':'しゃ|しん','先生':'せん|せい',
 '料理':'りょう|り','名前':'な|まえ','電話':'でん|わ','電車':'でん|しゃ',
 '手紙':'て|がみ','時間':'じ|かん','授業':'じゅ|ぎょう','荷物':'に|もつ',
 '映画':'えい|が','宿題':'しゅく|だい','公園':'こう|えん','祖父':'そ|ふ',
 '家族':'か|ぞく','毎日':'まい|にち','財布':'さい|ふ','毎朝':'まい|あさ',
 '漢字':'かん|じ','質問':'しつ|もん','自転車':'じ|てん|しゃ','言葉':'こと|ば',
 '図書館':'と|しょ|かん','電気':'でん|き','勉強':'べん|きょう','問題':'もん|だい',
 '来月':'らい|げつ','午後':'ご|ご','夕飯':'ゆう|はん','玄関':'げん|かん',
 '銀行':'ぎん|こう','半分':'はん|ぶん','学生':'がく|せい','野菜':'や|さい',
 '日曜日':'にち|よう|び','辞書':'じ|しょ','誕生日':'たん|じょう|び','元気':'げん|き',
 '会社':'かい|しゃ','地図':'ち|ず','音楽':'おん|がく','大学':'だい|がく',
 '入口':'いり|ぐち','祖母':'そ|ぼ','病院':'びょう|いん','医者':'い|しゃ',
 '砂糖':'さ|とう','食事':'しょく|じ','建物':'たて|もの','階段':'かい|だん',
 '毎月':'まい|つき','牛乳':'ぎゅう|にゅう','散歩':'さん|ぽ','意味':'い|み',
 '土曜日':'ど|よう|び','教室':'きょう|しつ','大切':'たい|せつ','冷蔵庫':'れい|ぞう|こ',
 '交番':'こう|ばん','天気':'てん|き','自分':'じ|ぶん','大変':'たい|へん',
 '説明':'せつ|めい','来週':'らい|しゅう','全部':'ぜん|ぶ','飛行機':'ひ|こう|き',
 '帽子':'ぼう|し','月曜日':'げつ|よう|び','気分':'き|ぶん','掃除':'そう|じ',
 '場所':'ば|しょ','郵便局':'ゆう|びん|きょく','封筒':'ふう|とう','作文':'さく|ぶん',
 '洗濯':'せん|たく','靴下':'くつ|した','映画館':'えい|が|かん','交差点':'こう|さ|てん',
 '金曜日':'きん|よう|び','先週':'せん|しゅう','本棚':'ほん|だな','便利':'べん|り',
 '新鮮':'しん|せん','十分':'じゅう|ぶん','生徒':'せい|と','丈夫':'じょう|ぶ',
 '練習':'れん|しゅう','試験':'し|けん','外国':'がい|こく','上着':'うわ|ぎ',
 '来年':'らい|ねん','番号':'ばん|ごう','夕方':'ゆう|がた','予定':'よ|てい',
 '日本語':'にほん|ご'
}));
const HAN_RUN=/^[\p{Script=Han}々]+$/u;
const KANA_RUN=/^[\p{Script=Hiragana}\p{Script=Katakana}ー]+$/u;
const RUBY_RUNS=/[\p{Script=Han}々]+|[^\p{Script=Han}々]+/gu;
const toHiragana=text=>Array.from(str(text).normalize('NFKC')).map(ch=>ch>='ァ'&&ch<='ヶ'?String.fromCharCode(ch.charCodeAt(0)-96):ch).join('').replace(/\s/gu,'');
function rubyGroup(base,kana){
 const parts=rubyByCharacter.get(base)?.split('|'),chars=Array.from(base);
 if(!parts||parts.join('')!==kana)return [{base,ruby:kana}];
 if(base==='日本語')return [{base:'日本',ruby:parts[0]},{base:'語',ruby:parts[1]}];
 if(parts.length!==chars.length)return [{base,ruby:kana}];
 return chars.map((base,i)=>({base,ruby:parts[i]}));
}
function alignRubyRuns(runs,kana){
 const fixed=runs.map(run=>HAN_RUN.test(run)?null:toHiragana(run));
 if(fixed.some((x,i)=>x!==null&&!KANA_RUN.test(runs[i])))return null;
 const memo=new Map();
 function search(i,pos){
  if(i===runs.length)return pos===kana.length?[[]]:[];
  const key=i*(kana.length+1)+pos;
  if(memo.has(key))return memo.get(key);
  const anchor=fixed[i],paths=[];
  if(anchor!==null){
   if(kana.startsWith(anchor,pos))for(const path of search(i+1,pos+anchor.length))paths.push([null,...path]);
  }else if(i===runs.length-1){
   if(pos<kana.length)paths.push([kana.slice(pos)]);
  }else{
   const next=fixed[i+1];
   for(let end=kana.indexOf(next,pos+1);end!==-1&&paths.length<2;end=kana.indexOf(next,end+1)){
    for(const path of search(i+1,end)){
     paths.push([kana.slice(pos,end),...path]);if(paths.length===2)break;
    }
   }
  }
  memo.set(key,paths);return paths;
 }
 const paths=search(0,0);
 return paths.length===1?paths[0]:null;
}
function rubyTokens(base,reading){
 const plain=[{base}],kana=toHiragana(reading);
 if(!base||base.length>64||kana.length>128||!KANA_RUN.test(kana)||!KANJI_RE.test(base))return plain;
 // The source supplies the reading of the whole numeral/counter expression.
 if(/^\p{Nd}+(?:日|月|歳)$/u.test(base)||(base==='一ヶ月'&&kana==='いっかげつ'))return [{base,ruby:kana}];
 // This otherwise ambiguous anchor is verified against 黄色 and 声 in the same bank.
 if(base==='黄色い声'&&kana==='きいろいこえ')return [{base:'黄色',ruby:'きいろ'},{base:'い'},{base:'声',ruby:'こえ'}];
 if(HAN_RUN.test(base))return rubyGroup(base,kana);
 const runs=base.match(RUBY_RUNS),aligned=runs&&alignRubyRuns(runs,kana);
 return aligned?runs.flatMap((run,i)=>aligned[i]===null?[{base:run}]:rubyGroup(run,aligned[i])):plain;
}
function sentenceRuby(text,segments){
 // Match the exact original expression; only annotate verified source tokens.
 if(!Array.isArray(segments)||segments.some(t=>!t||typeof t.texto!=='string'||!t.texto)||segments.map(t=>t.texto).join('')!==text)return [{base:text}];
 return segments.flatMap(t=>rubyTokens(t.texto,t.lectura));
}
function makeCatalog(curated,vocab,phraseData,kanjiData){
 const kanjiMap=new Map();
 for(const row of Array.isArray(kanjiData)?kanjiData:[])if(str(row?.kanji)&&str(row?.significado))kanjiMap.set(row.kanji,row.significado);
 for(const row of Array.isArray(curated?.kanjis)?curated.kanjis:[])if(str(row?.jp)&&str(row?.es))kanjiMap.set(row.jp,row.es);
 const result={word:[],phrase:[],kanji:[]};
 function add(kind,raw){
  if(!str(raw.jp)||!str(raw.es)||kind!=='kanji'&&!str(raw.romaji))return;
  const jp=raw.jp.trim(),es=raw.es.trim(),romaji=str(raw.romaji);
  const id=str(raw.id)||kind+'-'+hash([jp,romaji,es].join('|')).toString(36);
  const ruby=kind==='word'?rubyTokens(jp,raw.kana):kind==='phrase'?sentenceRuby(jp,raw.segmentos):[{base:jp}];
  result[kind].push({id,jp,es,romaji,ruby,kana:str(raw.kana),extra:str(raw.extra),example:str(raw.ejemplo),nivel:str(raw.nivel),tags:Array.isArray(raw.tags)?raw.tags.filter(x=>typeof x==='string'):[]});
 }
 for(const row of Array.isArray(curated?.palabras)?curated.palabras:[])if(row)add('word',row);
 for(const row of Array.isArray(vocab)?vocab:[])if(row)add('word',{jp:row.kanji||row.kana,kana:row.kana,romaji:row.romaji,es:row.significado,nivel:'N5'});
 for(const row of Array.isArray(phraseData?.oraciones)?phraseData.oraciones:[])if(row)add('phrase',{id:row.id,jp:row.japones,segmentos:row.segmentos,romaji:row.romaji,es:row.espanol,nivel:'N5'});
 for(const row of Array.isArray(kanjiData)?kanjiData:[])if(row)add('kanji',{jp:row.kanji,es:row.significado,nivel:'N5'});
 for(const kind of Object.keys(result)){
  const seen=new Set(),ids=new Set();
  result[kind]=result[kind].filter(item=>{
   const key=(item.jp+'|'+item.romaji).normalize('NFKC').toLowerCase();
   if(seen.has(key)||ids.has(item.id))return false;seen.add(key);ids.add(item.id);return true;
  });
  if(!result[kind].length)for(const item of DEFAULTS[kind])add(kind,item);
  result[kind]=result[kind].map((item,index)=>({...item,number:index+1}));
 }
 return {cards:result,kanjiMap};
}
// The approved file is an explicit local collection, never merged with the old kanji pool.
function approvedKanjiCards(raw){
 if(!Array.isArray(raw?.kanji)||!raw.kanji.length||raw.kanji.length>5000)throw Error('Selecciona un JSON de kanji definitivos con al menos un registro.');
 const seen=new Set();
 return raw.kanji.map((r,i)=>{
  const jp=str(r?.kanji),es=str(r?.significado_es);
  if([...jp].length!==1||!KANJI_RE.test(jp)||!es||es.length>500||seen.has(jp))throw Error('Registro inválido o repetido en la posición '+(i+1)+'.');
  seen.add(jp);const ex=Array.isArray(r.ejemplos)?r.ejemplos.find(e=>str(e?.palabra)&&str(e?.significado_es)):null;
  return {id:'aprobado-'+jp,jp,es,romaji:'',ruby:[{base:jp}],kana:'',extra:'',example:ex?(str(ex.palabra)+' · '+str(ex.significado_es)).slice(0,180):'',nivel:'',tags:[],number:i+1};
 });
}
// Fold Latin accents without erasing Japanese voicing marks.
function searchText(value){
 return str(value).normalize('NFKC').toLowerCase().normalize('NFD')
  .replace(/(\p{Script=Latin})\p{M}+/gu,'$1').normalize('NFC').replace(/\s+/gu,' ');
}
const searchRomaji=value=>searchText(value).replace(/ou|oo/g,'o');
const searchCache=new WeakMap();
function searchCards(cards,value){
 const query=searchText(value);
 if(!query)return cards;
 const kana=toHiragana(query), romaji=searchRomaji(query);
 const canUseRomaji=/^[a-z0-9 '\u2019-]+$/u.test(query);
 const matches=[];
 for(const card of cards){
  let fields=searchCache.get(card);
  if(!fields){
   const reading=card.kana||card.ruby?.map(t=>t.ruby||t.base).join('')||'';
   fields={plain:[card.jp,card.romaji,card.es].map(searchText),kana:[toHiragana(searchText(card.jp)),toHiragana(searchText(reading))],romaji:searchRomaji(card.romaji)};
   searchCache.set(card,fields);
  }
  const rate=(hay,needle)=>hay===needle?0:hay.startsWith(needle)?2:hay.includes(needle)?4:Infinity;
  let score=Math.min(...fields.plain.map(hay=>rate(hay,query)));
  if(/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(query))score=Math.min(score,...fields.kana.map(hay=>1+rate(hay,kana)));
  if(canUseRomaji)score=Math.min(score,1+rate(fields.romaji,romaji));
  if(Number.isFinite(score))matches.push({card,score});
 }
 return matches.sort((a,b)=>a.score-b.score).map(x=>x.card);
}
// Default line breaks for Spanish glosses only; hand-edited text and saved recipes stay literal.
function defaultSpanishLines(text){
 return String(text??'').split(/\r\n?|\n/u).flatMap(line=>{
  const parts=[];
  const push=value=>{const trimmed=value.trim();if(trimmed)parts.push(trimmed);};
  let offset=0,start=-1,depth=0;
  for(let i=0;i<line.length;i++){
   const ch=line[i];
   if(ch==='('){if(depth++===0)start=i;}
   else if(ch===')'&&depth>0&&--depth===0){
    let end=i+1;
    while(/[.,;:!?…]/u.test(line[end]||''))end++;
    push(line.slice(offset,start));push(line.slice(start,end));
    offset=end;i=end-1;start=-1;
   }
  }
  push(line.slice(offset));
  return parts;
 }).join('\n');
}
function wrap(ctx,text,width,jp=false){
 const split=jp?s=>[...s]:s=>s.split(/\s+/);
 const sep=jp?'':' ',lines=[];
 for(const block of String(text||'').trim().split(/\r?\n/)){
  let line='';
  for(const word of split(block.trim())){
   if(!word)continue;
   const candidate=line?line+sep+word:word;
   if(ctx.measureText(candidate).width>width&&line){lines.push(line);line='';}
   if(ctx.measureText(word).width>width){
    for(const ch of word){if(line&&ctx.measureText(line+ch).width>width){lines.push(line);line='';}line+=ch;}
   }else line+=line?sep+word:word;
  }
  if(line||!block.trim())lines.push(line);
 }
 return lines.length===1&&!lines[0]?[]:lines;
}
function panelPath(ctx,x,y,w,h,r){
 const radius=Math.max(0,Math.min(r,w/2,h/2));
 ctx.beginPath();ctx.moveTo(x+radius,y);ctx.arcTo(x+w,y,x+w,y+h,radius);ctx.arcTo(x+w,y+h,x,y+h,radius);ctx.arcTo(x,y+h,x,y,radius);ctx.arcTo(x,y,x+w,y,radius);ctx.closePath();
}
function box(ctx,x,y,w,h,r,fill,stroke){
 panelPath(ctx,x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
}
function photo(ctx,image,x,y,size){
 if(!image)return;
 const edge=Math.min(image.naturalWidth,image.naturalHeight);
 if(!edge)return;
 ctx.save();ctx.beginPath();ctx.arc(x+size/2,y+size/2,size/2,0,Math.PI*2);ctx.clip();
 ctx.drawImage(image,(image.naturalWidth-edge)/2,(image.naturalHeight-edge)/2,edge,edge,x,y,size,size);ctx.restore();
 ctx.beginPath();ctx.arc(x+size/2,y+size/2,size/2,0,Math.PI*2);ctx.strokeStyle='#fff9';ctx.lineWidth=4;ctx.stroke();
}
function cover(ctx,image,w,h){
 const z=Math.max(w/image.naturalWidth,h/image.naturalHeight),iw=image.naturalWidth*z,ih=image.naturalHeight*z;
 ctx.drawImage(image,(w-iw)/2,(h-ih)/2,iw,ih);
}
function write(ctx,text,x,y,size,weight,color,font=LATIN_FONT,align='left'){
 ctx.font=Math.round(weight/100)*100+' '+size+'px '+font;ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(text,x,y);
}
function whatsAppIcon(ctx,x,y,size){
 ctx.save();ctx.translate(x,y-size/2);ctx.scale(size/24,size/24);
 ctx.strokeStyle=ctx.fillStyle='#19754d';ctx.lineWidth=1.75;ctx.lineJoin='round';
 ctx.beginPath();ctx.moveTo(3.9,17.6);ctx.lineTo(2.45,22);ctx.lineTo(6.9,20.7);
 ctx.bezierCurveTo(13,24.0,21.6,19.8,21.8,12.2);
 ctx.bezierCurveTo(22.0,6.6,17.5,2.1,11.9,2.1);
 ctx.bezierCurveTo(6.2,2.1,1.8,6.9,2.0,12.3);
 ctx.bezierCurveTo(2,14.2,2.6,16.1,3.9,17.6);ctx.closePath();ctx.stroke();
 ctx.beginPath();ctx.moveTo(7.7,6.5);
 ctx.bezierCurveTo(6.4,6.8,6.1,8.0,6.6,9.6);
 ctx.bezierCurveTo(7.7,13.0,10.5,15.8,13.8,17.1);
 ctx.bezierCurveTo(15.5,17.7,17,17.3,17.5,15.8);
 ctx.lineTo(17.5,14.9);ctx.lineTo(14.4,13.45);ctx.lineTo(13.15,14.8);
 ctx.bezierCurveTo(11.4,14.0,9.95,12.55,9.25,10.9);
 ctx.lineTo(10.35,9.55);ctx.lineTo(9.0,6.6);ctx.closePath();ctx.fill();ctx.restore();
}
function globeIcon(ctx,x,y,size,color){
 ctx.save();ctx.translate(x,y-size/2);ctx.scale(size/24,size/24);
 ctx.strokeStyle=color;ctx.lineWidth=1.65;ctx.lineCap='round';
 ctx.beginPath();ctx.arc(12,12,9.2,0,Math.PI*2);ctx.stroke();
 ctx.beginPath();ctx.ellipse(12,12,4.35,9.2,0,0,Math.PI*2);ctx.stroke();
 ctx.beginPath();ctx.moveTo(3.1,12);ctx.lineTo(20.9,12);
 ctx.moveTo(5.05,6.2);ctx.quadraticCurveTo(12,9.0,18.95,6.2);
 ctx.moveTo(5.05,17.8);ctx.quadraticCurveTo(12,15.0,18.95,17.8);ctx.stroke();ctx.restore();
}
function ornament(ctx,x,y,size,accent,seed){
 const r=rng(seed);ctx.save();ctx.translate(x,y);ctx.strokeStyle=accent;ctx.fillStyle=accent;
 ctx.globalAlpha=.67;ctx.lineWidth=2;
 for(let i=0;i<4;i++){ctx.beginPath();ctx.arc(0,0,size*(.25+i*.15),Math.PI*(.17+i*.045),Math.PI*(1.88-i*.055));ctx.stroke();}
 ctx.globalAlpha=1;
 for(let i=0;i<10;i++){
  const a=r()*Math.PI*2,d=size*(.4+r()*.89),rad=2+r()*4;
  ctx.beginPath();ctx.arc(Math.cos(a)*d,Math.sin(a)*d,rad,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}
function star(ctx,x,y,r,color,rotation){
 ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.beginPath();
 for(let i=0;i<8;i++){const a=i*Math.PI/4,v=i%2?r*.29:r;ctx.lineTo(Math.cos(a)*v,Math.sin(a)*v);}
 ctx.closePath();ctx.fillStyle=color;ctx.globalAlpha=.66;ctx.fill();ctx.restore();
}
function handmadePaper(ctx,w,h,t,seed){
 const r=rng(seed),g=ctx.createLinearGradient(0,0,w,h);
 g.addColorStop(0,t.top);g.addColorStop(.47,t.base);g.addColorStop(1,t.mid);
 ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 for(let i=0;i<1750;i++){
  ctx.strokeStyle=i%2?'#8f6a56':'#fff';
  ctx.globalAlpha=.024+r()*.037;ctx.lineWidth=1+r();
  const x=w*r(),y=h*r();ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+3+8*r(),y-2+4*r());ctx.stroke();
 }
 ctx.globalAlpha=1;
 for(const [x,y] of [[68,165],[w-76,164],[77,h-235],[w-89,h-270]]){
  for(let j=0;j<4;j++)star(ctx,x+(r()-.5)*50,y+(r()-.5)*95,7+r()*15,t.doodle,r());
 }
}
function rubyRows(ctx,tokens,size,weight,width,baseFont=JP_FONT,balance=false){
 const font=Math.round(weight/100)*100+' '+size+'px '+baseFont;
 const small=Math.max(10,Math.round(size*.32)),rubyFont='500 '+small+'px '+JP_FONT;
 const units=tokens.flatMap(token=>token.ruby?[token]:Array.from(token.base,base=>({base}))).map(token=>{
  ctx.font=font;const baseWidth=ctx.measureText(token.base).width;
  if(!token.ruby)return {...token,width:baseWidth};
  ctx.font=rubyFont;const readingWidth=ctx.measureText(token.ruby).width;
  return {...token,width:Math.max(baseWidth,readingWidth+size*.065)};
 });
 const rows=[];let list=[],used=0;
 function flush(){if(list.length)rows.push({units:list,width:used,rubyHeight:list.some(x=>x.ruby)?small*1.38:0,small});list=[];used=0;}
 for(const unit of units){
  if(list.length&&used+unit.width>width){
   const last=/^[、。！？）」』】]$/u.test(unit.base)&&list.length>1?list.pop():null;
   if(last)used-=last.width;
   flush();if(last){list=[last];used=last.width;}
  }
  list.push(unit);used+=unit.width;
 }
 flush();
 // Avoid a short orphan such as 「す。」. Prefer a balanced split after a particle.
 if(balance&&rows.length>1){
  const left=rows[rows.length-2],right=rows[rows.length-1];
  if(right.width<left.width*.57){
   const all=[...left.units,...right.units];let best=null;
   for(let i=1;i<all.length;i++){
    if(/^[、。！？）」』】]/u.test(all[i].base))continue;
    const before=all.slice(0,i),after=all.slice(i),a=before.reduce((n,u)=>n+u.width,0),b=after.reduce((n,u)=>n+u.width,0);
    if(a>width||b>width)continue;
    const splitBonus=/[はがをにへでと、。]$/u.test(before.at(-1).base)?size*2.7:0;
    const score=Math.abs(a-b)-splitBonus;
    if(!best||score<best.score)best={before,after,a,b,score};
   }
   if(best){
    const row=(units,width)=>({units,width,small,rubyHeight:units.some(x=>x.ruby)?small*1.38:0});
    rows.splice(-2,2,row(best.before,best.a),row(best.after,best.b));
   }
  }
 }
 return rows;
}
function writeBody(ctx,w,h,item,kind,t,scale,illustrated,furigana,bounds,typeStyle,layout=null){
 const x=104,y=layout?.y??Math.max(h*.16,h*.19-27),bottom=layout?.bottom??h*BODY_BOTTOM,maxW=w-2*x-84,maxH=bottom-y-62;
 const latin=layout?.font||LATIN_FONT;
 const extra=item.extra;
 const example=item.example;
 const refined=layout?.refined===true, jpFont=refined?KLEE_FONT:JP_FONT;
 const esLines=String(item.es).split(/\r?\n/);
 const esBlocks=refined?esLines.map(text=>{
  const matiz=/^\s*\(.+\)[.,;:!?…]?\s*$/u.test(text);
  return {text,size:matiz?41:56,bump:matiz?0:3,weight:matiz?500:700,font:latin,color:matiz?t.soft:t.ink,gap:matiz?14:8,role:matiz?'matiz':'es'};
 }):[{text:item.es,size:56,bump:4,weight:780,font:latin,color:t.ink,gap:18}];
 const blocks=[
  {text:item.jp,size:kind==='phrase'?(refined?76:72):kind.startsWith('kanji')?(refined?183:170):(refined?137:126),weight:refined?600:750,font:jpFont,color:t.ink,jp:true,ruby:furigana&&item.ruby?.some(x=>x.ruby)?item.ruby:null,gap:10,role:'jp'},
  {text:item.romaji,size:layout?.modern?49:38,bump:layout?.modern?4:3,weight:layout?.modern?650:560,font:latin,color:t.accent,gap:refined?17:20,role:'romaji'},
  ...esBlocks,
  {text:extra,size:26,weight:450,font:latin,color:t.soft,gap:8},
  {text:example,size:25,weight:510,font:JP_FONT,color:t.soft,gap:4}
 ].filter(b=>b.text);
 let layouts,total,fit=scale,usedFit=fit;
 function layoutAt(fit,boost){
  let height=0;
  const linesByBlock=blocks.map(b=>{
   const size=Math.max(10,Math.round((b.size+(b.bump||0)*boost)*fit)),leading=size*(b.jp?1.26:1.13);
   ctx.font=Math.round(b.weight/100)*100+' '+size+'px '+b.font;
   const rubyLines=b.ruby?rubyRows(ctx,b.ruby,size,b.weight,maxW,b.font,refined&&kind==='phrase'):null,lines=rubyLines?null:wrap(ctx,b.text,maxW,b.jp);
   height+=(rubyLines?rubyLines.reduce((n,line)=>n+leading+line.rubyHeight,0):lines.length*leading)+b.gap*fit;
   return {...b,size,leading,lines,rubyLines};
  });
  return {layouts:linesByBlock,total:height};
 }
 do{
  usedFit=fit;
  ({layouts,total}=layoutAt(fit,0));
  if(total<=maxH&&layouts.every(b=>!b.rubyLines||b.rubyLines.every(line=>line.width<=maxW)))break;
  fit*=.94;
 }while(fit>(layout?.modern ? .12 : .25));
 // Never shrink the Japanese text to make room for the slightly larger Latin lines.
 if(typeStyle===2&&total<=maxH){
  for(const boost of [1,.5]){
   const larger=layoutAt(usedFit,boost);
   if(larger.total<=maxH){({layouts,total}=larger);break;}
  }
 }
 if(illustrated){
  // Illustrated frames already provide their own border. Feather the wash
  // instead of painting a big, visible solid box over the center.
  let dark=false;
  try{
   const fx=ctx.canvas.width/w,fy=ctx.canvas.height/h;
   for(const u of [.28,.50,.72])for(const v of [.26,.50,.74]){
    const [r,g,b]=ctx.getImageData(Math.round(w*u*fx),Math.round((y+(bottom-y)*v)*fy),1,1).data;
    if(.2126*r+.7152*g+.0722*b<177)dark=true;
   }
  }catch(e){}
  const g=ctx.createRadialGradient(w/2,(y+bottom)/2,0,w/2,(y+bottom)/2,w*.52);
  g.addColorStop(0,dark?'#ffffffe8':'#ffffff55');
  g.addColorStop(.70,dark?'#ffffffcf':'#ffffff33');g.addColorStop(1,'#ffffff00');
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 }else{
  ctx.save();ctx.shadowColor='#48263c1e';ctx.shadowBlur=26;ctx.shadowOffsetY=13;
  box(ctx,x,y,w-2*x,bottom-y,38,t.panel);ctx.restore();
  ctx.lineWidth=2;box(ctx,x,y,w-2*x,bottom-y,38,'#fff0',t.doodle+'86');
 }
 function ink(text,x,y,size,weight,color,font,role){
  const mode=layout?.strokeMode||'auto';
  const stroke=refined&&mode!=='off'?(role==='jp'?size*.068:role==='ruby'?size*.055:role==='romaji'?size*.07:role==='es'?size*.065:size*.05)*(mode==='soft'?.58:mode==='strong'?1.48:1):0;
  if(stroke){
   ctx.save();ctx.font=Math.round(weight/100)*100+' '+size+'px '+font;ctx.textAlign='center';ctx.textBaseline='middle';
   // Always pair dark ink with a luminous outline. Slightly tinted cream stays harmonious with the palette.
   ctx.strokeStyle=layout.strokeColor||'#fffdf4';ctx.lineWidth=Math.max(1.2,stroke);ctx.lineJoin='round';ctx.lineCap='round';
   ctx.strokeText(text,x,y);ctx.restore();
  }
  write(ctx,text,x,y,size,weight,color,font,'center');
  if(!bounds)return;
  const metrics=ctx.measureText(text),half=metrics.width/2;
  const l=Math.max(half,metrics.actualBoundingBoxLeft||0)+size*.08+stroke/2;
  const r=Math.max(half,metrics.actualBoundingBoxRight||0)+size*.08+stroke/2;
  const above=Math.max(size*.61,metrics.actualBoundingBoxAscent||0)+stroke/2;
  const below=Math.max(size*.61,metrics.actualBoundingBoxDescent||0)+stroke/2;
  bounds.push({x:x-l,y:y-above,w:l+r,h:above+below});
 }
 let yy=y+(bottom-y-total)/2;
 for(const b of layouts){
  if(b.rubyLines){
   for(const row of b.rubyLines){
    let xx=(w-row.width)/2;
    for(const unit of row.units){
     const center=xx+unit.width/2;
     if(unit.ruby)ink(unit.ruby,center,yy+row.small*.61,row.small,500,t.accent,JP_FONT,'ruby');
     ink(unit.base,center,yy+row.rubyHeight+b.leading/2,b.size,b.weight,b.color,b.font,'jp');
     xx+=unit.width;
    }
    yy+=row.rubyHeight+b.leading;
   }
  }else{
   for(const line of b.lines){
    if(line)ink(line,w/2,yy+b.leading/2,b.size,b.weight,b.color,b.font,b.role);
    yy+=b.leading;
   }
  }
  yy+=b.gap*fit;
 }
}
// Flags are vector drawings: exported PNGs do not depend on an installed emoji font.
function drawFlag(ctx,id,x,y,w,h){
 ctx.save();panelPath(ctx,x,y,w,h,5);ctx.clip();
 const fill=(c,a,b,cw,ch)=>{ctx.fillStyle=c;ctx.fillRect(x+a*w,y+b*h,cw*w,ch*h);};
 if(id==='ja'){fill('#fff',0,0,1,1);ctx.fillStyle='#bc002d';ctx.beginPath();ctx.arc(x+w/2,y+h/2,h*.30,0,Math.PI*2);ctx.fill();}
 else if(id==='es'){fill('#aa151b',0,0,1,1);fill('#f1bf00',0,.25,1,.5);}
 else if(id==='pt'){fill('#046a38',0,0,1,1);fill('#da291c',.4,0,.6,1);ctx.fillStyle='#ffce00';ctx.beginPath();ctx.arc(x+w*.4,y+h*.5,h*.25,0,Math.PI*2);ctx.fill();}
 else if(id==='zh'){fill('#de2910',0,0,1,1);star(ctx,x+w*.22,y+h*.27,h*.16,'#ffde00',0);}
 else if(id==='ko'){fill('#fff',0,0,1,1);ctx.fillStyle='#cd2e3a';ctx.beginPath();ctx.arc(x+w/2,y+h/2,h*.25,Math.PI,0);ctx.fill();ctx.fillStyle='#0047a0';ctx.beginPath();ctx.arc(x+w/2,y+h/2,h*.25,0,Math.PI);ctx.fill();}
 else{fill('#fff',0,0,1,1);for(let i=0;i<7;i++)fill('#b22234',0,i*2/13,1,1/13);fill('#3c3b6e',0,0,.42,7/13);}
 ctx.restore();ctx.lineWidth=1.3;box(ctx,x,y,w,h,5,'#0000','#0003');
}
function modernCast(w,h,images,design,cropFor,bounds=[],scales={},refined=false,adaptive=false){
 const rows=(images.characters||[]).map((image,i)=>({image,name:design.characters[i]})).filter(x=>x.image).slice(0,3);
 if(!rows.length)return [];
 const n=rows.length,mode=design.composition??0;
 const flip=rng(design.seed+'|composición')()<.5;
 const tall=adaptive&&h>=1700,portrait=adaptive&&h>=1250;
 const patterns=tall?[
  [[.26,.24],[.74,.24],[.50,.76]],
  [[.50,.22],[.26,.76],[.74,.76]],
  [[.25,.23],[.75,.28],[.50,.77]]
 ]:portrait?[
  [[.24,.29],[.76,.29],[.50,.76]],
  [[.22,.23],[.78,.48],[.25,.77]],
  [[.22,.48],[.76,.23],[.76,.77]]
 ]:refined?[
  [[.20,.27],[.80,.50],[.20,.73]],
  [[.20,.23],[.80,.34],[.76,.76]],
  [[.22,.44],[.78,.23],[.78,.77]]
 ]:[
  [[.50,.18],[.23,.80],[.77,.80]],
  [[.22,.18],[.82,.44],[.39,.80]],
  [[.22,.20],[.78,.20],[.50,.82]]
 ];
 const goals=patterns[mode].map(([x,y])=>[flip?1-x:x,y]);
 const candidates=refined?(n===1?(tall?[[.5,.23]]:[[flip?.78:.22,.5]]):n===2?(tall?[[.29,.23],[.71,.77]]:[[.22,.45],[.78,.55]]):goals):(n===1?[goals[mode===2?2:0]]:n===2?[goals[0],goals[2]]:goals);
 const frame=40,startY=38,floor=h-137,gap=12;
 const listBounds=bounds.map(o=>({...o}));
 const clip=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
 function place(row,goal,obstacles,cap=Infinity){
  const crop=cropFor(row.image),boost=refined?Math.max(.9,Math.min(1.10,(scales[row.name]||100)/100)):(scales[row.name]||100)/100;
  const sizeMax=Math.min(cap,tall?(n===1?610:n===2?560:525):portrait?(n===1?550:n===2?480:440):(n===1?510:n===2?440:refined?440:400),h*(refined?.35:.36));
  const sizes=[...new Set([sizeMax,...(adaptive?[570,540,510,480,455,430,405]:[]),380,355,330,305,280,255,230,205,180,155,130,110,90,70].filter(v=>v<=sizeMax))];
  let best=null;
  const [gx,gy]=[goal[0]*w,goal[1]*h];
  for(const base of sizes){
   const ratio=base*boost/(crop.inkH||crop.h),width=crop.w*ratio,height=crop.h*ratio;
   if(width>w-2*frame||height>floor-startY)continue;
   const tx=clip(gx-width/2,frame,w-frame-width),ty=clip(gy-height/2,startY,floor-height);
   const xs=[tx,frame,w-frame-width,w*.5-width/2,w*.24-width/2,w*.76-width/2];
   const ys=[ty,startY,floor-height,h*.5-height/2,h*.22-height/2,h*.80-height/2];
   for(const o of obstacles){xs.push(o.x-width-gap,o.x+o.w+gap);ys.push(o.y-height-gap,o.y+o.h+gap);}
   const xx=[...new Set(xs.map(v=>clip(Math.round(v),frame,w-frame-width)))];
   const yy=[...new Set(ys.map(v=>clip(Math.round(v),startY,floor-height)))];
   for(const x of xx)for(const y of yy){
    const rect={x,y,w:width,h:height};
    if(obstacles.some(o=>overlaps(rect,o,gap)))continue;
    const dx=x+width/2-gx,dy=y+height/2-gy;
    const cost=Math.hypot(dx,dy);
    const score=base*1.25-cost*(refined?.30:.40)-(refined&&!tall&&Math.abs(x+width/2-w/2)<w*.16?44:0);
    if(!best||score>best.score)best={...rect,image:row.image,crop,anchor:true,visibleHeight:base*boost,score};
   }
   // Even a perfectly positioned smaller sprite cannot beat this choice.
   if(best&&best.score>=base*1.25)break;
  }
  return best;
 }
 // Try different orders so a wide sprite cannot needlessly displace another.
 const orders=n===3?[[0,1,2],[0,2,1],[1,0,2],[2,1,0]]:n===2?[[0,1],[1,0]]:[[0]];
 let best=null;
 function attempt(cap,targets=candidates){
  for(const order of orders){
   const parts=[],obstacles=[...listBounds];
   for(const i of order){
    const rect=place(rows[i],targets[i],obstacles,cap);
    if(rect){parts.push(rect);obstacles.push(rect);}
   }
   const heights=parts.map(p=>p.visibleHeight);
   const balance=refined&&heights.length>1?Math.min(...heights)*5-(Math.max(...heights)-Math.min(...heights))*2.2:0;
   const score=parts.length*10000+parts.reduce((sum,p)=>sum+p.score,0)+balance;
   if(!best||score>best.score)best={parts,score};
  }
 }
 attempt(Infinity);
 if(refined&&n===3){
  const sizes=best.parts.map(p=>p.visibleHeight);
  if(sizes.length<3||Math.min(...sizes)<(tall?385:250)||Math.max(...sizes)>Math.min(...sizes)*1.4){
   // A slightly smaller large figure can free enough room for its companions.
   for(const cap of (tall?[490,445,400]:[330,290,255]))attempt(cap);
   // If a wide phrase occupies both side zones, try a diagonal/corner triangle
   // rather than inserting a miniature figure beneath the text.
   const alternates=[[[.24,.22],[.77,.22],[.76,.77]],[[.24,.24],[.76,.75],[.23,.75]]];
   if(best.parts.length<3||Math.min(...best.parts.map(p=>p.visibleHeight))<(tall?365:245)){
    for(const alt of alternates)attempt(tall?450:330,alt.map(([x,y])=>[flip?1-x:x,y]));
   }
  }
 }
 return (best?.parts||[]).map(p=>({x:0,y:0,w:p.w,h:p.h,parts:[p],zone:'around'}));
}
function modernChrome(ctx,w,h,item,kind,t,design,images,card){
 const font=CARD_FONTS[design.fontStyle]?.family||LATIN_FONT,refined=styled(card.layoutStyle),adaptive=card.layoutStyle===4;
 const label=cardLabel(kind,item);
 const right=76,flagW=58,flagH=38,flagGap=12,flagsW=flagW*2+flagGap+28;
 const flagsX=w-right-flagsW;
 let size=30;
 ctx.font='800 '+size+'px '+font;
 while(ctx.measureText(label).width+86>flagsX-98&&size>17){size--;ctx.font='800 '+size+'px '+font;}
 const labelWidth=ctx.measureText(label).width,titleW=labelWidth+86;
 box(ctx,76,63,titleW,62,26,t.panel,t.doodle+'a0');
 star(ctx,99,94,12,t.accent,0);
 write(ctx,label,119,95,size,820,t.accent,font);
 star(ctx,119+labelWidth+20,94,12,t.accent,0);
 box(ctx,flagsX,63,flagsW,62,22,t.panel,t.doodle+'a0');
 const langs=card.languages||['ja','es'];
 drawFlag(ctx,langs[0],flagsX+14,75,flagW,flagH);
 drawFlag(ctx,langs[1],flagsX+14+flagW+flagGap,75,flagW,flagH);
 const hasCast=images.characters?images.characters.some(Boolean):design.characters.some(Boolean);
 const center=h/2,band=hasCast?Math.min(h*(refined?.51:.44),refined?680:610):Math.min(h*.75,h-280);
 const bodyY=center-band/2,bodyBottom=center+band/2;
 const bounds=[];
 writeBody(ctx,w,h,item,kind,t,card.scale*(adaptive&&h>=1700?(kind==='phrase'?1.04:1.12):adaptive&&h>=1250?1.04:1),Boolean(images.background),card.furigana!==false,bounds,card.typeStyle??2,{modern:true,y:bodyY,bottom:bodyBottom,font,refined,strokeMode:card.strokeMode,strokeColor:design.theme===1||design.theme===4?'#ffffff':'#fff9ea'});
 const obstacles=[{x:76,y:63,w:titleW,h:62},{x:flagsX,y:63,w:flagsW,h:62},...bounds];
 const groups=modernCast(w,h,images,design,a=>spriteCrop(a,ctx),obstacles,card.castScales,refined,adaptive);
 if(card.recordDesign){card.renderedSprites=new Set(groups.flatMap(g=>g.parts.map(p=>p.image)));card.textBounds=bounds;card.artBounds=groups.flatMap(g=>g.parts);}
 const r=rng(design.seed);
 if(hasCast)for(const side of [-1,1]){
  const x=w*(.5+.41*side),stageMid=h*.69,sz=28;
  ornament(ctx,x,stageMid,sz,t.doodle,design.seed+side);
  for(let i=0;i<2;i++)star(ctx,x+(r()-.5)*55,stageMid+(r()-.5)*sz,7+r()*8,t.doodle,r());
 }
 for(const g of groups)paintGroup(ctx,g);
 const footY=h-125,mid=footY+45;
 box(ctx,64,footY,w-128,90,26,t.panel,t.doodle+'85');
 const handle='@asallamsensei',site='asallamsensei.com',photoSize=refined?80:67;
 const start=92,gap=24,iconGap=9,limit=w-92-(images.portrait?photoSize+18:0);
 let contactSize=refined?36:39,iconSize=refined?37:40;
 const contactWeight=refined?600:700;
 ctx.font=contactWeight+' '+contactSize+'px '+font;
 const total=()=>ctx.measureText(handle).width+ctx.measureText(site).width+2*(iconGap+iconSize)+gap;
 while(total()>limit-start&&contactSize>22){contactSize--;iconSize--;ctx.font=contactWeight+' '+contactSize+'px '+font;}
 const hx=start+iconSize+iconGap;
 whatsAppIcon(ctx,start,mid,iconSize);
 write(ctx,handle,hx,mid,contactSize,contactWeight,t.accent,font);
 const gx=hx+ctx.measureText(handle).width+gap;
 globeIcon(ctx,gx,mid,iconSize,t.accent);
 write(ctx,site,gx+iconSize+iconGap,mid,contactSize,contactWeight,t.accent,font);
 if(images.portrait)photo(ctx,images.portrait,w-92-photoSize,footY+(90-photoSize)/2,photoSize);
 return ctx.canvas;
}
function drawCard(canvas,card){
 const {format,item,kind,design,images,scale,furigana=true,typeStyle=1,castStyle=1,castScales}=card;
 const [W,H]=format,w=1080,h=H*1080/W;
 if(canvas.width!==W)canvas.width=W;if(canvas.height!==H)canvas.height=H;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Tu navegador no pudo preparar la tarjeta.');
 ctx.setTransform(W/w,0,0,H/h,0,0);ctx.direction='ltr';ctx.lang='ja';
 const t=THEMES[design.theme];
 const image=images.background;
 handmadePaper(ctx,w,h,t,design.seed);
 if(image){
  cover(ctx,image,w,h);
  // Decoration edges stay visible, while reading always has its own ink/paper.
  const wash=ctx.createLinearGradient(0,0,0,h);
  wash.addColorStop(0,'#fdf1dc12');wash.addColorStop(.3,'#fdf1dc08');wash.addColorStop(.69,'#fdf1dc0a');wash.addColorStop(1,'#fdf1dc14');
  ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
 }
 if(!image){
  ctx.lineWidth=1.6;box(ctx,35,33,w-70,h-66,42,'#fff0',t.doodle+'65');
 }
 if(isModern(card.layoutStyle))return modernChrome(ctx,w,h,item,kind,t,design,images,card);
 const title={x:76,y:63,w:440,h:62};
 box(ctx,title.x,title.y,title.w,title.h,26,t.panel,t.doodle+'a0');
 write(ctx,'✦  '+cardLabel(kind,item),99,95,30,820,t.accent);
 const bounds=[title];
 writeBody(ctx,w,h,item,kind,t,scale,Boolean(image),furigana,bounds,typeStyle);
 const groups=uniformCast(w,h,images,design,asset=>spriteCrop(asset,ctx),bounds,castStyle,castScales);
 if(card.recordDesign)card.renderedSprites=new Set(groups.flatMap(group=>group.parts.map(part=>part.image)));
 if(!groups.some(group=>group.zone==='top'))write(ctx,'日本語',w-88,95,32,750,t.ink,JP_FONT,'right');
 const r=rng(design.seed),stageMid=h*ART_TOP+(h-ART_BOTTOM-h*ART_TOP)*.54;
 for(const side of [-1,1]){
  const x=w*(.5+.37*side),s=Math.min(46,(h-ART_BOTTOM-h*ART_TOP)*.21);
  ornament(ctx,x,stageMid,s,t.doodle,design.seed+side);
  for(let i=0;i<3;i++)star(ctx,x+(r()-.5)*75,stageMid+(r()-.5)*s*2,9+r()*9,t.doodle,r());
 }
 for(const group of groups)paintGroup(ctx,group);
 const footY=h-151;
 ctx.lineWidth=2;box(ctx,64,footY,w-128,110,26,t.panel,t.doodle+'85');
 write(ctx,'Asallam Sensei',92,footY+29,29,830,t.ink);
 const contactY=footY+77,handle='@asallamsensei',site='asallamsensei.com';
 const start=92,limit=images.portrait?w-185:w-91,gap=25,iconGap=10;
 let contactSize=43,iconSize=44;
 ctx.font='700 '+contactSize+'px '+LATIN_FONT;
 const contactWidth=()=>ctx.measureText(handle).width+ctx.measureText(site).width+2*(iconSize+iconGap)+gap;
 while(contactWidth()>limit-start&&contactSize>27){
  contactSize--;iconSize--;
  ctx.font='700 '+contactSize+'px '+LATIN_FONT;
 }
 whatsAppIcon(ctx,start,contactY,iconSize);
 const handleX=start+iconSize+iconGap;
 write(ctx,handle,handleX,contactY,contactSize,700,t.accent);
 const globeX=handleX+ctx.measureText(handle).width+gap;
 globeIcon(ctx,globeX,contactY,iconSize,t.accent);
 write(ctx,site,globeX+iconSize+iconGap,contactY,contactSize,700,t.accent);
 if(images.portrait){
  const px=w-160;photo(ctx,images.portrait,px,footY+17,71);
  write(ctx,'Tu profe',px-22,footY+32,25,750,t.accent,LATIN_FONT,'right');
  const ay=footY+32;
  ctx.save();
  ctx.strokeStyle=t.accent;ctx.lineWidth=2.2;
  ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();
  ctx.moveTo(px-18,ay-1);ctx.quadraticCurveTo(px-12,ay-2,px-5,ay+3);
  ctx.moveTo(px-9,ay-3);ctx.lineTo(px-5,ay+3);ctx.lineTo(px-12,ay+5);
  ctx.stroke();ctx.restore();
 }
 return canvas;
}
const socialTypes={
 word:{intro:'Una palabra en japonés',prompt:'¿En qué situación usarías esta palabra?',tags:['#VocabularioJapones','#PalabrasEnJapones']},
 phrase:{intro:'Una frase en japonés',prompt:'¿En qué situación usarías esta frase?',tags:['#FrasesEnJapones','#JaponesEnContexto']},
 kanji:{intro:'Un kanji para repasar',prompt:'¿Ya reconocías este kanji?',tags:['#AprendeKanji','#KanjiJapones']}
};
function publicationNote(item,kind,network='general'){
 const copy=socialCopy(item,kind);
 const text=network==='general'?[item.jp,item.romaji,item.es,'asallamsensei.com'].filter(Boolean).join('\n'):copy[network]||copy.instagram;
 return text+'\n\n'+copy.hashtags+'\n';
}
function appendNote(entries,recipe,network='general'){
 entries.push({name:recipe.file.replace(/\.png$/i,'.txt'),bytes:new TextEncoder().encode(publicationNote(recipe.item,recipe.kind,network))});
}
function socialCopy(item,kind){
 const type=kind==='kanji-approved'?socialTypes.kanji:Object.hasOwn(socialTypes,kind)?socialTypes[kind]:socialTypes.word;
 const line=value=>str(value).replace(/\s+/gu,' ');
 const jp=line(item?.jp),romaji=line(item?.romaji),es=str(item?.es);
 if(!jp||!es)return {facebook:'',instagram:'',tiktok:'',x:'',hashtags:''};
 const credit='Asallam Sensei · asallamsensei.com';
 const profile=[jp,romaji,es].filter(Boolean).join('\n');
 return {
  facebook:[type.intro+': '+jp+(romaji?' ('+romaji+')':'')+' = '+es,type.prompt,'Más japonés con '+credit].join('\n\n'),
  instagram:[type.intro+' ✨',profile,'Guárdalo para tu próximo repaso.\n'+credit].join('\n\n'),
  x:[jp,romaji,es,'asallamsensei.com'].filter(Boolean).join(' · '),
  tiktok:['Reto rápido: ¿qué significa «'+jp+'»?',(romaji?romaji+' → ':'')+es,credit].join('\n'),
  hashtags:['#AprendeJapones','#JaponesDesdeCero',...type.tags,'#AsallamSensei'].join(' ')
 };
}
async function copyText(value,doc,navigator){
 if(!value)return false;
 if(navigator?.clipboard?.writeText){
  try{await navigator.clipboard.writeText(value);return true;}catch(e){}
 }
 const focus=doc.activeElement,field=doc.createElement('textarea');field.value=value;
 field.setAttribute('readonly','');field.setAttribute('tabindex','-1');field.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;overflow:hidden';
 doc.body.append(field);
 try{
  field.focus();field.select?.();field.setSelectionRange?.(0,value.length);
  return doc.execCommand?.('copy')===true;
 }catch(e){return false;}
 finally{field.remove();try{focus?.focus({preventScroll:true});}catch(e){}}
}
// ZIP32, stored entries: PNG already compresses its own image bytes.
const zipCrcTable=Uint32Array.from({length:256},(_,n)=>{
 for(let i=0;i<8;i++)n=n&1?(n>>>1)^0xedb88320:n>>>1;
 return n;
});
function pngCrc(bytes){
 let crc=0xffffffff;
 for(let i=0;i<bytes.length;i++)crc=(crc>>>8)^zipCrcTable[(crc^bytes[i])&255];
 return (crc^0xffffffff)>>>0;
}
function makePngZip(entries){
 const parts=[],directory=[];
 let offset=0,directorySize=0;
 for(const {name,bytes,blob,crc:knownCrc} of entries){
  // Internal filenames use ASCII only. Blob parts avoid retaining every PNG as a JS byte array.
  const filename=Uint8Array.from(name,c=>c.charCodeAt(0)),size=blob?.size??bytes.length;
  const crc=knownCrc??pngCrc(bytes);
  if(offset+size+filename.length+30>0xffffffff)throw Error('El ZIP supera el tamaño máximo. Elige menos formatos o un rango más corto.');
  const local=new DataView(new ArrayBuffer(30));
  local.setUint32(0,0x04034b50,true);local.setUint16(4,20,true);local.setUint16(12,33,true);
  local.setUint32(14,crc,true);local.setUint32(18,size,true);local.setUint32(22,size,true);local.setUint16(26,filename.length,true);
  parts.push(local.buffer,filename,blob??bytes);
  const central=new DataView(new ArrayBuffer(46));
  central.setUint32(0,0x02014b50,true);central.setUint16(4,20,true);central.setUint16(6,20,true);central.setUint16(14,33,true);
  central.setUint32(16,crc,true);central.setUint32(20,size,true);central.setUint32(24,size,true);central.setUint16(28,filename.length,true);central.setUint32(42,offset,true);
  directory.push(central.buffer,filename);directorySize+=46+filename.length;
  offset+=30+filename.length+size;
 }
 if(offset+directorySize+22>0xffffffff)throw Error('El ZIP supera el tamaño máximo.');
 const end=new DataView(new ArrayBuffer(22));
 end.setUint32(0,0x06054b50,true);end.setUint16(8,entries.length,true);end.setUint16(10,entries.length,true);
 end.setUint32(12,directorySize,true);end.setUint32(16,offset,true);
 return new Blob([...parts,...directory,end.buffer],{type:'application/zip'});
}
const BATCH_LIMIT=100;
function batchRange(start,end,limit){
 const first=Number(start),last=Number(end);
 if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last<first||last>limit)
  return {error:'Escribe un rango válido entre 1 y '+limit+'.'};
 if(last-first+1>BATCH_LIMIT)return {error:'Puedes generar hasta '+BATCH_LIMIT+' tarjetas por lote.'};
 return {first,last,count:last-first+1};
}
function batchPools(lists,seed){
 const shuffle=(pool,key)=>{
  const values=[...pool],r=rng(seed+'|'+key);
  for(let i=values.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[values[i],values[j]]=[values[j],values[i]];}
  return values;
 };
 const common=shuffle(lists.backgrounds||[],'comun'),out={common};
 for(const key of BACKGROUND_FORMATS)out[key]=shuffle(lists.backgroundsByFormat?.[key]||[],key);
 return out;
}
function batchBackground(design,pools,key,index){
 const pool=pools[key]?.length?pools[key]:pools.common;
 const fallback=pools.common;
 return {...design,background:pool.length?pool[index%pool.length]:design.background,
  fallbackBackground:fallback.length?fallback[index%fallback.length]:design.fallbackBackground};
}
const RECIPE_HEADER='ASALLAM TARJETITAS · RECETAS V1';
const recipeFiles='png|webp|jpe?g';
function recipeAsset(value){
 if(value===null)return null;
 const clean=assetName(value,recipeFiles);
 if(!clean)throw Error('Nombre de recurso no válido.');
 return clean;
}
const recipeCodePattern=/^T[A-Z0-9]{7}-[0-9]{1,6}-(?:1-1|3-4|9-16|4-5|[0-9]{3,4}X[0-9]{3,4})$/;
function recipeDocument(records){
 const line=s=>String(s||'').replace(/[\r\n]+/gu,' / ');
 const lines=[RECIPE_HEADER,'Abre Tarjetitas → Recuperar tarjeta por código. Carga este TXT y elige el código del nombre de tu PNG.',
  'Se conserva la receta visual. Usa los mismos recursos y, para idénticas fuentes y píxeles, el mismo navegador y equipo.',
  'Si usaste una foto local, vuelve a cargar esa misma foto en Más opciones. El TXT no contiene fotos ni se sube a internet.',''];
 for(const r of records){
  const a=r.design;
  lines.push(r.code+' | '+r.file,'Texto: '+line(r.item.jp)+' · '+line(r.item.romaji)+' · '+line(r.item.es),
   'Formato: '+r.format.join(' × ')+' px | Número visible: '+r.item.number+' | Color: '+THEMES[a.theme].name+' | Furigana: '+(r.furigana?'sí':'no'),
   'Fondo: '+(a.background||'papel del generador')+' | Personajes visibles: '+(r.visible.join(', ')||'ninguno'),
   'RECETA '+JSON.stringify(r),'');
 }
 return lines.join('\n')+'\n';
}
function parseRecipes(text){
 if(typeof text!=='string'||text.length>4*1024*1024||!text.startsWith(RECIPE_HEADER))throw Error('Selecciona el TXT de recetas de Tarjetitas.');
 const records=new Map();
 for(const line of text.split(/\r?\n/u)){
  if(!line.startsWith('RECETA '))continue;
  const r=JSON.parse(line.slice(7));
  if(!r||typeof r!=='object')throw Error('El TXT tiene una receta no válida.');
  const a=r.design,item=r.item;
  if(typeof r.code!=='string'||!recipeCodePattern.test(r.code)||typeof r.file!=='string'||!/^(?:[a-zA-Z0-9-]+\/)?[A-Za-z0-9-]+\.png$/u.test(r.file)||!r.file.endsWith('-'+r.code+'.png')||records.has(r.code)||records.size>=500||!Object.hasOwn(LABELS,r.kind)||
      !Array.isArray(r.format)||r.format.length!==2||!r.format.every(Number.isInteger)||
      r.format[0]<360||r.format[0]>2160||r.format[1]<360||r.format[1]>2400||r.format[0]/r.format[1]<.48||r.format[0]/r.format[1]>1.35||
      !item||!Number.isInteger(item.number)||item.number<1||item.number>999999||
      ['jp','romaji','es','extra','example'].some(k=>typeof item[k]!=='string'||item[k].length>2000)||
      !Array.isArray(item.ruby)||item.ruby.length>300||
      item.ruby.some(t=>typeof t?.base!=='string'||t.base.length>2000||(t.ruby!==undefined&&(typeof t.ruby!=='string'||t.ruby.length>2000)))||
      !a||(a.manual!==undefined&&typeof a.manual!=='boolean')||!Number.isInteger(a.theme)||!THEMES[a.theme]||!Number.isFinite(a.seed)||a.seed<0||a.seed>=1||
      !Number.isInteger(a.bottomCount)||a.bottomCount<1||a.bottomCount>3||
      !Array.isArray(a.characters)||a.characters.length>4||!Array.isArray(a.guests)||a.guests.length!==2||
      a.guests.some(g=>!Array.isArray(g)||g.length>2)||!Number.isFinite(r.scale)||r.scale<.5||r.scale>1.5||
      (r.layoutStyle!==undefined&&![1,2,3,4].includes(r.layoutStyle))||(styled(r.layoutStyle)&&!STROKE_MODES.includes(r.strokeMode))||(isModern(r.layoutStyle)&&(!Number.isInteger(a.fontStyle)||!CARD_FONTS[a.fontStyle]||!Number.isInteger(a.composition)||!COMPOSITIONS[a.composition]||a.characters.length>3||a.extraCharacter!==null||a.guests.some(g=>g.length)||!Array.isArray(r.languages)||r.languages.length!==2||r.languages.some(l=>!LANGUAGE_FLAGS.includes(l))))||
      (r.typeStyle!==undefined&&![1,2].includes(r.typeStyle))||(r.castStyle!==undefined&&![1,2,3].includes(r.castStyle))||typeof r.furigana!=='boolean'||typeof r.localPortrait!=='boolean')throw Error('El TXT tiene una receta incompleta o no válida.');
  [a.background,...a.characters,a.extraCharacter,...a.guests.flat(),r.portrait].forEach(recipeAsset);
  if(r.castStyle===3){
   const scales=r.castScales,names=new Set(castNames(a));
   if(!scales||typeof scales!=='object'||Array.isArray(scales)||
      Object.keys(scales).length!==names.size||[...names].some(n=>!Object.hasOwn(scales,n)||!scaleIsValid(scales[n])))
    throw Error('El TXT tiene un ajuste de personajes incompleto o no válido.');
  }
  records.set(r.code,r);
 }
 if(!records.size)throw Error('No encontré recetas en el TXT.');
 return records;
}
function recipePrefix(){
 const n=crypto.getRandomValues(new Uint32Array(1))[0];
 return 'T'+n.toString(36).toUpperCase().padStart(7,'0');
}
function captureRecipe(frame,snapshot,index,key,prefix,fileStem){
 const {design:d,images:a,item}=frame;
 const keyCode=key==='custom'?frame.format.join('X'):key;
 const code=prefix+'-'+index+'-'+keyCode;
 const file=fileStem+'-'+code+'.png';
 const {jp,romaji,es,number,ruby,extra='',example=''}=item;
 const seen=frame.renderedSprites||new Set();
 const visible=[
  ...d.characters.filter((_,i)=>seen.has(a.characters[i])),
  ...(seen.has(a.extraCharacter)?[d.extraCharacter]:[]),
  ...d.guests.flatMap((g,j)=>g.filter((_,i)=>seen.has(a.guests[j][i])))
 ].filter(Boolean);
 return {code,file,visible,kind:frame.kind,format:frame.format,scale:frame.scale,furigana:Boolean(frame.furigana),
  item:{jp,romaji,es,number,ruby,extra,example},
  typeStyle:frame.typeStyle??1,castStyle:frame.castStyle??1,
  ...(isModern(frame.layoutStyle)?{layoutStyle:frame.layoutStyle,languages:frame.languages||['ja','es']}:{}),
  ...(styled(frame.layoutStyle)?{strokeMode:frame.strokeMode||'auto'}:{}),
  ...(frame.castStyle===3?{castScales:castScalesFor([
   ...d.characters.filter((_,i)=>a.characters[i]),...(a.extraCharacter?[d.extraCharacter]:[]),
   ...d.guests.flatMap((g,j)=>g.filter((_,i)=>a.guests[j][i]))
  ],frame.castScales)}:{}),
  localPortrait:Boolean(snapshot.localPortrait&&a.portrait),
  portrait:a.portrait&&!snapshot.localPortrait?snapshot.lists.portrait:null,
  design:{theme:d.theme,seed:d.seed,bottomCount:d.bottomCount,...(isModern(frame.layoutStyle)?{fontStyle:d.fontStyle,composition:d.composition}:{}),...(d.manual?{manual:true}:{}),background:a.backgroundName||null,
   characters:d.characters.map((name,i)=>a.characters[i]?name:null),
   extraCharacter:a.extraCharacter?d.extraCharacter:null,
   guests:d.guests.map((group,j)=>group.map((name,i)=>a.guests[j][i]?name:null))}};
}
function appendRecipes(entries,records){
 entries.push({name:'recetas-tarjetitas.txt',bytes:new TextEncoder().encode(recipeDocument(records))});
}
const api={TZ,FORMATS,THEMES,CARD_FONTS,COMPOSITIONS,modernDesign,modernCast,approvedKanjiCards,publicationNote,appendNote,dateKey,hash,rng,chooseDaily,manifestLists,characterFilePath,makeCatalog,searchCards,defaultSpanishLines,compose,uniformCast,castScalesFor,spriteCrop,cardLabel,rubyTokens,sentenceRuby,rubyRows,wrap,drawCard,socialCopy,copyText,makePngZip,pngCrc,batchRange,batchPools,batchBackground,captureRecipe,appendRecipes,recipeDocument,parseRecipes};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
const $=id=>root.document.getElementById(id);
const canvas=$('card'),images=new Map();
const state={day:dateKey(),kind:'word',revision:0,format:'1-1',size:FORMATS['1-1'],palette:-1,castCount:3,fontStyle:-1,composition:-1,strokeMode:'auto',scale:1,furigana:true,lists:manifestLists(null),catalog:makeCatalog(),item:null,token:0,localPortrait:null,portraitRequest:0};
const activeManifest=root.document.currentScript?.dataset.backgroundManifest||'manifest-fondos-vivos.json';
const files={curated:'data/tarjetas.json',words:'data/Vocabulario_N5.json',phrases:'data/Oraciones_N5_Bloque_01.json',kanji:'data/kanji_n5.json',manifest:'data/palabras/'+activeManifest+'?v='+CAST_RELEASE};
function request(url){
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),8500);
 return fetch(url,{signal:abort.signal,...(url===files.manifest?{cache:'no-cache'}:{})}).then(r=>r.ok?r.json():null).catch(()=>null).finally(()=>clearTimeout(timer));
}
function loadImage(path,cache=images){
 if(!path)return Promise.resolve(null);
 if(cache.has(path)){const hit=cache.get(path);if(cache!==images){cache.delete(path);cache.set(path,hit);}return hit;}
 const p=new Promise(resolve=>{
  const image=new Image();
  const done=ok=>{clearTimeout(timer);image.onload=image.onerror=null;resolve(ok&&image.naturalWidth?image:null);};
  const timer=setTimeout(()=>done(false),4400);
  image.onload=()=>done(true);image.onerror=()=>done(false);image.src=path;
 });
 cache.set(path,p);
 if(cache!==images&&cache.size>48)cache.delete(cache.keys().next().value);
 return p;
}
let searchMatches=[];
function setOptions(){
 const select=$('selection'), frag=document.createDocumentFragment();
 const query=$('cardSearch').value, searching=!!query.trim();
 searchMatches=searchCards(state.catalog.cards[state.kind],query);
 const current=searchMatches.some(item=>item.id===state.item?.id);
 if(searching&&(!current||!searchMatches.length)){
  const placeholder=document.createElement('option');
  placeholder.value='';placeholder.disabled=true;
  placeholder.textContent=searchMatches.length?'Elige un resultado':'Sin resultados';
  frag.append(placeholder);
 }
 for(const item of searchMatches){
  const option=document.createElement('option');option.value=item.id;option.textContent=item.jp+' · '+item.es;frag.append(option);
 }
 select.replaceChildren(frag);
 if(current)select.value=state.item.id;
 else if(searching)select.value='';
 if(!initializing)select.disabled=!searchMatches.length;
 $('clearSearch').hidden=!query;
 $('searchCount').textContent=!searching?'':!searchMatches.length?'No hay coincidencias en esta categoría.':searchMatches.length===1?'1 coincidencia':searchMatches.length+' coincidencias';
}
function clearSearch(){
 $('cardSearch').value='';
 setOptions();
}
$('cardSearch').oninput=setOptions;
$('cardSearch').onkeydown=e=>{
 if(e.isComposing)return;
 if(e.key==='Enter'&&e.target.value.trim()&&searchMatches.length){
  e.preventDefault();choose(searchMatches[0]);
 }else if(e.key==='Escape'&&e.target.value){
  e.preventDefault();clearSearch();
 }
};
$('clearSearch').onclick=()=>{clearSearch();$('cardSearch').focus();};
const currentDaily=()=>chooseDaily(state.catalog.cards[state.kind],state.day,state.kind);
let activeSocial={},copyRun=0;
const socialFields={facebook:'socialFacebook',instagram:'socialInstagram',tiktok:'socialTikTok',x:'socialX',hashtags:'socialTags'};
function updateSocial(item,kind){
 activeSocial=socialCopy(item,kind);copyRun++;
 for(const [key,id] of Object.entries(socialFields))$(id).textContent=activeSocial[key];
 $('socialManual').hidden=true;$('socialManual').value='';$('socialStatus').textContent='';
}
document.querySelectorAll('[data-copy]').forEach(button=>{button.onclick=async()=>{
 const key=button.dataset.copy,value=activeSocial[key];
 if(!value)return;
 const current=++copyRun,manual=$('socialManual'),status=$('socialStatus');
 manual.hidden=true;status.textContent='';
 const copied=await copyText(value,document,root.navigator);
 if(current!==copyRun)return;
 if(copied){status.textContent=key==='hashtags'?'Hashtags copiados.':'Texto copiado.';return;}
 manual.value=value;manual.hidden=false;manual.focus();manual.select?.();
 status.textContent='No se pudo copiar automáticamente. Puedes copiar el texto del cuadro.';
};});
// Local presentation overrides are keyed by catalog identity, not displayed number.
const cardEdits=new Map();
const editKey=(kind,item)=>'asallam:tarjetitas:edicion:'+kind+':'+item.id;
const editSpanish=value=>String(value).replace(/\r\n?/g,'\n').split('\n').map(line=>line.replace(/\s+/gu,' ').trim()).join('\n').trim().slice(0,500);
const editNumber=value=>/^\d{1,6}$/.test(value)&&Number(value)>0?Number(value):null;
function getEdit(kind,item){
 const key=editKey(kind,item);
 if(!cardEdits.has(key)){
  let saved=null;
  try{saved=JSON.parse(root.localStorage?.getItem(key)||'null');}catch(e){}
  const es=typeof saved?.es==='string'?editSpanish(saved.es):'';
  const number=editNumber(String(saved?.number??''));
  cardEdits.set(key,{...(es?{es}:{}),...(number?{number}:{})});
 }
 return cardEdits.get(key);
}
function saveEdit(edit){
 const key=editKey(state.kind,state.item);
 cardEdits.set(key,edit);
 try{
  if(Object.keys(edit).length)root.localStorage?.setItem(key,JSON.stringify(edit));
  else root.localStorage?.removeItem(key);
 }catch(e){}
}
function presentationItem(kind,item){
 return {...item,romaji:item.romaji.replace(/_\d+$/u,''),es:defaultSpanishLines(item.es),...getEdit(kind,item)};
}
function displayedItem(){
 return state.item?presentationItem(state.kind,state.item):null;
}
function refreshSocial(){
 if(state.item)updateSocial({...state.item,...getEdit(state.kind,state.item)},state.kind);
}
function syncEditFields(){
 const item=displayedItem();
 $('cardSpanish').value=item.es;
 $('cardNumber').value=String(item.number);
 $('cardNumber').removeAttribute('aria-invalid');
 $('cardEditStatus').textContent='';
}
function applyEdit(key,value){
 const edit={...getEdit(state.kind,state.item)};
 const baseline=key==='es'?defaultSpanishLines(state.item.es):state.item[key];
 if(value&&value!==baseline)edit[key]=value;
 else delete edit[key];
 saveEdit(edit);
 refreshSocial();
 void render();
}
$('cardSpanish').oninput=e=>{if(state.item)applyEdit('es',editSpanish(e.target.value));};
$('cardSpanish').onblur=e=>{if(state.item)e.target.value=displayedItem().es;};
$('cardNumber').oninput=e=>{
 if(!state.item)return;
 const raw=e.target.value,number=editNumber(raw);
 const invalid=raw!==''&&!number;
 if(invalid)$('cardNumber').setAttribute('aria-invalid','true');
 else $('cardNumber').removeAttribute('aria-invalid');
 $('cardEditStatus').textContent=invalid?'Escribe un número entero del 1 al 999999.':'';
 if(number||!raw)applyEdit('number',number);
};
$('cardNumber').onblur=e=>{
 if(!state.item)return;
 e.target.value=String(displayedItem().number);
 $('cardNumber').removeAttribute('aria-invalid');
 $('cardEditStatus').textContent='';
};
$('resetCard').onclick=()=>{
 if(!state.item)return;
 saveEdit({});syncEditFields();refreshSocial();void render();
};
let mainOverride=null,mainReady=null,mainBase=null,mainSlots=[],mainSync=true,designLocks={};
function resetMainEditor(){
 mainOverride=null;mainSync=true;mainBase=null;$('mainStatus').textContent='';
}
function choose(item){
 resetMainEditor();state.item=item;state.revision=0;$('selection').value=item.id;
 syncEditFields();refreshSocial();void render();
}
const trioFormats=['1-1','3-4','9-16'];
let preparingTrio=false,initializing=true,batchRunning=false,batchStopped=false;
function syncTrio(){
 $('downloadThree').disabled=initializing||preparingTrio||batchRunning||batchSampleBusy||!state.item;
 syncBatch();
}
function clickSnapshot(){
 const item=displayedItem();
 const {kind,day,revision,lists,palette,castCount,fontStyle,composition,strokeMode,scale,furigana,localPortrait}=state;
 return {item,kind,day,revision,lists,palette,castCount,fontStyle,composition,strokeMode,scale,furigana,localPortrait,mainOverride,locks:{...designLocks},notes:$('includeNotes').checked,network:$('noteNetwork').value};
}
function frameFor(snapshot,format,size){
 const {item,kind,day,revision,lists,palette,scale,furigana}=snapshot;
 const [W,H]=size;
 const design=modernDesign(day,item.id,revision,[1080,H*1080/W],lists,palette,format,snapshot.castCount,snapshot.fontStyle,snapshot.composition,snapshot.locks);
 if(snapshot.mainOverride){
  Object.assign(design,snapshot.mainOverride);
  if(Object.hasOwn(snapshot.mainOverride,'background'))design.fallbackBackground=null;
 }
 return {format:size,item,kind,design,images:{},scale,furigana,typeStyle:2,castStyle:3,layoutStyle:4,strokeMode:snapshot.strokeMode||'auto',languages:['ja','es'],castScales:castScalesFor(castNames(design),lists.characterScales)};
}
async function frameImages(design,snapshot,valid=()=>true,cache=images){
 const art=name=>loadImage(characterFilePath(name,snapshot.lists),cache);
 const backgroundReady=art(design.background).then(async image=>{
  if(image)return {image,name:design.background};
  if(!valid()||design.fallbackBackground===design.background)return {image:null,name:null};
  const fallback=await art(design.fallbackBackground);
  return {image:fallback,name:fallback?design.fallbackBackground:null};
 });
 const fontReady=design.fontStyle!==undefined&&document.fonts?.load?Promise.all([
 ...[400,500,600,700,800].map(weight=>document.fonts.load(weight+' 30px '+(CARD_FONTS[design.fontStyle]?.family||LATIN_FONT),'Español 123').catch(()=>[])),
 document.fonts.load('600 80px "Tarjetitas Klee"',snapshot.item?.jp||'日本語').catch(()=>[])
 ]):document.fonts?.ready;
 const loadCharacter=async name=>{
  const image=await art(name);
  if(image||!valid())return {image,name};
  let fallback=snapshot.lists.characterFallbacks?.[name];
  const tried=new Set([name]);
  while(fallback&&!tried.has(fallback)&&valid()){
   tried.add(fallback);
   const original=await art(fallback);
   if(original)return {image:original,name:fallback};
   fallback=snapshot.lists.characterFallbacks?.[fallback];
  }
  return {image:null,name};
 };
 const [background,resolvedChars,portrait,extraCharacter,guests]=await Promise.all([
  backgroundReady,Promise.all(design.characters.map(loadCharacter)),
  snapshot.localPortrait||art(snapshot.lists.portrait),art(design.extraCharacter),Promise.all((design.guests||[]).map(group=>Promise.all(group.map(art)))),fontReady
 ]);
 // Capture the actually loaded asset in a recipe. Historical recipe playback uses its exact original filename.
 design.characters=resolvedChars.map(row=>row.name);design.character=design.characters[0]||null;
 const characters=resolvedChars.map(row=>row.image);
 return {background:background.image,backgroundName:background.name,characters,portrait,extraCharacter,guests};
}
async function render(){
 const token=++state.token,snapshot=clickSnapshot(),{item,kind}=snapshot;
 if(!item)return;
 mainReady=null;$('mainApply').disabled=true;
 checkSample();
 const [W,H]=state.size,frame=frameFor(snapshot,state.format,state.size);
 $('dimensions').textContent=W+' × '+H+' px';
 $('card-description').textContent=[cardLabel(kind,item),item.jp,item.romaji,item.es,item.extra,item.example].filter(Boolean).join('. ');
 canvas.style.setProperty('--preview-width',H>W?Math.max(420,700*W/H)+'px':'660px');
 drawCard(canvas,frame);$('download').disabled=$('downloadPair').disabled=true;
 frame.images=await frameImages(frame.design,snapshot,()=>token===state.token);
 if(token!==state.token)return;
 frame.recordDesign=true;drawCard(canvas,frame);$('download').disabled=$('downloadPair').disabled=false;
 mainReady={frame,snapshot};
 $('mainReset').disabled=!mainOverride;
 if($('mainEditor').open){
  if(mainSync||!mainBase)syncMainEditor();
  $('mainApply').disabled=false;
 }
}
function format(key,size=FORMATS[key]){
 if(!size)return;
 state.format=key;state.size=size;
 if(!mainOverride)mainSync=true;
 document.querySelectorAll('[data-format]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.format===key)));
 $('custom').setAttribute('aria-pressed',String(key==='custom'));
 void render();
}
$('approvedJson').onchange=async e=>{
 const file=e.target.files?.[0],status=$('approvedStatus');
 if(!file)return;
 try{
  if(file.size>8*1024*1024)throw Error('El JSON supera 8 MB.');
  const cards=approvedKanjiCards(JSON.parse(await file.text()));
  state.catalog.cards['kanji-approved']=cards;
  for(const id of ['kind','batchKind']){
   const select=$(id);
   if(!Array.from(select.options).some(o=>o.value==='kanji-approved'))select.append(new Option('Kanji definitivos (local)','kanji-approved'));
  }
  $('kind').value='kanji-approved';$('kind').onchange({target:$('kind')});
  $('batchKind').value='kanji-approved';$('batchKind').onchange();
  status.textContent=cards.length+' kanji definitivos cargados. No se mezclan con el catálogo original.';
 }catch(err){status.textContent='No se pudo cargar: '+err.message;}
 finally{e.target.value='';}
};
$('kind').onchange=e=>{state.kind=e.target.value;if(!LABELS[state.kind])state.kind='word';clearSearch();choose(currentDaily());};
$('selection').onchange=e=>{const item=state.catalog.cards[state.kind].find(x=>x.id===e.target.value);if(item)choose(item);};
$('today').onclick=()=>{state.day=dateKey();clearSearch();choose(currentDaily());};
$('random').onclick=()=>{
 const cards=state.catalog.cards[state.kind],other=cards.filter(x=>x.id!==state.item?.id);
 if($('cardSearch').value)clearSearch();
 choose(pick(other,Math.random)||cards[0]);
};
const lockFields={randomBackground:['background','fallbackBackground'],randomPalette:['theme'],randomCast:['characters','character','bottomCount'],randomFont:['fontStyle'],randomComposition:['composition']};
function captureDesignLocks(){
 const d=mainReady?.frame.design;
 if(!d)return;
 for(const [id,keys] of Object.entries(lockFields))for(const key of keys){
  if($(id).checked)delete designLocks[key];else designLocks[key]=d[key];
 }
}
for(const id of Object.keys(lockFields))$(id).onchange=()=>{captureDesignLocks();checkSample();};
$('design').onclick=()=>{captureDesignLocks();resetMainEditor();state.revision++;void render();};
$('castCount').onchange=e=>{state.castCount=Number(e.target.value);for(const k of lockFields.randomCast)delete designLocks[k];if(mainOverride){const {characters,character,bottomCount,extraCharacter,guests,manual,...rest}=mainOverride;mainOverride=Object.keys(rest).length?rest:null;}mainSync=true;void render();};
$('fontStyle').replaceChildren(new Option('Automática','-1'),...CARD_FONTS.map((f,i)=>new Option(f.name,String(i))));
$('fontStyle').onchange=e=>{state.fontStyle=Number(e.target.value);delete designLocks.fontStyle;void render();};
$('composition').replaceChildren(new Option('Automática','-1'),...COMPOSITIONS.map((v,i)=>new Option(v,String(i))));
$('composition').onchange=e=>{state.composition=Number(e.target.value);delete designLocks.composition;void render();};
$('strokeMode').onchange=e=>{state.strokeMode=STROKE_MODES.includes(e.target.value)?e.target.value:'auto';void render();};
$('includeNotes').onchange=$('noteNetwork').onchange=()=>checkSample();
document.querySelectorAll('[data-format]').forEach(b=>b.onclick=()=>format(b.dataset.format));
function customSize(){
 const w=Number($('customWidth').value),h=Number($('customHeight').value);
 return Number.isInteger(w)&&Number.isInteger(h)&&w>=360&&w<=2160&&h>=360&&h<=2400&&w/h>=.48&&w/h<=1.35?[w,h]:null;
}
const customError='Usa un ancho entre 360 y 2160 px, un alto entre 360 y 2400 px y una proporción de 0,48 a 1,35.';
$('custom').onclick=()=>{
 const size=customSize();
 if(!size){$('status').textContent=customError;return;}
 $('status').textContent='';format('custom',size);
};
async function decodeLocalPortrait(file){
 if(file.size>15*1024*1024)throw Error('Elige una imagen de menos de 15 MB.');
 // Raster only, even when a browser supplies the wrong or an empty MIME type.
 const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
 const png=[137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n);
 const jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 const webp=[82,73,70,70].every((n,i)=>bytes[i]===n)&&[87,69,66,80].every((n,i)=>bytes[i+8]===n);
 if(!png&&!jpg&&!webp)throw Error('Elige una foto en formato JPG, PNG o WebP.');
 const url=URL.createObjectURL(file);
 try{
  return await new Promise((resolve,reject)=>{
   const image=new Image();
   const done=ok=>{
    clearTimeout(timer);image.onload=image.onerror=null;
    if(ok&&image.naturalWidth&&image.naturalHeight)resolve(image);
    else reject(Error('No se pudo abrir la foto. Prueba con otro archivo.'));
   };
   const timer=setTimeout(()=>done(false),8000);
   image.onload=()=>done(true);image.onerror=()=>done(false);image.src=url;
  });
 }finally{URL.revokeObjectURL(url);}
}
$('localPortrait').onchange=async e=>{
 const file=e.target.files?.[0];e.target.value='';if(!file)return;
 const requested=++state.portraitRequest;
 $('portraitStatus').textContent='Abriendo foto…';
 try{
  const image=await decodeLocalPortrait(file);
  if(requested!==state.portraitRequest)return;
  state.localPortrait=image;$('removePortrait').hidden=false;
  $('portraitStatus').textContent='Foto añadida a la tarjeta.';void render();
 }catch(error){if(requested===state.portraitRequest)$('portraitStatus').textContent=error.message;}
};
$('removePortrait').onclick=()=>{
 state.portraitRequest++;state.localPortrait=null;$('localPortrait').value='';
 $('removePortrait').hidden=true;$('portraitStatus').textContent='Foto local quitada.';void render();
};
$('palette').append(new Option('Automática (según diseño)','-1'),...THEMES.map((t,i)=>new Option(t.name,String(i))));
$('palette').onchange=e=>{
 state.palette=Number(e.target.value);delete designLocks.theme;
 if(mainOverride){const {theme,...rest}=mainOverride;mainOverride=Object.keys(rest).length?rest:null;}
 mainSync=true;void render();
};
$('furigana').checked=state.furigana;$('furigana').onchange=e=>{state.furigana=e.target.checked;void render();};
$('textScale').oninput=e=>{state.scale=Number(e.target.value)||1;void render();};
$('themeToggle').onclick=()=>{
 const html=document.documentElement,light=html.dataset.theme!=='light';
 html.dataset.theme=light?'light':'dark';$('themeToggle').setAttribute('aria-pressed',String(light));
 $('themeToggle').textContent=light?'Modo oscuro':'Modo claro';
};
$('download').onclick=()=>{
 const info={item:state.item,kind:state.kind,format:state.format};
 $('status').textContent='';
 try{
  canvas.toBlob(blob=>{
   if(!blob){$('status').textContent='No se pudo guardar el PNG. Vuelve a intentarlo.';return;}
   const url=URL.createObjectURL(blob),a=document.createElement('a');
   a.download='asallam-'+LABELS[info.kind].toLowerCase()+'-'+info.item.number+'-'+info.format+'.png';a.href=url;
   document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  },'image/png');
 }catch(e){$('status').textContent='No se pudo guardar el PNG en este navegador.';}
};
function canvasPng(canvas){
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
  if(blob)resolve(blob);
  else reject(Error('No se pudo generar una imagen.'));
 },'image/png'));
}
$('downloadPair').onclick=async()=>{
 if(!mainReady||initializing||preparingTrio||batchRunning)return;
 const {frame,snapshot}=mainReady;
 const button=$('downloadPair'),status=$('status');button.disabled=true;
 try{
  const copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;copy.getContext('2d').drawImage(canvas,0,0);
  const recipe=captureRecipe(frame,snapshot,snapshot.item.number,state.format,recipePrefix(),'asallam-'+LABELS[snapshot.kind].toLowerCase()+'-'+snapshot.item.number);
  const png=await canvasPng(copy),entries=[{name:recipe.file,bytes:new Uint8Array(await png.arrayBuffer())}];
  appendNote(entries,recipe,$('noteNetwork').value);appendRecipes(entries,[recipe]);
  const a=document.createElement('a'),url=URL.createObjectURL(makePngZip(entries));
  try{a.download='tarjetita-'+recipe.code+'.zip';a.href=url;document.body.append(a);a.click();}
  finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
  status.textContent='ZIP listo: PNG, TXT y receta.';
 }catch(e){status.textContent='No se pudo preparar el ZIP.';}
 finally{button.disabled=!mainReady;}
};
$('downloadThree').onclick=async()=>{
 if(preparingTrio||batchRunning||batchSampleBusy||initializing||!state.item)return;
 const snapshot=clickSnapshot();
 preparingTrio=true;syncTrio();
 const button=$('downloadThree'),status=$('status');
 button.setAttribute('aria-busy','true');status.textContent='Preparando los 3 tamaños…';
 try{
  const badge='asallam-'+LABELS[snapshot.kind].toLowerCase()+'-'+snapshot.item.number;
  const entries=[],records=[],prefix=recipePrefix(),scratch=document.createElement('canvas');
  for(const key of trioFormats){
   const frame=frameFor(snapshot,key,FORMATS[key]);
   frame.images=await frameImages(frame.design,snapshot);
   frame.recordDesign=true;drawCard(scratch,frame);
   const blob=await canvasPng(scratch);
   const recipe=captureRecipe(frame,snapshot,snapshot.item.number,key,prefix,badge+'-'+key);
   records.push(recipe);entries.push({name:recipe.file,bytes:new Uint8Array(await blob.arrayBuffer())});
   if(snapshot.notes)appendNote(entries,recipe,snapshot.network);
  }
  appendRecipes(entries,records);
  const url=URL.createObjectURL(makePngZip(entries)),a=document.createElement('a');
  try{
   a.download=badge+'-3-tamanos.zip';a.href=url;document.body.append(a);a.click();
  }finally{
   a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  status.textContent='ZIP listo con los 3 tamaños'+(snapshot.notes?' y sus TXT.':'.');
 }catch(e){
  status.textContent='No se pudo preparar el ZIP. Vuelve a intentarlo.';
 }finally{
  preparingTrio=false;button.removeAttribute('aria-busy');syncTrio();
 }
};
const batchSizeFields=()=>Array.from(document.querySelectorAll('[name="batchSize"]'));
const storedBatchKind=()=>$('batchKind').value;
function readBatch(){
 const kind=storedBatchKind(),rows=state.catalog.cards[kind];
 const range=batchRange($('batchStart').value,$('batchEnd').value,rows.length);
 const keys=batchSizeFields().filter(x=>x.checked).map(x=>x.value);
 const custom=keys.includes('custom')?customSize():null;
 return {kind,rows,range,keys,custom,error:range.error||(!keys.length?'Elige al menos un tamaño.':keys.includes('custom')&&!custom?'Revisa el ancho y el alto en Más opciones. '+customError:'')};
}
let batchSamplePlan=null,batchSampleBusy=false;
function batchMaterial({kind,rows,range,keys,custom}){
 const cards=rows.slice(range.first-1,range.last).map(item=>({index:item.number,item:presentationItem(kind,item)}));
 const snapshot={...clickSnapshot(),kind,mainOverride:null};
 const stamp=JSON.stringify([kind,range.first,range.last,keys,custom,snapshot.day,snapshot.palette,snapshot.scale,snapshot.furigana,snapshot.castCount,snapshot.fontStyle,snapshot.composition,snapshot.strokeMode,snapshot.locks,snapshot.notes,snapshot.network,cards]);
 return {cards,snapshot,stamp};
}
function clearSample(note=''){
 batchSamplePlan=null;$('batchSamples').replaceChildren();$('batchSamples').hidden=true;
 $('batchSample').textContent='Ver muestra del lote';$('batchSampleNote').textContent=note;
}
function matchesSample(plan,material){
 return plan?.stamp===material.stamp&&plan.photo===material.snapshot.localPortrait;
}
function checkSample(settings=readBatch()){
 if(!batchSamplePlan||batchRunning||batchSampleBusy)return;
 if(settings.error||!matchesSample(batchSamplePlan,batchMaterial(settings)))clearSample('Cambiaste los ajustes. Puedes ver una nueva muestra.');
}
function syncBatch(){
 const settings=readBatch(),{rows,range,keys,error}=settings;
 checkSample(settings);
 for(const id of ['batchKind','batchStart','batchEnd','batchSizes'])$(id).disabled=initializing||batchRunning||batchSampleBusy;
 $('batchStart').max=$('batchEnd').max=String(rows.length);
 $('batchRange').textContent='Numeración original: 1 a '+rows.length+'. Hasta 100 tarjetas por lote.';
 $('batchCount').textContent=initializing?'Cargando catálogo…':error||range.count+' '+(range.count===1?'tarjeta':'tarjetas')+' · '+range.count*keys.length+' PNG';
 $('batchDownload').disabled=initializing||batchRunning||preparingTrio||batchSampleBusy||!!error;
 $('batchSample').disabled=$('batchDownload').disabled;
}
$('batchKind').onchange=()=>{
 $('batchStart').value='1';$('batchEnd').value=String(Math.min(BATCH_LIMIT,state.catalog.cards[storedBatchKind()].length));
 syncBatch();
};
for(const id of ['batchStart','batchEnd','customWidth','customHeight'])$(id).addEventListener('input',syncBatch);
$('batchSizes').onchange=syncBatch;
$('batchCards').addEventListener('toggle',()=>{
 if(!$('batchCards').open||initializing||batchRunning)return;
 $('batchKind').value=state.kind;$('batchKind').onchange();
});
const newBatchSeed=()=>String(Date.now())+'|'+String(Math.random());
async function makeBatchFrame(material,settings,pools,seed,i,key,cache,valid){
 const card={...material.snapshot,revision:hash(seed)+i,item:material.cards[i].item};
 const size=key==='custom'?settings.custom:FORMATS[key],frame=frameFor(card,key,size);
 if(!Object.hasOwn(card.locks,'background'))frame.design=batchBackground(frame.design,pools,key,i);
 frame.images=await frameImages(frame.design,card,valid,cache);frame.recordDesign=true;
 return {card,frame,size};
}
$('batchSample').onclick=async ()=>{
 const settings=readBatch();
 if(initializing||batchRunning||batchSampleBusy||preparingTrio||settings.error)return;
 const material=batchMaterial(settings),seed=newBatchSeed(),pools=batchPools(material.snapshot.lists,seed);
 const key=settings.keys[0],indexes=[...new Set([0,Math.floor((material.cards.length-1)/2),material.cards.length-1])];
 const cache=new Map(),samples=new Map(),scratch=document.createElement('canvas'),figures=document.createDocumentFragment();
 clearSample('Preparando muestra…');batchSampleBusy=true;syncTrio();
 try{
  for(const i of indexes){
   const model=await makeBatchFrame(material,settings,pools,seed,i,key,cache);
   drawCard(scratch,model.frame);
   const blob=await canvasPng(scratch);
   samples.set(i,{...model,blob});
   const figure=document.createElement('figure'),thumb=document.createElement('canvas'),caption=document.createElement('figcaption');
   thumb.width=160;thumb.height=Math.round(160*model.size[1]/model.size[0]);
   thumb.getContext('2d').drawImage(scratch,0,0,thumb.width,thumb.height);
   const {index,item}=material.cards[i];caption.textContent='#'+index+' · '+item.jp;
   thumb.setAttribute('role','img');thumb.setAttribute('aria-label',caption.textContent);
   figure.append(thumb,caption);figures.append(figure);
  }
  const current=readBatch();
  const plan={stamp:material.stamp,photo:material.snapshot.localPortrait,seed,key,samples};
  if(current.error||!matchesSample(plan,batchMaterial(current))){clearSample('Cambiaste los ajustes. Vuelve a generar la muestra.');return;}
  batchSamplePlan=plan;
  $('batchSamples').replaceChildren(figures);$('batchSamples').hidden=false;
  $('batchSample').textContent='Sortear otra muestra';
  $('batchSampleNote').textContent='Muestra en '+(key==='custom'?settings.custom.join(' × ')+' px':key.replace('-',':'))+'. El ZIP conserva estos diseños.';
 }catch(e){clearSample('No se pudo preparar la muestra. Vuelve a intentar.');}
 finally{cache.clear();scratch.width=scratch.height=1;batchSampleBusy=false;syncTrio();}
};
$('batchCancel').onclick=()=>{batchStopped=true;$('batchCancel').disabled=true;$('batchStatus').textContent='Cancelando…';};
$('batchForm').onsubmit=async e=>{
 e.preventDefault();
 if(initializing||preparingTrio||batchRunning||batchSampleBusy)return;
 const settings=readBatch(),{kind,range,keys,error}=settings;
 const status=$('batchStatus'),progress=$('batchProgress');
 if(error){status.textContent=error;return;}
 // Freeze options and local edits so changing the preview won't affect the ZIP.
 const material=batchMaterial(settings),{cards,snapshot}=material;
 checkSample(settings);
 const plan=batchSamplePlan,seed=plan?.seed||newBatchSeed();
 const pools=batchPools(snapshot.lists,seed);
 const scratch=document.createElement('canvas'),cache=new Map(),entries=[],records=[],lotCode=recipePrefix();
 const prefix='asallam-'+LABELS[kind].toLowerCase();
 const total=range.count*keys.length;
 batchRunning=true;batchStopped=false;syncTrio();
 $('batchDownload').setAttribute('aria-busy','true');
 $('batchCancel').hidden=false;$('batchCancel').disabled=false;
 progress.hidden=false;progress.max=total;progress.value=0;
 status.textContent='Preparando '+total+' PNG. Mantén esta pestaña abierta.';
 try{
  for(let i=0;i<cards.length&&!batchStopped;i++){
   const {index}=cards[i];
   for(const key of keys){
    if(batchStopped)break;
    const saved=key===plan?.key?plan.samples.get(i):null;
    const {frame,card,size}=saved||await makeBatchFrame(material,settings,pools,seed,i,key,cache,()=>!batchStopped);
    if(batchStopped)break;
    if(!saved)drawCard(scratch,frame);
    const blob=saved?.blob||await canvasPng(scratch),crc=pngCrc(new Uint8Array(await blob.arrayBuffer()));
    if(batchStopped)break;
    const dir=key==='custom'?size.join('x'):key;
    const recipe=captureRecipe(frame,card,index,key,lotCode,dir+'/'+prefix+'-'+String(index).padStart(3,'0'));
    records.push(recipe);entries.push({name:recipe.file,blob,crc});
    if(snapshot.notes)appendNote(entries,recipe,snapshot.network);
    progress.value=records.length;
    if(records.length%keys.length===0||records.length===1)
     status.textContent='Generados '+records.length+' de '+total+' PNG.';
    // Let the browser paint progress and process cancel clicks.
    await new Promise(resolve=>setTimeout(resolve,0));
   }
  }
  if(batchStopped){status.textContent='Lote cancelado. No se descargó ningún archivo.';return;}
  appendRecipes(entries,records);
  const zip=makePngZip(entries),url=URL.createObjectURL(zip),a=document.createElement('a');
  try{
   a.download=prefix+'-'+range.first+'-a-'+range.last+'-'+keys.length+'-tamanos.zip';
   a.href=url;document.body.append(a);a.click();
  }finally{
   a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  status.textContent='ZIP listo: '+range.count+' '+(range.count===1?'tarjeta':'tarjetas')+' en '+keys.length+' '+(keys.length===1?'tamaño':'tamaños')+' ('+total+' PNG'+(snapshot.notes?' + '+total+' TXT':'')+').';
 }catch(e){
  status.textContent=batchStopped?'Lote cancelado. No se descargó ningún archivo.':
   'No se pudo preparar el ZIP. Prueba con menos tamaños o un rango más corto.';
 }finally{
  cache.clear();scratch.width=scratch.height=1;
  if(batchStopped)progress.hidden=true;
  batchRunning=false;$('batchCancel').hidden=true;$('batchDownload').removeAttribute('aria-busy');syncTrio();
 }
};
let replayRecipes=new Map(),replayRun=0,replayShown=null,replayOriginal=null,replayFrame=null,whichOriginalSlots=[];
const playerSlots=[
 ['recipeTop','Arriba'],['recipeTopGuest1','Arriba · acompañante 1'],['recipeTopGuest2','Arriba · acompañante 2'],
 ['recipeLeft','Costado'],['recipeLeftGuest1','Costado · acompañante 1'],['recipeLeftGuest2','Costado · acompañante 2'],
 ['recipeBottom1','Abajo · personaje 1'],['recipeBottom2','Abajo · personaje 2'],['recipeBottom3','Abajo · personaje 3']
];
function visualName(value){
 return value.replace(/[+]{0,2}\.(png|webp|jpe?g)$/i,'').replace(/^(?:chibi-original-|chibi-|anime-|fondo-anime-)/,'')
  .replace(/^(?:1-1|3-4|9-16)-/,'').replace(/-(?:cien|vivo|vivos)$/,'').replace(/-/g,' ')+(state.lists.archivedCharacters?.includes(value)?' (archivo)':'');
}
function buildOptions(control,names,empty,chosen){
 const options=new Set(names.filter(Boolean));
 if(chosen)options.add(chosen);
 const sorted=[...options].sort((a,b)=>visualName(a).localeCompare(visualName(b),'es'));
 control.replaceChildren(new Option(empty,''),...sorted.map(name=>new Option(visualName(name),name)));
 control.value=chosen||'';
}
const modernSlots=[['recipeBottom1','Personaje 1'],['recipeBottom2','Personaje 2'],['recipeBottom3','Personaje 3']];
function editorDefaults(r){
 const d=r.design,cast=d.characters.filter(Boolean);
 if(isModern(r.layoutStyle))return Array.from({length:3},(_,i)=>d.characters[i]||'');
 const shown=new Set(Array.isArray(r.visible)?r.visible:[...cast,d.extraCharacter,...d.guests.flat()]);
 const keep=name=>shown.has(name)?name||'':'';
 const top=d.manual?d.characters[0]:cast.length>=3?cast[0]:null;
 const bottom=d.manual?d.characters.slice(1):(top?cast.slice(1):cast).slice(0,d.bottomCount);
 return [keep(top),keep(d.guests[0][0]),keep(d.guests[0][1]),keep(d.extraCharacter),keep(d.guests[1][0]),keep(d.guests[1][1]),keep(bottom[0]),keep(bottom[1]),keep(bottom[2])];
}
const slotId=(prefix,id)=>prefix+id.slice(6);
function populateEditor(r,prefix){
 const backgrounds=[...state.lists.backgrounds,...Object.values(state.lists.backgroundsByFormat).flat(),r.design.background];
 buildOptions($(prefix+'Background'),backgrounds,'Papel del generador',r.design.background);
 const palette=$(prefix+'Palette');palette.replaceChildren(...THEMES.map((t,i)=>new Option(t.name,String(i))));palette.value=String(r.design.theme);
 const slots=editorDefaults(r);
 const names=[...state.lists.characters,...r.design.characters,r.design.extraCharacter,...r.design.guests.flat()];
 const options=document.createDocumentFragment();
 const useSlots=isModern(r.layoutStyle)?modernSlots:playerSlots;
 $(prefix+'Cast').dataset.modern=String(isModern(r.layoutStyle));
 for(let i=0;i<useSlots.length;i++){
  const [name,text]=useSlots[i],id=slotId(prefix,name),label=document.createElement('label'),select=document.createElement('select');
  label.htmlFor=id;label.textContent=text;select.id=id;
  buildOptions(select,names,'Sin personaje',slots[i]);options.append(label,select);
 }
 $(prefix+'Cast').replaceChildren(options);
 return slots;
}
function showEditor(r){whichOriginalSlots=populateEditor(r,'recipe');$('recipeEditor').hidden=false;}
function designChanges(prefix,base,originalSlots){
 const modern=$(prefix+'Cast').dataset.modern==='true';
 const chosen=(modern?modernSlots:playerSlots).map(([id])=>$(slotId(prefix,id)).value),present=chosen.filter(Boolean);
 if(new Set(present).size!==present.length)return {error:'No repitas el mismo personaje en dos espacios.'};
 if(modern){const updates={},bg=$(prefix+'Background').value||null,theme=Number($(prefix+'Palette').value);
 if(bg!==base.background)updates.background=bg;if(theme!==base.theme)updates.theme=theme;
 if(chosen.some((x,i)=>x!==originalSlots[i]))Object.assign(updates,{manual:true,characters:present,character:present[0]||null,extraCharacter:null,guests:[[],[]],bottomCount:Math.max(1,present.length)});
 return {updates};}
 const [top,top1,top2,left,left1,left2,b1,b2,b3]=chosen;
 if((!top&&(top1||top2))||(!left&&(left1||left2)))return {error:'Si quieres un acompañante, elige también un personaje principal para esa zona.'};
 const updates={},bg=$(prefix+'Background').value||null,theme=Number($(prefix+'Palette').value);
 if(bg!==base.background)updates.background=bg;
 if(theme!==base.theme)updates.theme=theme;
 if(chosen.some((x,i)=>x!==originalSlots[i]))Object.assign(updates,{manual:true,bottomCount:3,characters:[top,b1,b2,b3].map(n=>n||null),
  extraCharacter:left||null,guests:[[top1,top2].filter(Boolean),[left1,left2].filter(Boolean)]});
 return {updates};
}
function syncMainEditor(){
 if(!mainReady)return;
 const {frame,snapshot}=mainReady;
 const captured=captureRecipe(frame,snapshot,1,'1-1','','');
 mainBase=captured.design;mainSlots=populateEditor(captured,'main');mainSync=false;
}
$('mainEditor').addEventListener('toggle',()=>{
 if(!$('mainEditor').open)return;
 if(mainSync||!mainBase)syncMainEditor();
 $('mainApply').disabled=!mainReady;
});
$('mainApply').onclick=()=>{
 if(!mainBase||!mainReady)return;
 const {updates,error}=designChanges('main',mainBase,mainSlots);
 if(error){$('mainStatus').textContent=error;return;}
 if(!Object.keys(updates).length){$('mainStatus').textContent='No hay cambios que aplicar.';return;}
 mainOverride={...mainOverride,...updates};
 if(updates.characters){state.castCount=updates.characters.length;$('castCount').value=String(state.castCount);delete designLocks.characters;delete designLocks.character;delete designLocks.bottomCount;}
 if(Object.hasOwn(updates,'background')){delete designLocks.background;delete designLocks.fallbackBackground;}
 if(Object.hasOwn(updates,'theme'))delete designLocks.theme;mainSync=true;
 $('mainStatus').textContent='Diseño personalizado. Se aplica también al PNG y al ZIP de tres tamaños.';
 void render();
};
$('mainReset').onclick=()=>{designLocks={};for(const id of Object.keys(lockFields))$(id).checked=true;resetMainEditor();void render();};
const recipeStatus=()=>$('recipeStatus'),recipeInput=()=>$('recipeCode');
function clearReplay(){
 replayShown=replayOriginal=replayFrame=null;$('recipeCanvas').hidden=true;$('recipeDownload').hidden=true;
 $('recipeEditor').hidden=true;$('recipeEditor').open=false;$('recipeVariant').hidden=true;
}
$('recipeFile').onchange=async e=>{
 const run=++replayRun;
 clearReplay();replayRecipes=new Map();$('recipeCodes').replaceChildren();
 const input=recipeInput(),button=$('recipeShow'),status=recipeStatus(),file=e.target.files?.[0];
 input.disabled=button.disabled=true;input.value='';status.textContent='';
 if(!file)return;
 try{
  if(file.size>4*1024*1024)throw Error('El TXT supera 4 MB.');
  const records=parseRecipes(await file.text());
  if(run!==replayRun)return;
  replayRecipes=records;
  const opts=document.createDocumentFragment();
  for(const [code,r] of records){const option=document.createElement('option');option.value=code;option.label=r.item.jp+' · '+r.item.es;opts.append(option);}
  $('recipeCodes').replaceChildren(opts);
  input.disabled=button.disabled=false;
  if(records.size===1)input.value=records.keys().next().value;
  status.textContent=records.size+' '+(records.size===1?'receta cargada.':'recetas cargadas.')+' Escribe o selecciona el código del PNG.';
 }catch(err){if(run===replayRun)status.textContent=err instanceof SyntaxError?'El TXT tiene una receta dañada.':err.message;}
};
recipeInput().oninput=()=>{replayRun++;clearReplay();};
$('replayForm').onsubmit=async e=>{
 e.preventDefault();
 const run=++replayRun,status=recipeStatus();
 clearReplay();
 const key=recipeInput().value.trim().toUpperCase(),r=replayRecipes.get(key);
 if(!r){status.textContent='No encontré ese código en este TXT.';return;}
 await renderReplay(r,run,true);
};
async function renderReplay(r,run,original=false){
 const status=recipeStatus();
 if(r.localPortrait&&!state.localPortrait){status.textContent='Esta tarjeta usaba una foto local. Carga la misma foto en Más opciones y vuelve a recuperar el diseño.';return;}
 status.textContent=original?'Recuperando diseño…':'Preparando la variante…';
 $('recipeDownload').disabled=true;$('recipeVariant').disabled=true;
 try{
  const shot={...r,localPortrait:r.localPortrait?state.localPortrait:null,lists:{portrait:r.portrait,archivedCharacters:state.lists.archivedCharacters,activeCharacterFiles:state.lists.activeCharacterFiles}};
  const design={...r.design,fallbackBackground:null};
  const loaded=await frameImages(design,shot,()=>run===replayRun,new Map());
  if(run!==replayRun)return;
  if((design.background&&!loaded.background)||(r.portrait&&!loaded.portrait)||
      design.characters.some((n,i)=>n&&!loaded.characters[i])||(design.extraCharacter&&!loaded.extraCharacter)||
      design.guests.some((g,j)=>g.some((n,i)=>n&&!loaded.guests[j][i])))throw Error('No se pudo cargar algún recurso original. Vuelve a intentar.');
  const cv=$('recipeCanvas'),frame={...r,design,images:loaded,recordDesign:true};
  drawCard(cv,frame);cv.hidden=false;
  replayFrame={frame,shot};replayShown=r;
  $('recipeDownload').hidden=!original;$('recipeDownload').disabled=false;
  $('recipeVariant').hidden=original;$('recipeVariant').disabled=false;
  if(original){replayOriginal=r;showEditor(r);}
  status.textContent=original?'Diseño original recuperado: '+r.item.jp+' · '+r.format.join(' × ')+' px.':
   'Variante lista. Personajes visibles: '+frame.renderedSprites.size+'.';
 }catch(err){if(run===replayRun){status.textContent=err.message;$('recipeDownload').disabled=!replayShown;$('recipeVariant').disabled=!replayShown;}}
}
$('recipeApply').onclick=async ()=>{
 const r=replayOriginal;
 if(!r)return;
 const {updates,error}=designChanges('recipe',r.design,whichOriginalSlots);
 if(error){recipeStatus().textContent=error;return;}
 const design={...r.design,...updates};
 // An edited v3 recipe keeps recorded values for old sprites and uses today's review for replacements.
 const castScales=r.castStyle===3?castScalesFor(castNames(design),{...state.lists.characterScales,...r.castScales}):r.castScales;
 await renderReplay({...r,design,castScales},++replayRun);
};
$('recipeReset').onclick=()=>{if(replayOriginal)void renderReplay(replayOriginal,++replayRun,true);};
$('recipeVariant').onclick=async ()=>{
 const r=replayShown,saved=replayFrame,button=$('recipeVariant');
 if(!r||!saved||r===replayOriginal)return;
 button.disabled=true;
 try{
  const [,number,...parts]=r.code.split('-'),formatCode=parts.join('-');
  const codeKey=formatCode.includes('X')?'custom':formatCode;
  const prefix=recipePrefix(),stem=r.file.split('/').pop().split('-T')[0];
  const recipe=captureRecipe(saved.frame,saved.shot,Number(number),codeKey,prefix,stem);
  const png=await canvasPng($('recipeCanvas'));
  if(replayShown!==r)return;
  const entries=[{name:recipe.file,bytes:new Uint8Array(await png.arrayBuffer())}];
  if($('includeNotes').checked)appendNote(entries,recipe,$('noteNetwork').value);
  appendRecipes(entries,[recipe]);
  const a=document.createElement('a'),url=URL.createObjectURL(makePngZip(entries));
  try{a.download='asallam-variante-'+recipe.code+'.zip';a.href=url;document.body.append(a);a.click();}
  finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
  recipeStatus().textContent='Variante guardada con el código '+recipe.code+'.';
 }catch(e){recipeStatus().textContent='No se pudo guardar la variante.';}
 finally{if(replayShown===r)button.disabled=false;}
};
$('recipeDownload').onclick=async ()=>{
 const r=replayShown;
 if(!r||r!==replayOriginal)return;
 try{
  const blob=await canvasPng($('recipeCanvas'));
  if(replayShown!==r)return;
  const a=document.createElement('a'),url=URL.createObjectURL(blob);
  try{a.download=r.file.split('/').pop();a.href=url;document.body.append(a);a.click();}
  finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
 }catch(e){recipeStatus().textContent='No se pudo descargar el PNG recuperado.';}
};
const tabs=[...document.querySelectorAll('[data-tab]')];
function activateTab(key){
 for(const tab of tabs){
  const on=tab.dataset.tab===key;tab.setAttribute('aria-selected',String(on));tab.tabIndex=on?0:-1;
  $(tab.getAttribute('aria-controls')).hidden=!on;
 }
}
tabs.forEach((tab,i)=>{
 tab.onclick=()=>activateTab(tab.dataset.tab);
 tab.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();const j=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
  tabs[j].focus();activateTab(tabs[j].dataset.tab);
 };
});
async function init(){
 const controls=['kind','selection','cardSearch','today','random','design','cardSpanish','cardNumber','resetCard','approvedJson'].map($);
 controls.forEach(x=>x.disabled=true);$('status').textContent='Cargando tarjetas…';
 // Draw an immediate source-verified fallback, then use the complete selection.
 setOptions();choose(currentDaily());
 const values=await Promise.all(Object.values(files).map(request));
 const [curated,words,phrases,kanji,manifest]=values;
 state.catalog=makeCatalog(curated,words,phrases,kanji);state.lists=manifestLists(manifest);state.day=dateKey();
 setOptions();choose(currentDaily());
 controls.forEach(x=>x.disabled=false);initializing=false;syncTrio();
 $('status').textContent=curated||words||phrases||kanji?'':'Mostrando tarjetas básicas mientras el catálogo no está disponible.';
}
init().catch(()=>{initializing=false;syncTrio();$('status').textContent='No se pudieron cargar todas las tarjetas. Puedes seguir usando la vista básica.';['kind','selection','cardSearch','today','random','design','cardSpanish','cardNumber','resetCard','approvedJson'].map($).forEach(b=>b.disabled=false);});
})(typeof window!=='undefined'?window:globalThis);









