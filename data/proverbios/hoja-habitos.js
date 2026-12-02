/* Hoja independiente. No altera las anotaciones del libro. */
(() => {
  'use strict';
  const HABITOS = [
    ['Agua', 'Beber un vaso de agua.', 0],
    ['Movimiento', 'Caminar 5 minutos.', 1],
    ['Fruta', 'Comer una fruta entera.', 0],
    ['Dientes', 'Cepillarme los dientes 2 minutos con crema dental con flúor, antes de acostarme.', 2],
    ['Descanso', 'Dejar el celular 30 minutos antes de dormir.', 3],
    ['Señal', 'Usar una rutina que ya hago como señal para empezar al menos uno de los hábitos.', 4]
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
      <label>Tipo de hoja <select id="free-habit-mode"><option value="personal">Un hábito personal</option><option value="suggested">Hábitos sugeridos</option></select></label>
      <label>Mes <input id="free-habit-month" type="month" min="2000-01" max="2100-12" required></label>
      <label id="free-habit-label">Escribe tu hábito <input type="text" id="free-habit-name" maxlength="240" placeholder="Déjalo en blanco para escribirlo a mano"></label>
    </div>
    <div id="free-habit-preview"></div>
    <details id="free-habit-sources" hidden><summary>Cinco fuentes y cómo elegimos los hábitos</summary>
      <p>Son puntos de partida, no metas completas de salud. Las duraciones breves y los ejemplos son propuestas para empezar.</p>
      <ol>${FUENTES.map(([titulo,url]) => `<li><a href="${url}" target="_blank" rel="noopener noreferrer">${titulo}</a></li>`).join('')}</ol>
    </details>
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
  const mode = $('#free-habit-mode'), month = $('#free-habit-month'), name = $('#free-habit-name');
  const preview = $('#free-habit-preview'), status = $('#free-habit-status'), print = $('#free-habit-print');
  const now = new Date();
  const current = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
  let state = {};
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) state = saved;
  } catch (_) { /* La hoja funciona aunque no se pueda recuperar el estado. */ }
  month.value = monthPattern.test(state.month || '') ? state.month : current;
  mode.value = state.mode === 'suggested' ? 'suggested' : 'personal';
  name.value = typeof state.name === 'string' ? state.name.slice(0,240) : '';
  if (!state.marks || typeof state.marks !== 'object' || Array.isArray(state.marks)) state.marks = {};
  const suggested = () => mode.value === 'suggested';
  const personalName = () => name.value.trim();
  const key = () => JSON.stringify(suggested() ? ['suggested', month.value] : ['personal', month.value, personalName()]);
  const getMarks = () => new Set(Array.isArray(state.marks[key()]) ? state.marks[key()] : []);
  function save() {
    state.month = month.value; state.mode = mode.value; state.name = name.value;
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
  function mark(marks, habit, day, forPrint, caption) {
    const id = `${habit}:${day}`, checked = marks.has(id);
    if (forPrint) return `<span class="habit-tick">${checked ? '✓' : ''}</span>`;
    return `<input type="checkbox" aria-label="${caption}, día ${day}" data-mark="${id}" ${checked ? 'checked' : ''}>`;
  }
  function render(target, forPrint = false) {
    if (!monthPattern.test(month.value)) { target.replaceChildren(); return; }
    const {date,weeks} = layout();
    const marks = !forPrint || $('#free-habit-include').checked ? getMarks() : new Set();
    const dates = dateFormat.format(date);
    const heading = forPrint ? '<p class="habit-sheet-brand">Asallam Sensei</p>' : '';
    if (suggested()) {
      const legend = HABITOS.map(([short,action,ref],i) => `<li><strong>${short}${i===5?' · hábito transversal':''}:</strong> ${action}${forPrint ? '' : ` <sup>[${ref+1}]</sup>`}</li>`).join('');
      target.innerHTML = `${heading}<h3>Hábitos sugeridos · ${dates}</h3><ul class="habit-legend">${legend}</ul>
        <p class="habit-cue">Ejemplo de señal: «Después de desayunar, tomo un vaso de agua». Empieza con uno o dos hábitos y marca solo los que hiciste.</p>
        <div class="habit-weeks">${weeks.map((days, index) => `<table>
          <caption>Semana ${index+1}</caption><thead><tr><th scope="col">Hábito</th>${days.map((day,i)=>`<th scope="col">${dias[i]}${day ? `<br>${day}` : ''}</th>`).join('')}</tr></thead>
          <tbody>${HABITOS.map(([short], row) => `<tr><th scope="row">${short}</th>${days.map(day=>`<td>${day ? mark(marks,row,day,forPrint,short) : ''}</td>`).join('')}</tr>`).join('')}</tbody>
        </table>`).join('')}</div>`;
    } else {
      target.innerHTML = `${heading}<h3>Mi hoja de hábitos · ${dates}</h3>
        ${forPrint ? '<p class="habit-personal-name"><strong>Hábito:</strong> <bdi></bdi></p>' : ''}
        <p>Marca cada día que practiques tu hábito.</p>
        <table class="habit-personal-calendar" aria-label="Calendario del hábito personal">
          <thead><tr>${dias.map(d=>`<th scope="col">${d}</th>`).join('')}</tr></thead>
          <tbody>${weeks.map(days=>`<tr>${days.map(day=>`<td>${day ? `<span>${day}</span>${mark(marks,0,day,forPrint,'Hábito personal')}` : ''}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
      if (forPrint) {
        const label = target.querySelector('bdi');
        label.textContent = personalName();
        label.classList.toggle('habit-blank-line', !personalName());
      }
    }
  }
  function refresh() {
    $('#free-habit-label').hidden = suggested();
    $('#free-habit-sources').hidden = !suggested();
    print.disabled = !monthPattern.test(month.value);
    render(preview);
  }
  open.addEventListener('click', () => { refresh(); dialog.showModal(); mode.focus(); });
  mode.addEventListener('change', () => { refresh(); save(); });
  month.addEventListener('input', () => { refresh(); if (!print.disabled) save(); });
  name.addEventListener('input', () => { render(preview); save(); });
  preview.addEventListener('change', e => {
    if (!e.target.matches('[data-mark]')) return;
    const marks = getMarks(), id = e.target.dataset.mark;
    if (e.target.checked) marks.add(id); else marks.delete(id);
    if (marks.size) state.marks[key()] = [...marks]; else delete state.marks[key()];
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
