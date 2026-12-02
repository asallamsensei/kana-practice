/* Cada nota y cada día se guardan por separado: dos pestañas no reescriben el cuaderno completo. */
(() => {
  'use strict';
  const copy = value => JSON.parse(JSON.stringify(value));
  const plain = x => x && typeof x === 'object' && !Array.isArray(x);
  const safe = key => typeof key === 'string' && !['__proto__','constructor','prototype'].includes(key);
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  const sections = new Map();
  function fields(state) {
    const out = new Map();
    const put = (path,value) => out.set(JSON.stringify(path),value);
    for (const [prop,val] of Object.entries(state)) {
      if (['notes','months','marks'].includes(prop) && plain(val)) {
        for (const [key,value] of Object.entries(val)) {
          if (prop==='marks' && Array.isArray(value)) for (const d of value) put([prop,key,d],true);
          else if (prop!=='marks') put([prop,key],value);
        }
      } else if (prop==='seen' && Array.isArray(val)) {
        for (const id of val) put([prop,id],true);
      } else if (prop==='texts' && Array.isArray(val)) {
        for (let i=0;i<val.length;i++) put([prop,String(i)],val[i]);
      } else put([prop],val);
    }
    return out;
  }
  function apply(state,path,value) {
    if (!Array.isArray(path) || !path.length || !safe(path[0])) return;
    const [prop,key,day] = path;
    if (path.length===1 && !['notes','months','marks','seen','texts'].includes(prop)) {
      if (value===null) delete state[prop]; else state[prop]=value;
    } else if (path.length===2 && prop==='seen' && Number.isInteger(key)) {
      const set=new Set(state.seen||[]); if (value===true) set.add(key); else set.delete(key);
      state.seen=[...set].sort((a,b)=>a-b);
    } else if (path.length===2 && safe(key) && ['notes','months','texts'].includes(prop)) {
      const obj=state[prop] ||= prop==='texts' ? [state.name||'','','','','',''] : {};
      if (prop==='texts' && !/^[0-5]$/.test(key)) return;
      if (value===null) delete obj[key]; else obj[key]=value;
    } else if (path.length===3 && prop==='marks' && safe(key) && ['number','string'].includes(typeof day)) {
      const obj=state.marks ||= {}, set=new Set(obj[key]||[]);
      if (value===true) set.add(day); else set.delete(day);
      if (set.size) obj[key]=[...set].sort((a,b)=>typeof a==='number'?a-b:String(a).localeCompare(String(b)));
      else delete obj[key];
    }
  }
  function register(name,key,validate,initial,flush) {
    const prefix=key+'.campo.';
    function read() {
      const prev=localStorage.getItem(key);
      let state=prev===null ? initial() : validate(JSON.parse(prev));
      for (let i=0;i<localStorage.length;i++) {
        const k=localStorage.key(i);
        if (!k?.startsWith(prefix)) continue;
        const value=localStorage.getItem(k);
        if (value===null) continue;
        apply(state,JSON.parse(k.slice(prefix.length)),JSON.parse(value));
      }
      return validate(state);
    }
    function write(old,now) {
      const a=fields(old), b=fields(now);
      for (const path of new Set([...a.keys(),...b.keys()])) {
        const prior=a.get(path), value=b.get(path);
        if (!same(prior,value)) localStorage.setItem(prefix+path,JSON.stringify(value??null));
      }
    }
    function save(now) { write(baseline,now); baseline=copy(now); }
    let baseline=initial();
    function load() {baseline=read(); return copy(baseline);}
    sections.set(name,{read,write,validate,flush});
    return {load,save,read};
  }
  window.ProverbiosRespaldo={register};

  // Conserva los datos actuales en conflictos; añade datos y días de la copia que falten.
  function merge(imported,current,kind) {
    const result={...imported,...current};
    for (const key of ['notes','months']) {
      if (imported[key] || current[key]) result[key]={...imported[key],...current[key]};
    }
    if (kind==='hoja') for (const key of ['mode','month','count','choices','orderVersion','name']) {
      if (current[key]===undefined && imported[key]!==undefined) result[key]=imported[key];
    }
    if (imported.texts || current.texts) result.texts=Array.from({length:6},(_,i)=>current.texts?.[i] || imported.texts?.[i] || '');
    result.marks={};
    for (const key of new Set([...Object.keys(imported.marks||{}),...Object.keys(current.marks||{})])) {
      result.marks[key]=[...new Set([...(current.marks?.[key]||[]),...(imported.marks?.[key]||[])])];
    }
    if (kind==='libro') result.seen=[...new Set([...imported.seen,...current.seen])];
    return result;
  }
  const dialog=document.createElement('dialog');
  dialog.id='backup-dialog';
  dialog.setAttribute('aria-labelledby','backup-title');
  dialog.innerHTML='<div class="dialog-head"><h2 id="backup-title">Copia de respaldo</h2><button type="button" data-close aria-label="Cerrar copia de respaldo">✕</button></div>'+
    '<p>Guarda tus notas, hábitos y marcas en un archivo privado. No se sube nada a internet.</p>'+
    '<p>Al restaurar, se añaden los datos de la copia sin borrar los actuales. Si hay dos versiones de una nota, se conserva la de este navegador.</p>'+
    '<p><button type="button" id="backup-export">Exportar copia</button> <button type="button" id="backup-import">Restaurar copia</button></p>'+
    '<input id="backup-file" type="file" accept=".json,application/json" hidden><p id="backup-status" role="status"></p>';
  document.body.append(dialog);
  const q=id=>dialog.querySelector('#'+id);
  const msg=text=>{q('backup-status').textContent=text;};
  document.getElementById('open-backup').addEventListener('click',()=>{msg('');dialog.showModal();});
  const schema='asallam.proverbios.respaldo';
  function flush(){for(const part of sections.values())if(part.flush?.()===false)throw Error();}
  q('backup-export').addEventListener('click',()=>{
    try{
      flush();
      const payload={formato:schema,version:1,fecha:new Date().toISOString(),datos:{}};
      for(const [key,part] of sections)payload.datos[key]=part.read();
      const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
      const a=document.createElement('a');
      a.href=url;a.download='Proverbios-respaldo-'+payload.fecha.slice(0,10)+'.json';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      msg('Copia preparada. Conserva el archivo para poder restaurarla.');
    }catch(_){msg('No se pudo exportar la copia. Revisa que el navegador permita guardar datos.');}
  });
  q('backup-import').addEventListener('click',()=>q('backup-file').click());
  q('backup-file').addEventListener('change',async e=>{
    const file=e.target.files?.[0];e.target.value='';
    if(!file)return;
    let jobs;
    try{
      if (file.size>5*1024*1024) throw Error();
      const raw=JSON.parse(await file.text());
      if(raw?.formato!==schema||raw.version!==1||!plain(raw.datos)||sections.size!==2)throw Error();
      flush();
      jobs=[...sections].map(([key,part])=>{
        if(!plain(raw.datos[key]))throw Error();
        const source=part.validate(raw.datos[key]), before=part.read();
        return [part,before,part.validate(merge(source,before,key))];
      });
    }catch(_){msg('Ese archivo no es una copia válida de este libro. No se restauró nada.');return;}
    try{
      for(const [part,before,after] of jobs)part.write(before,after);
      msg('Copia restaurada. Pulsa «Ver los datos restaurados» para actualizar el libro.');
      if(!q('backup-reload')){
        const reload=document.createElement('button');
        reload.id='backup-reload';reload.type='button';reload.textContent='Ver los datos restaurados';
        reload.addEventListener('click',()=>location.reload());
        dialog.append(reload);
      }
    }catch(_){msg('El navegador no pudo guardar todos los datos. Conserva tu archivo e inténtalo de nuevo.');}
  });
})();
