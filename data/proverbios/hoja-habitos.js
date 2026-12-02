/* Hoja independiente. No altera las anotaciones del libro. */
(() => {
  'use strict';
  const HABITOS = [
    ['Agua', 'Beber un vaso de agua.', 0],
    ['Movimiento', 'Caminar 5 minutos.', 1],
    ['Fruta', 'Comer una fruta entera.', 0],
    ['Cepillado', 'Cepillarte los dientes', 2],
    ['Descanso', 'Dejar el celular 30 minutos antes de dormir.', 3],
    ['Hilo dental', 'Usar hilo dental', 2]
  ];
  const FUENTES = [
    ['NHS · Guía de alimentación e hidratación', 'https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/the-eatwell-guide/'],
    ['CDC · Actividad física en adultos', 'https://www.cdc.gov/physical-activity-basics/adding-adults/'],
    ['American Dental Association · Cuidado dental en casa', 'https://www.ada.org/resources/ada-library/oral-health-topics/home-care'],
    ['CDC · Hábitos de sueño', 'https://www.cdc.gov/sleep/about/'],
    ['Lally y colaboradores · Formación de hábitos', 'https://doi.org/10.1002/ejsp.674']
  ];
  const KEY = 'asallam.proverbios.hoja-habitos.v1';
  const monthPattern = /^(20\d{2}|2100)-(0[1-9]|1[0-2])$/;
  const dias = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const dateFormat = new Intl.DateTimeFormat('es', {month:'long', year:'numeric'});
  const open = document.getElementById('print-free-habit');
  const dialog = document.createElement('dialog');
  dialog.id = 'free-habits-dialog';
  dialog.setAttribute('aria-labelledby','free-habits-title');
  dialog.innerHTML = `
    <div class="dialog-head"><h2 id="free-habits-title">Hoja de hábitos</h2><button type="button" data-close aria-label="Cerrar hoja de hábitos">✕</button></div>
    <div class="habit-sheet-options">
      <label>Tipo de hoja <select id="free-habit-mode"><option value="blank">En blanco</option><option value="personal">Personalizados</option><option value="suggested">Hábitos sugeridos</option></select></label>
      <label>Mes <input id="free-habit-month" type="month" min="2000-01" max="2100-12" required></label>
      <label>Hábitos por hoja <select id="free-habit-count"><option>1</option><option>2</option><option>4</option><option>6</option></select></label>
    </div>
    <div id="free-habit-fields" class="habit-sheet-options"></div>
    <div id="free-habit-preview"></div>
    <div class="habit-sheet-actions">
      <label><input type="checkbox" id="free-habit-include" checked> Incluir mis marcas al imprimir</label>
      <button type="button" id="free-habit-print">Imprimir o guardar PDF</button>
    </div>
    <p id="free-habit-status" role="status"></p>`;
  document.body.append(dialog);
  const printSheet = document.createElement('section');
  printSheet.id = 'free-habit-print-sheet';
  document.body.append(printSheet);
  const $ = s => dialog.querySelector(s);
  const mode = $('#free-habit-mode'), month = $('#free-habit-month'), count = $('#free-habit-count'), fields = $('#free-habit-fields');
  const preview = $('#free-habit-preview'), status = $('#free-habit-status'), print = $('#free-habit-print');
  const now = new Date();
  const current = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
  let state = {};
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) state = saved;
  } catch (_) { /* La hoja funciona aunque no se pueda recuperar el estado. */ }
  month.value = monthPattern.test(state.month || '') ? state.month : current;
  mode.value = ['suggested','personal','blank'].includes(state.mode) ? state.mode : 'blank';
  count.value = [1,2,4,6].includes(state.count) ? String(state.count) : mode.value === 'suggested' ? '6' : '1';
  const texts = Array.from({length:6}, (_,i) => {
    const value = state.texts?.[i] ?? (i === 0 ? state.name : '');
    return typeof value === 'string' ? value.slice(0,240) : '';
  });
  const defaultOrder = [0,1,2,3,5,4];
  const choices = [...defaultOrder];
  if (Array.isArray(state.choices) && state.choices.length === 6 &&
      new Set(state.choices).size === 6 && state.choices.every(i => choices.includes(i)) &&
      (state.orderVersion === 2 || !state.choices.every((value,i) => value === i))) choices.splice(0,6,...state.choices);
  if (!state.marks || typeof state.marks !== 'object' || Array.isArray(state.marks)) state.marks = {};
  const suggested = () => mode.value === 'suggested';
  const blank = () => mode.value === 'blank';
  const visibleSlots = () => Array.from({length:Number(count.value)}, (_,i) => i);
  const suggestedId = i => i === 5 ? 6 : i; // No hereda el progreso de la antigua fila «Señal».
  function row(slot) {
    if (suggested()) {
      const i = choices[slot], [short, title, ref] = HABITOS[i];
      return {short, title, ref, key:['suggested',month.value], markId:suggestedId(i)};
    }
    const title = blank() ? '' : texts[slot].trim();
    const key = slot === 0 ? ['personal',month.value,title] : ['personal',month.value,title,slot];
    return {short:'Hábito '+(slot+1), title, key, markId:0};
  }
  function getMarks(r) {
    const id = JSON.stringify(r.key);
    return new Set(Array.isArray(state.marks[id]) ? state.marks[id] : []);
  }
  function save() {
    state.month = month.value; state.mode = mode.value; state.count = Number(count.value);
    state.texts = texts; state.choices = choices; state.orderVersion = 2;
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (_) { status.textContent = 'El navegador no pudo guardar los cambios. Aún puedes imprimir la hoja.'; }
  }
  function layout() {
    const [y,m] = month.value.split('-').map(Number);
    const date = new Date(y,m-1,1);
    const offset = (date.getDay()+6)%7;
    const total = new Date(y,m,0).getDate();
    return {date, weeks: Array.from({length:Math.ceil((offset+total)/7)}, (_,w) =>
      dias.map((_,i) => {const n = w*7+i-offset+1; return n < 1 || n > total ? 0 : n;}))};
  }
  function mark(r, slot, day, forPrint) {
    const checked = r.marks.has(r.markId+':'+day);
    if (forPrint || blank()) return `<span class="habit-tick">${checked ? '✓' : ''}</span>`;
    return `<input type="checkbox" aria-label="${r.short}, día ${day}" data-mark="${slot}:${day}" ${checked ? 'checked' : ''}>`;
  }
  function render(target, forPrint = false) {
    if (!monthPattern.test(month.value)) { target.replaceChildren(); return; }
    const {date,weeks} = layout();
    const include = !blank() && (!forPrint || $('#free-habit-include').checked);
    const rows = visibleSlots().map(i => {const r = row(i); return {...r, marks:include ? getMarks(r) : new Set()};});
    const single = rows.length === 1;
    if (forPrint) target.classList.toggle('habit-dense',
      rows.length > 1 && !suggested() && rows.reduce((sum,r) => sum+r.title.length,0) > 240);
    const dates = dateFormat.format(date);
    const heading = forPrint ? '<p class="habit-sheet-brand">Asallam Sensei</p>' : '';
    const title = suggested() ? 'Hábitos sugeridos' : 'Mi hoja de hábitos';
    const labels = `<ul class="habit-legend" data-count="${rows.length}">${rows.map((r,i) => `<li><strong>${r.short}:</strong> <bdi data-title="${i}"></bdi>${r.ref === undefined ? '' : ` <sup>[${r.ref+1}]</sup>`}</li>`).join('')}</ul>`;
    const footer = `<footer class="habit-sheet-footer">
      <p><strong>Consejo:</strong> Une cada hábito a algo que ya haces. Por ejemplo: «Después de desayunar, tomo un vaso de agua». [5]</p>
      <p><strong>Referencias:</strong> ${FUENTES.map(([title,url],i) => `<a href="${url}" target="_blank" rel="noopener noreferrer">[${i+1}] ${title}</a>`).join(' · ')}</p>
    </footer>`;
    const calendar = single ? `
      <table class="habit-personal-calendar" aria-label="Calendario mensual">
        <thead><tr>${dias.map(d=>`<th scope="col">${d}</th>`).join('')}</tr></thead>
        <tbody>${weeks.map(days=>`<tr>${days.map(day=>`<td>${day ? `<span>${day}</span>${mark(rows[0],0,day,forPrint)}` : ''}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>` : `
      <div class="habit-weeks">${weeks.map((days,index) => `<table>
        <caption>Semana ${index+1}</caption><thead><tr><th scope="col">Hábito</th>${days.map((day,i)=>`<th scope="col">${dias[i]}${day ? `<br>${day}` : ''}</th>`).join('')}</tr></thead>
        <tbody>${rows.map((r,slot) => `<tr><th scope="row">${r.short}</th>${days.map(day=>`<td>${day ? mark(r,slot,day,forPrint) : ''}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>`).join('')}</div>`;
    target.innerHTML = `${heading}<h3>${title} · ${dates}</h3>${labels}
      <p class="habit-sheet-instruction">Marca solo los hábitos que hiciste cada día.</p>${calendar}${footer}`;
    for (const el of target.querySelectorAll('[data-title]')) {
      const title = rows[Number(el.dataset.title)].title;
      el.textContent = title;
      el.classList.toggle('habit-blank-line',!title);
    }
  }
  function renderFields() {
    fields.hidden = blank();
    fields.innerHTML = blank() ? '' : visibleSlots().map(i => suggested() ?
      `<label>Hábito ${i+1} <select data-choice="${i}">${defaultOrder.map(j => `<option value="${j}" ${choices[i]===j?'selected':''}>${HABITOS[j][0]}</option>`).join('')}</select></label>` :
      `<label>Hábito ${i+1} <input type="text" maxlength="240" data-text="${i}" placeholder="Puedes dejarlo en blanco"></label>`).join('');
    for (const input of fields.querySelectorAll('[data-text]')) input.value = texts[Number(input.dataset.text)];
  }
  function refresh() {
    $('#free-habit-include').closest('label').hidden = blank();
    print.disabled = !monthPattern.test(month.value);
    render(preview);
  }
  open.addEventListener('click', () => { renderFields(); refresh(); dialog.showModal(); mode.focus(); });
  for (const select of [mode,count]) select.addEventListener('change', () => { renderFields(); refresh(); save(); });
  month.addEventListener('input', () => { refresh(); if (!print.disabled) save(); });
  fields.addEventListener('input', e => {
    if (!e.target.matches('[data-text]')) return;
    texts[Number(e.target.dataset.text)] = e.target.value;
    refresh(); save();
  });
  fields.addEventListener('change', e => {
    if (!e.target.matches('[data-choice]')) return;
    const i = Number(e.target.dataset.choice), j = choices.indexOf(Number(e.target.value));
    [choices[i],choices[j]] = [choices[j],choices[i]];
    for (const select of fields.querySelectorAll('[data-choice]')) select.value = choices[Number(select.dataset.choice)];
    refresh(); save();
  });
  preview.addEventListener('change', e => {
    if (!e.target.matches('[data-mark]')) return;
    const [slot,day] = e.target.dataset.mark.split(':').map(Number);
    const r = row(slot), marks = getMarks(r), id = r.markId+':'+day;
    if (e.target.checked) marks.add(id); else marks.delete(id);
    const key = JSON.stringify(r.key);
    if (marks.size) state.marks[key] = [...marks]; else delete state.marks[key];
    save();
  });
  const finish = () => { document.body.classList.remove('print-habit-sheet'); printSheet.replaceChildren(); };
  window.addEventListener('afterprint', finish);
  print.addEventListener('click', () => {
    if (!month.reportValidity() || !monthPattern.test(month.value)) return;
    render(printSheet, true);
    document.body.classList.add('print-habit-sheet');
    try { window.print(); }
    catch (_) { finish(); status.textContent = 'No se pudo abrir la impresión del navegador.'; }
  });
})();
