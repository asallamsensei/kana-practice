/* Puente entre el archivo editorial y el lector. No contiene páginas del libro. */
(function (root) {
  'use strict';
  const PATH = 'data/proverbios/';
  const vacias = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
  const pad = n => String(n).padStart(2, '0');
  const validar = (ok, detalle) => { if (!ok) throw new Error(detalle); };
  const esc = value => String(value).replace(/[&<>]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;'}[c]));
  const atributo = value => esc(value).replace(/["']/g, c => c === '"' ? '&quot;' : '&#x27;');

  // El banco es un archivo editorial de confianza: atributos y fragmentos
  // legados pertenecen al propio libro, no a mensajes ni entradas del lector.
  function contenido(nodos, ficha, fichas, numeros, pagina) {
    validar(Array.isArray(nodos), 'Contenido de página no válido.');
    return nodos.map(n => {
      if (typeof n === 'string') return esc(n);
      validar(n && typeof n === 'object', 'Nodo no válido.');
      if ('entidad_original' in n) {
        validar(/^&(?:\w+|#\d+|#[xX][a-f0-9]+);?$/i.test(n.entidad_original), 'Entidad no válida.');
        return n.entidad_original;
      }
      if ('html_legado' in n) return n.html_legado;
      if ('numero_de_pagina' in n) {
        validar(numeros.has(n.numero_de_pagina), 'Referencia a página inexistente.');
        return numeros.get(n.numero_de_pagina);
      }
      if ('folio' in n) return String(pagina);
      if ('campo_de_unidad' in n) {
        const campo = n.campo_de_unidad;
        validar(ficha && /^(jp|kana|romaji|title|habits\.[01])$/.test(campo), 'Referencia a ficha no válida.');
        return esc(campo.startsWith('habits.') ? ficha.habits[Number(campo.slice(-1))] : ficha[campo]);
      }
      const tag = n.etiqueta;
      validar(typeof tag === 'string' && /^[a-z][a-z0-9:-]*$/i.test(tag), 'Etiqueta no válida.');
      const attrs = n.atributos_html || '';
      const abre = '<' + tag + attrs + '>';
      if (vacias.has(tag.toLowerCase()) || attrs.endsWith('/')) return abre;
      const contexto = 'unidad_de_contexto' in n ? fichas.get(n.unidad_de_contexto) : ficha;
      return abre + contenido(n.contenido || [], contexto, fichas, numeros, pagina) +
        (n.cierre_original ?? '</' + tag + '>');
    }).join('');
  }

  function componer(banco) {
    validar(banco?.version_esquema === 1, 'Versión de libro incompatible.');
    ampliar(banco);
    pulirEdicion(banco);
    actualizarReferencias(banco);
    actualizarPortada(banco);
    compactarReferencias(banco);
    simplificarEdicion(banco);
    const g = banco.grupos, fichas = new Map(), paginas = new Map(), registro = (grupo, ficha) => {
      for (const p of grupo) {
        validar(/^[A-Za-z][A-Za-z0-9_-]*$/.test(p.id) && !paginas.has(p.id), 'Página inválida o duplicada.');
        validar(!ficha || p.unidad === ficha.id, 'La página no coincide con su ficha.');
        paginas.set(p.id, {p, ficha});
      }
    };
    registro(g.inicio);
    g.unidades.forEach((u, i) => {
      const f = u.ficha;
      validar(f.id === i+1 && ['jp','kana','speech','romaji','title'].every(k => typeof f[k] === 'string' && f[k].trim()) &&
        /^data\/proverbios\/[A-Za-z0-9_-]+\.mp3$/.test(f.audio) &&
        Array.isArray(f.habits) && f.habits.length === 2 && f.habits.every(h => typeof h === 'string' && h.trim()),
        'Ficha inválida en la unidad ' + (i+1) + '.');
      validar(u.paginas.map(p => p.tipo).join(',') === 'life,vocabulary,practice', 'La unidad requiere las tres etapas.');
      fichas.set(f.id, f); registro(u.paginas, f);
    });
    registro(g.habitos); registro(g.referencias);
    const orden = banco.orden_paginas;
    const primeraNumerada = orden.indexOf(g.unidades[0].paginas[0].id);
    validar(primeraNumerada >= 0, 'No se encontró la primera página numerada.');
    const numeros = new Map(orden.map((id, i) => [id, i >= primeraNumerada ? i - primeraNumerada + 1 : '']));
    validar(numeros.size === paginas.size && banco.orden_paginas.length === paginas.size, 'Orden de páginas no válido.');
    const html = banco.orden_paginas.map(id => {
      validar(paginas.has(id), 'Página no encontrada: ' + id);
      const {p, ficha} = paginas.get(id), i = numeros.get(id);
      const fisica = orden.indexOf(id) + 1;
      const etiqueta = i ? p.etiqueta_accesible.replace('{pagina}', i) : (p.tipo === 'cover' ? 'Portada' : 'Índice');
      return (p.previo_html || '') + `<section
     class="sheet ${atributo(p.clase)}" id="${atributo(id)}" data-page="${fisica}" data-folio="${i}" data-unit="${atributo(p.unidad)}" data-units="${atributo(p.unidades)}" data-kind="${atributo(p.tipo)}" style="${atributo(p.estilo)}" aria-label="${atributo(etiqueta)}">` +
        contenido(p.contenido, ficha, fichas, numeros, i) + '</section>';
    }).join('') + (banco.despues_de_paginas_html || '');
    const menu = '<div class="menu-list" data-menu-group>' + g.unidades.map(({ficha:f, paginas:hojas}) => {
      const destino = hojas[0].id;
      return `<a class="menu-link" href="#${atributo(destino)}" data-nav="${atributo(destino)}" data-search="${atributo(`${f.id} ${f.title} ${f.jp} ${f.romaji}`)}"><span class="toc-text"><strong>${esc(f.title)}</strong><span class="jp" lang="ja">${esc(f.jp)}</span></span><span class="toc-page" aria-label="Página ${numeros.get(destino)}">${numeros.get(destino)}</span><span data-seen="${f.id}" hidden></span></a>`;
    }).join('') + '</div>';
    return {html, menu, fichas: [...fichas.values()], total: paginas.size};
  }

  // Las unidades 21–99 se añaden con el mismo esquema; su navegación y
  // sus tarjetas de hábitos se completan a partir de los modelos existentes.
  function* recorrer(nodos) {
    for (const n of nodos) if (n && typeof n === 'object') {
      yield n;
      yield* recorrer(n.contenido || []);
    }
  }
  function actualizarReferencias(banco) {
    // La biblioteca del CVC ofrece el refrán en una página estática;
    // para la unidad 07 se usa la entrada del diccionario de Shōgakukan.
    const cervantes = 'https://cvc.cervantes.es/lengua/refranero/Ficha.aspx?Lng=0&amp;Par=58082';
    const biblioteca = 'https://cvc.cervantes.es/lengua/biblioteca_fraseologica/m2_sevilla/minimo_01.htm#12';
    const kanjipedia = 'https://www.kanjipedia.jp/kotoba/0001390300';
    const kotobank = 'https://kotobank.jp/word/急がば回れ-432744';
    const g = banco.grupos;
    for (const p of [...g.unidades.flatMap(u => u.paginas), ...g.referencias]) {
      for (const n of recorrer(p.contenido)) {
        const attrs = n.atributos_html || '';
        if (n.etiqueta === 'a' && attrs.includes(cervantes)) {
          n.atributos_html = attrs.replace(cervantes,biblioteca);
          n.contenido = ['Refrán en el CVC ↗'];
        } else if (n.etiqueta === 'a' && attrs.includes(kanjipedia)) {
          n.atributos_html = attrs.replace(kanjipedia,kotobank);
          n.contenido = ['Kotobank · Shōgakukan ↗'];
        } else if (n.etiqueta === 'p' && n.contenido?.some(x => typeof x === 'string' && x.includes('Refranero multilingüe, «A la tercera va la vencida»'))) {
          n.contenido = n.contenido.map(x => typeof x === 'string'
            ? x.replace('Refranero multilingüe, «A la tercera va la vencida»','El mínimo paremiológico español, «A la tercera va la vencida»') : x);
        }
      }
    }
  }
  function pulirEdicion(banco) {
    const acciones = new Map([
      ['Antes de entregar algo importante, reviso un detalle que suelo pasar por alto.',
        'Antes de entregar una tarea, reviso un detalle que suelo pasar por alto.'],
      ['Antes de abandonar un intento, guardo el aprendizaje que pueda reutilizar.',
        'Antes de dejar una tarea, anoto un error que no quiero repetir.'],
      ['Si una conversación es privada, elijo un lugar adecuado para tenerla.',
        'Antes de hablar de algo privado, compruebo si hay alguien más cerca.'],
      ['Al ver una buena práctica en otra persona, pruebo una versión pequeña.',
        'Si veo que a alguien le funciona una forma de estudiar, la pruebo durante cinco minutos.'],
      ['Al agradecer una ayuda, pienso cómo puedo cuidar también a otra persona.',
        'Cuando alguien me ayuda con una tarea, ofrezco ayudar a otra persona con un paso que ya sé hacer.'],
      ['Después de mirar atrás, identifico una opción que sí puedo explorar ahora.',
        'Si sigo pensando en una oportunidad perdida, escribo una alternativa que pueda buscar hoy.']
    ]);
    const textos = new Map([
      ['Del proverbio al hábito · elige, adapta o crea','Prueba un cambio'],
      ['Al final del libro tienes un espacio para escribir tu hábito y un calendario para seguirlo.',
        'Si decides repetir una acción, anótala y marca los días en «Mis hábitos».'],
      ['Al final tienes un calendario por proverbio, repartidos en ocho hojas. Elige, adapta o crea un hábito, escríbelo en su espacio y marca los días en que lo practiques. Cada calendario tiene su propio mes.',
        'Prueba una de las acciones de cada proverbio. Si decides repetirla, anótala y marca los días en «Mis hábitos». Cada proverbio tiene un calendario y puedes elegir su mes.'],
      ...acciones
    ]);
    const texto01 = 'Hasta los expertos se equivocan. Un error no borra lo que sabes ni es una sentencia sobre tu capacidad. Corrige una cosa concreta y sigue.';
    for (const u of banco.grupos.unidades) {
      u.ficha.romaji = u.ficha.romaji.trim().toLowerCase().replace(/\.$/u, '');
      u.ficha.habits = u.ficha.habits.map(h => acciones.get(h) || h);
    }
    for (const page of [...banco.grupos.inicio,...banco.grupos.unidades.flatMap(u=>u.paginas)]) {
      for (const n of recorrer(page.contenido)) if (Array.isArray(n.contenido)) {
        n.contenido = n.contenido.map(t => typeof t !== 'string' ? t
          : page.id === 'p01-vida' && t.startsWith('Saber mucho no te vuelve infalible.') ? texto01
          : textos.get(t) || t);
      }
    }
    const ultima = banco.grupos.referencias.at(-1);
    const cuerpo = ultima && conClase(ultima.contenido,'page-content');
    if (cuerpo && !cuerpo.contenido.some(n => n?.atributos_html?.includes('font-credit'))) {
      cuerpo.contenido.push(el('p',['Trazos numerados: Kanji Stroke Order Font (versión ligera para este libro). ',
        el('a',['Licencia de la fuente ↗'],null,{
          atributos_html:' href="data/proverbios/fuentes/LICENCE-KanjiStrokeOrders.txt" target="_blank" rel="noopener noreferrer"'
        })],'reference-note font-credit'));
    }
  }
  function actualizarPortada(banco) {
    const g = banco.grupos, cover = g.inicio.find(p => p.tipo === 'cover');
    if (!cover) return;
    const cuerpo = conClase(cover.contenido, 'page-content');
    if (!cuerpo) return;
    const inicio = conClase(cuerpo.contenido, 'start');
    if (inicio) for (const n of recorrer(inicio.contenido)) {
      if (n.atributos_html) n.atributos_html = n.atributos_html.replace('href="#guia"', 'href="#indice-1"');
    }
    cuerpo.contenido = [
      el('h1', [el('img', [], null, {
        atributos_html: ' class="cover-poster-image" src="data/proverbios/portada-grulla.webp" width="1080" height="1440" fetchpriority="high" alt="Desapendéjate con la sabiduría de 31 proverbios japoneses. Asallam Sensei."'
      })], 'cover-poster-heading'),
      ...(inicio ? [inicio] : [])
    ];
  }
  function conClase(nodos, clase) {
    const patron = new RegExp('\\bclass="[^"]*(?<![a-z0-9-])' + clase + '(?![a-z0-9-])[^"]*"');
    return [...recorrer(nodos)].find(n => patron.test(n.atributos_html || ''));
  }
  function texto(nodos) {
    return nodos.map(n => typeof n === 'string' ? n : texto(n.contenido || [])).join('');
  }
  function traduccion(u) {
    if (typeof u.traduccion_habitos === 'string') return u.traduccion_habitos;
    const trad = conClase(u.paginas[0].contenido, 'translations');
    const nat = (trad?.contenido || []).find(n => n?.contenido && texto(n.contenido).trimStart().startsWith('NATURAL'));
    const p = nat && [...recorrer(nat.contenido)].find(n => n.etiqueta === 'p');
    return p ? texto(p.contenido).trim() : '';
  }
  const el = (etiqueta, contenido, clase, otros = {}) =>
    ({etiqueta, contenido, ...(clase ? {atributos_html: ` class="${clase}"`} : {}), ...otros});
  function indice(unidades) {
    const entradas = unidades.map(u => {
      const uid = u.ficha.id, destino = u.paginas[0].id;
      return el('a', [
        el('span', [
          el('strong', [{campo_de_unidad:'title'}]),
          el('span', [{campo_de_unidad:'jp'}], null, {atributos_html:' class="toc-jp" lang="ja"'})
        ], 'toc-text'),
        el('span', [{numero_de_pagina:destino}], 'toc-page')
      ], null, {unidad_de_contexto:uid, atributos_html:` class="toc-item" href="#${atributo(destino)}"`});
    });
    const dividir = Math.ceil(entradas.length / 2);
    return {id:'indice-1', tipo:'contents', clase:'contents', unidad:0, unidades:'0', estilo:'--accent:#a81421',
      etiqueta_accesible:'Página {pagina}: Índice', contenido:[
        el('div',[el('h2',['Índice']), el('div',[
          el('div',entradas.slice(0,dividir),'toc-list'),
          el('div',entradas.slice(dividir),'toc-list')
        ],'toc-columns'), el('p',['Segunda edición · ', el('time',['diciembre de 2026'],null,{atributos_html:' datetime="2026-12"'})],'edition-note')],'page-content')
      ]};
  }
  const escenas = ["Un mono pierde el equilibrio en una rama.", "Un daruma rojo vuelve a ponerse de pie.", "Una chica encesta tras dos intentos fallidos.", "Tras tropezar, una chica recoge una piedra brillante.", "Una persona espera con paciencia sobre una piedra.", "Una gota cae en el hueco que ha formado en una piedra.", "Un caminante cruza un puente en vez de pisar rocas resbalosas.", "Una estudiante abre la ventana al amanecer.", "Un halcón oculta sus garras entre las plumas.", "Una chica guarda silencio junto a una flor.", "Un ojo se asoma por un extremo de un panel de papel.", "Una estudiante pone cara de amargura al tomar su medicina.", "Dos amigos se saludan con una reverencia.", "Una persona corrige su postura al mirar a otra.", "Cuatro amigos muestran personalidades y colores distintos.", "Unas manos abrigan a una persona con una bufanda.", "Un anciano observa con calma a su caballo.", "Una persona exagera el tamaño del pez que se escapó.", "Una persona despide sin perseguir a quien se marcha.", "Dos personas comparten talentos distintos.", "Una brocheta de dango junto a una flor.", "Una rana mira desde el pozo hacia el mar.", "Un caballo gira la oreja mientras alguien le habla.", "Un gato ignora una moneda de oro.", "Dos conejos escapan en direcciones opuestas.", "Una lámpara ilumina alrededor pero deja su base a oscuras.", "Una visita se quita los zapatos al entrar.", "Un mazo golpea la estaca que sobresale.", "Una persona se siente en casa junto a una vivienda sencilla.", "Una persona observa un pájaro con binoculares.", "Dos personas se ríen en la puerta de casa."];
  function ilustrarVida(pagina) {
    const cuerpo = conClase(pagina.contenido, 'page-content');
    if (!cuerpo) return;
    const lema = conClase(cuerpo.contenido, 'proverb-block');
    const descripcion = escenas[pagina.unidad - 1];
    if (lema && descripcion) {
      const img = el('img', [], null, {atributos_html:
        ` src="${PATH}ilustraciones/${pad(pagina.unidad)}.webp" width="312" height="312" alt="${atributo(descripcion)}"`
      });
      cuerpo.contenido = cuerpo.contenido.map(n => n === lema
        ? el('div', [n, el('figure', [img], 'proverb-illustration')], 'proverb-illustrated') : n);
    }
    const consejos = conClase(cuerpo.contenido, 'life-columns');
    if (consejos) {
      const bloques = consejos.contenido.filter(n => n?.etiqueta === 'div');
      if (bloques.length === 2) {
        const tabla = el('table',[el('tbody',[el('tr',bloques.map(b => el('td',b.contenido)))])],
          'editorial-table life-guidance');
        cuerpo.contenido = cuerpo.contenido.map(n => n === consejos ? tabla : n);
      }
    }
    const bloque = conClase(cuerpo.contenido, 'habits-proposed');
    const lista = bloque && conClase(bloque.contenido, 'habit-examples');
    if (lista) {
      const filas = lista.contenido.filter(n => n?.etiqueta === 'li')
        .map(n => el('tr',[el('td',n.contenido)]));
      const tabla = el('table',[el('tbody',filas)],'editorial-table habit-examples-table');
      bloque.contenido = bloque.contenido.map(n => n === lista ? tabla : n);
    }
  }
  const especiales = new Map([
    [2, '八'], [6, '垂'], [11, '子'], [15, '十'], [21, '子'],
    [22, '蛙'], [24, '判'], [26, '下'], [27, '入'], [31, '門来']
  ]);
  const glosasClaras = new Map([
    ['Qué significa aquí','Significado'],
    ['caída; de 転ぶ','caída (viene de 転ぶ, «caer»)'],
    ['levantada; de 起きる','levantada (viene de 起きる, «levantarse»)'],
    ['verdad, cumplimiento; aquí','verdad, cumplimiento'],
    ['sin obtener nada; aquí','sin obtener nada'],
    ['si tienes prisa; forma antigua','si tienes prisa (forma antigua)'],
    ['da un rodeo; imperativo','da un rodeo (orden)'],
    ['tres mon; poco dinero','tres mon (poco dinero)'],
    ['beneficio; aquí','beneficio'],
    ['haber, tener; aquí','haber, tener'],
    ['halcón; ave de cetrería','halcón'],
    ['garra; también uña','garra (también «uña»)'],
    ['no decir; forma tradicional','no decir (forma tradicional)'],
    ['hay; forma tradicional','hay (forma tradicional)'],
    ['amargo; forma clásica','amargo (forma clásica)'],
    ['cercano, íntimo; forma clásica','cercano, íntimo (forma clásica)'],
    ['persona; otros, aquí','otras personas'],
    ['mira y…; de 見る','mira y… (viene de 見る, «ver»)'],
    ['corrige; imperativo','corrige (orden)'],
    ['diez colores; en esta expresión','diez colores'],
    ['otra persona; aquí','otra persona'],
    ['no es; expresión clásica','no es (forma clásica)'],
    ['vida o mundo humano; aquí','vida o mundo humano'],
    ['dejaste escapar; pasado','dejaste escapar'],
    ['no perseguir; forma clásica','no perseguir (forma clásica)'],
    ['cielo; figuradamente, destino','cielo (en sentido figurado, el destino)'],
    ['dos cosas; dones, aquí','dos cosas (dones)'],
    ['no dar; forma clásica','no dar (forma clásica)'],
    ['puerta, aquí la casa','puerta (representa a la casa o la familia)'],
    ['elemento de 障子','parte de 障子 (puerta corrediza)'],
    ['persona; contador de personas','persona (contador)']
  ]);
  const ajustesDeContexto = [
  [
    "En japonés no se marca aquí singular o plural.",
    "猿 puede referirse a uno o a varios monos."
  ],
  [
    "転び y 起き son formas que aquí nombran acciones.",
    "転び y 起き nombran las acciones de caer y levantarse."
  ],
  [
    "pero aquí apunta a lo verdadero o a lo que finalmente se cumple",
    "pero en el refrán alude a lo verdadero o a lo que finalmente se cumple"
  ],
  [
    "aquí usamos la grafía 徳.",
    "esta edición usa 徳."
  ],
  [
    "La flor representa aquí lo hermoso o preferible.",
    "La flor representa lo hermoso o preferible."
  ],
  [
    "言わぬ equivale aquí a 言わない",
    "言わぬ equivale a 言わない"
  ],
  [
    "苦し se lee aquí にがし",
    "En este proverbio, 苦し se lee にがし"
  ],
  [
    "親しき es la forma clásica que aquí corresponde a 親しい.",
    "親しき es la forma clásica de 親しい."
  ],
  [
    "が tiene aquí valor posesivo",
    "が expresa posesión"
  ],
  [
    "la otra persona aquí no tiene por qué ser un enemigo",
    "el proverbio japonés habla de una persona que se marcha, sea enemiga o no"
  ],
  [
    "追わず corresponde aquí a 追わない",
    "追わず corresponde a 追わない"
  ],
  [
    "与えず corresponde aquí a 与えない",
    "与えず corresponde a 与えない"
  ],
  [
    "門 es la puerta y aquí representa a la casa o la familia.",
    "門 significa «puerta» y representa a la casa o la familia."
  ],
  [
    "障子 se aprende como palabra completa: no significa «niño de barrera».",
    "障子 es un panel corredizo tradicional."
  ],
  [
    "En 小判, 判 se lee ばん. Aprende こばん como una sola palabra.",
    "En 小判, 判 se lee ばん."
  ]
];
  function aclararFrase(t) {
    if (glosasClaras.has(t)) return glosasClaras.get(t);
    for (const [original, claro] of ajustesDeContexto) t = t.replace(original,claro);
    return t
      .replace(/ *Aprende (?:los compuestos como palabras completas|la expresión completa como una unidad)\./gu, '')
      .replace(/ *El orden es siete caídas y ocho levantadas\./gu, '')
      .replace(/ *Memoriza la frase; no hace falta dominar estas formas todavía\./gu, '')
      .replace(/ *No necesitas deducirlo: aprende 十人十色 como conjunto\./gu, '')
      .replace(/ +Aquí explicamos la imagen[^.]*\./gu, '')
      .replace(/porque supones que «de aquí no sale»/gu, 'porque supones que nadie más se enterará')
      .replace(/; aquí (se relaciona)/gu, '. En el proverbio $1')
      .replace(/Aquí el foco específico es /gu, 'El proverbio japonés propone ')
      .replace(/\bAquí ([a-záéíóúñ])/gu, (_,c) => c.toUpperCase())
      .replace(/\bAquí +/gu, '')
      .replace(/ +aquí(?![\p{L}\p{M}])/gu, '');
  }
  function limpiarFicha(tarjeta, unidad) {
    const [grafia, detalle] = tarjeta.contenido;
    const kanji = texto(grafia.contenido);
    const lectura = conClase(detalle.contenido, 'reading');
    const especial = especiales.get(unidad)?.includes(kanji);
    // La segunda lectura de 十 en 十色 es la inusual; じゅう se conserva sin aviso.
    if (especial && lectura) {
      if (unidad === 15) lectura.contenido = ['じゅう · と'];
      lectura.contenido.push(el('span', [' (lectura especial)'], 'lectura-especial', {
        atributos_html:' class="lectura-especial" lang="es"'
      }));
    }
    // Quitar aclaraciones repetidas del tipo «Aquí, en…» y glosas de otros contextos.
    detalle.contenido = detalle.contenido.filter(n => n?.etiqueta !== 'small');
    return [grafia, detalle];
  }
  function tabularKanji(pagina) {
    const seccion = conClase(pagina.contenido, 'vocab-kanji');
    const cuadricula = seccion && conClase(seccion.contenido, 'kanji-grid');
    const tarjetas = (cuadricula?.contenido || []).filter(n => n?.etiqueta === 'div');
    if (!tarjetas.length) return;
    const bloques = tarjetas.map(tarjeta => el('div', [
      el('div', limpiarFicha(tarjeta, pagina.unidad), 'kanji-entry')
    ], 'kanji-block'));
    const contenedor = el('div', bloques, 'kanji-blocks', {
      atributos_html:' class="kanji-blocks" role="list" aria-label="Kanji: lecturas y significados"'
    });
    bloques.forEach(b => b.atributos_html = ' class="kanji-block" role="listitem"');
    seccion.contenido = seccion.contenido.map(n => n === cuadricula ? contenedor : n);
  }
  function ampliarRespuesta(pagina) {
    const bloque = conClase(pagina.contenido, 'your-turn');
    const campo = bloque && conClase(bloque.contenido, 'answer');
    if (!campo) return;
    const id = 'pensamientos-' + pagina.unidad;
    campo.atributos_html = campo.atributos_html.replace(/rows="\d+"/, 'rows="3"') +
      ' aria-describedby="' + id + '"';
    const guia = el('p', ['Espacio para tus pensamientos:'], 'thoughts-label', {
      atributos_html:' class="thoughts-label" id="' + id + '"'
    });
    bloque.contenido.splice(bloque.contenido.indexOf(campo), 0, guia);
  }

  function compactarReferencias(banco) {
    const g = banco.grupos;
    if (g.referencias.length < 2) return;
    const cuerpos = g.referencias.map(p => conClase(p.contenido, 'page-content'));
    const notas = cuerpos.flatMap(c => c.contenido).filter(n =>
      /class="reference-note(?:[\s"])/.test(n?.atributos_html || ''));
    const colofon = cuerpos.map(c => conClase(c.contenido, 'colophon')).find(Boolean);
    const grupos = new Map();
    for (const cuerpo of cuerpos) {
      const lista = conClase(cuerpo.contenido, 'reference-list');
      for (const fila of lista.contenido) {
        const enlace = conClase([fila], 'ref-link');
        const nombre = conClase([fila], 'ref-jp');
        if (!enlace || !nombre) continue;
        const titulo = texto(nombre.contenido);
        const m = titulo.match(/^(\d+)\s*·\s*(.+)$/u);
        validar(m, 'No se pudo identificar el proverbio de una referencia.');
        const [numero, jp] = [Number(m[1]), m[2]];
        const rotulo = texto(enlace.contenido).replace(/\s*↗\s*$/, '');
        const fuente = rotulo.startsWith('Kanjipedia') ? 'Kanjipedia'
          : rotulo.includes('Shōgakukan') ? 'Kotobank · Shōgakukan'
          : rotulo;
        if (!grupos.has(fuente)) grupos.set(fuente, {fuente, entradas:[], caracteres:new Set()});
        const grupo = grupos.get(fuente);
        const unidad = g.unidades.find(u => u.ficha.id === numero);
        const vocabulario = unidad?.paginas.find(p => p.tipo === 'vocabulary');
        for (const nodo of recorrer(vocabulario?.contenido || [])) {
          if (!/class="kanji-big(?:[\s"])/.test(nodo.atributos_html || '')) continue;
          for (const caracter of texto(nodo.contenido).match(/\p{Script=Han}/gu) || []) grupo.caracteres.add(caracter);
        }
        const variante = rotulo.startsWith('Kanjipedia · ') ? rotulo.slice('Kanjipedia · '.length) : '';
        grupo.entradas.push(el('li', [{...enlace,
          atributos_html:enlace.atributos_html.replace('class="ref-link"', 'class="fuente-entrada"'),
          contenido:[
            el('span', [String(numero)], 'fuente-numero'),
            el('span', [jp], null, {atributos_html:' lang="ja"'}),
            ...(variante ? [el('small', [variante], 'fuente-variante')] : [])
          ]
        }]));
      }
    }
    const bloques = [...grupos.values()].map(({fuente, entradas, caracteres}) => ({
      fuente, bloque:el('section', [
        el('h3', [fuente]),
        el('ul', entradas, 'fuentes-entradas'),
        ...(caracteres.size ? [el('p', ['Kanji: ', el('span',
          [[...caracteres].join('、')], null, {atributos_html:' lang="ja"'})], 'fuentes-kanji')] : [])
      ], 'fuentes-grupo')
    }));
    const [principal] = g.referencias;
    principal.etiqueta_accesible = 'Página {pagina}: Fuentes y créditos';
    cuerpos[0].contenido = [
      el('h2', ['Fuentes y créditos']),
      el('p', ['Lecturas y significados por diccionario. Cada proverbio enlaza a su entrada.'], 'references-intro'),
      el('div', [
        el('div', bloques.filter(b => b.fuente.startsWith('Kotobank')).map(b => b.bloque), 'fuentes-columna'),
        el('div', [
          ...bloques.filter(b => !b.fuente.startsWith('Kotobank')).map(b => b.bloque),
          el('section', [el('h3', ['Notas y créditos']), ...notas, ...(colofon ? [colofon] : [])], 'fuentes-grupo fuentes-notas')
        ], 'fuentes-columna')
      ], 'fuentes-columnas')
    ];
    const retiradas = new Set(g.referencias.slice(1).map(p => p.id));
    g.referencias = [principal];
    banco.orden_paginas = banco.orden_paginas.filter(id => !retiradas.has(id));
  }

  function simplificarEdicion(banco) {
    const g = banco.grupos;
    const retiradas = new Set(g.inicio.filter(p => ['guide','contents'].includes(p.tipo)).map(p => p.id));
    g.inicio = [...g.inicio.filter(p => !retiradas.has(p.id)), indice(g.unidades)];
    banco.orden_paginas = banco.orden_paginas.filter(id => !retiradas.has(id));
    banco.orden_paginas.splice(banco.orden_paginas.indexOf('portada') + 1, 0, 'indice-1');
    const omitir = new Set(['habit-destination','examples-label','table-caption','practice-intro']);
    const ajustar = nodos => nodos.filter(n => {
      if (!n || typeof n !== 'object') return true;
      const clases = (n.atributos_html || '').match(/class="([^"]*)"/)?.[1].split(/\s+/) || [];
      return clases.every(c => !omitir.has(c));
    }).map(n => {
      if (typeof n === 'string') return aclararFrase(n);
      if (!n || typeof n !== 'object') return n;
      if (n.contenido) n.contenido = ajustar(n.contenido);
      if ((n.atributos_html || '').includes('class="audio-note"')) n.contenido = [];
      return n;
    });
    for (const p of [...g.inicio, ...g.unidades.flatMap(u => u.paginas), ...g.habitos, ...g.referencias]) {
      p.contenido = p.contenido.filter(n => n?.etiqueta !== 'footer' &&
        !(['life','vocabulary','practice'].includes(p.tipo) && n?.etiqueta === 'header'));
      p.contenido = ajustar(p.contenido);
      if (p.tipo === 'life') {
        ilustrarVida(p);
        ampliarRespuesta(p);
        const numero = conClase(p.contenido, 'unit-number');
        if (numero) numero.contenido = [String(p.unidad)];
      }
      if (p.tipo === 'vocabulary') tabularKanji(p);
      if (p.tipo === 'practice') {
        for (const [clase, titulo] of [
          ['practice-words-section','Palabras'],
          ['practice-kanji-section','Kanji'],
          ['practice-extra','Repaso extra']
        ]) {
          const seccion = conClase(p.contenido, clase);
          if (!seccion) continue;
          const encabezado = conClase([seccion], 'practice-heading');
          encabezado.contenido = [el('span', [titulo])];
        }
        const filas = nodos => [...recorrer(nodos)].filter(n => /class="squares(?:[\s"])/.test(n.atributos_html || ''));
        const ancho = (fila, n) => {
          const modelos = fila.contenido.filter(c => c?.contenido?.length);
          validar(modelos.length <= n, 'No caben los modelos de escritura en su fila.');
          fila.contenido = [...modelos, ...Array.from({length:n-modelos.length}, () =>
            el('span', [], 'square', {atributos_html:' class="square" aria-hidden="true"'}))];
        };
        const palabras = conClase(p.contenido, 'practice-words-section');
        const palabrasConFila = [...recorrer(palabras.contenido)]
          .filter(n => /class="practice-word"/.test(n.atributos_html || ''))
          .map(n => {
            const fila = filas(n.contenido)[0];
            const letras = fila.contenido.filter(c => /class="square model"/.test(c.atributos_html || '')).length;
            validar(letras > 0 && letras <= 4, 'Longitud de la palabra de escritura inválida.');
            const total = 8 - 8 % letras;
            ancho(fila, total);
            const cols = n => n - n % letras;
            n.atributos_html += ' style="--fila-casillas:' + total + ';--palabra-cols-4:' + cols(4) +
              ';--palabra-cols-5:' + cols(5) + ';--palabra-cols-6:' + cols(6) + '"';
            return {n, fila, letras, total};
          });
        const kanji = conClase(p.contenido, 'practice-kanji');
        const grupos = kanji.contenido.filter(n => n?.etiqueta);
        // Primero se dedica una línea completa a cada kanji. Solo se empareja
        // lo necesario en las páginas densas. Papel carta y casilla fija.
        const disponible = 975 - 115 - palabrasConFila.length * 94;
        const maxRenglones = Math.floor(disponible / 119);
        const parejas = Math.max(0, Math.min(Math.floor(grupos.length / 2), grupos.length - maxRenglones));
        const completas = grupos.length - parejas * 2;
        grupos.forEach((grupo, i) => {
          if (i < completas) {
            const attrs = grupo.atributos_html || '';
            grupo.atributos_html = /class="/.test(attrs)
              ? attrs.replace('class="','class="practice-kanji-wide ') : attrs + ' class="practice-kanji-wide"';
          }
          filas(grupo.contenido).forEach(fila => ancho(fila, 8));
        });
        const repaso = conClase(p.contenido, 'extra-squares');
        let libre = disponible - (grupos.length - parejas) * 119;
        const original = repaso ? filas(repaso.contenido).length : 0;
        const minimoRepaso = original ? 31 + Math.min(2, original) * 89 : 0;
        for (const {n, fila, letras, total} of [...palabrasConFila].sort((a,b) => b.letras - a.letras)) {
          if (letras < 2 || libre < minimoRepaso + 92) continue;
          const segunda = {...fila, contenido:[]};
          ancho(segunda, total);
          n.contenido.splice(n.contenido.indexOf(fila) + 1, 0, segunda);
          libre -= 92;
        }
        const caben = Math.max(0, Math.min(2, Math.floor((libre - 31) / 89)));
        if (repaso && caben === 0) {
          const cuerpo = conClase(p.contenido, 'page-content');
          const extra = conClase(cuerpo.contenido, 'practice-extra');
          cuerpo.contenido = cuerpo.contenido.filter(n => n !== extra);
        } else if (repaso) {
          repaso.contenido = filas(repaso.contenido).slice(0, caben);
          repaso.contenido.forEach(fila => ancho(fila, 8));
        }
        p.estilo = p.estilo.replace(/;--(?:practice|kanji)-cols:\d+/g, '');
      }

      if (p.tipo === 'cover' || p.tipo === 'contents') continue;
      p.contenido.push(el('footer',[el('span',[{folio:true}],'page-num')],'folio'));
    }
  }
  const clone = obj => JSON.parse(JSON.stringify(obj));
  function ampliar(b) {
    const g = b.grupos, unidades = g.unidades, orden = b.orden_paginas;
    validar(unidades.length > 0 && unidades.length <= 99, 'Cantidad de unidades inválida.');
    if (unidades.length <= 20) return;
    const nuevas = unidades.slice(20), insertar = (ref, ...ids) => {
      const i = orden.indexOf(ref);
      validar(i !== -1, 'No se encontró la página de anclaje.');
      orden.splice(i, 0, ...ids);
    };
    for (const u of nuevas) for (const p of u.paginas) if (!orden.includes(p.id)) insertar(g.habitos[0].id, p.id);
    const modelo = g.habitos.at(-1), modeloTarjeta = conClase(modelo.contenido,'habit-card');
    const cubiertas = new Set(g.habitos.flatMap(h => h.unidades.split(',').map(Number)));
    for (let i = 0; i < nuevas.length; i+=4) {
      const bloque = nuevas.slice(i,i+4), lista = bloque.map(u => u.ficha.id), primero = lista[0], ultimo = lista.at(-1);
      if (lista.every(n => cubiertas.has(n))) continue;
      validar(!lista.some(n => cubiertas.has(n)), 'El grupo de hábitos debe estar cubierto entero.');
      const titulo = primero === ultimo ? 'Hábitos · Proverbio '+pad(primero) : 'Hábitos · Proverbios '+pad(primero)+'–'+pad(ultimo);
      const pagina = Object.assign(clone(modelo), {id:'habitos'+pad(primero),unidad:primero,unidades:lista.join(','),
        etiqueta_accesible:'Página {pagina}: '+titulo, previo_html:'\n'});
      conClase(pagina.contenido,'eyebrow').contenido = [titulo];
      conClase(pagina.contenido,'habit-trackers').contenido = bloque.map(u => {
        const t = clone(modeloTarjeta), anterior=t.unidad_de_contexto, n=u.ficha.id;
        for (const parte of recorrer([t])) {
          if (parte.unidad_de_contexto === anterior) parte.unidad_de_contexto=n;
          if (!parte.atributos_html) continue;
          const a = parte.atributos_html;
          parte.atributos_html=a
            .replace(new RegExp('((?:respuesta|repaso)-)'+pad(anterior)+'(?=")','g'),(_,x)=>x+pad(n))
            .replace(new RegExp('((?:audio-note-|data-audio="))'+anterior+'(?=")','g'),(_,x)=>x+n)
            .replace(new RegExp('([-"])'+anterior+'(?=-[AB]")','g'),(_,x)=>x+n)
            .replace(new RegExp('(proverbio )'+anterior+'(?=")','gi'),(_,x)=>x+n);
          if (/class="(?:unit-number|proverb-no)"/.test(a) && JSON.stringify(parte.contenido) === JSON.stringify([pad(anterior)])) parte.contenido=[pad(n)];
        }
        conClase([t],'habit-spanish').contenido=[traduccion(u)];
        return t;
      });
      g.habitos.push(pagina); insertar(g.referencias[0].id,pagina.id);
    }
  }

  function ejecutar(nombre) {
    return new Promise((resolve,reject)=>{
      const s = document.createElement('script');
      s.src = PATH + nombre;
      s.onload = resolve;
      s.onerror = () => reject(new Error('No se pudo cargar ' + nombre + '.'));
      document.head.append(s);
    });
  }
  async function iniciar() {
    const status=document.getElementById('book-status');
    const clave=document.getElementById('student-password');
    const formulario=document.getElementById('student-access-form');
    try {
      validar(root.location.protocol !== 'file:', 'Abre el libro desde el sitio web o un servidor local, no como archivo.');
      const controlador = new AbortController();
      const temporizador = setTimeout(()=>controlador.abort(),12000);
      let ficha;
      try {
        const r=await fetch(PATH+'libro.json',{cache:'no-cache',signal:controlador.signal});
        validar(r.ok,'No se encontró el contenido del libro.');
        const bank=await r.json();
        const [extra]=await Promise.all([
          fetch(PATH+'unidades-21-31.json?v=1',{signal:controlador.signal}),
          ejecutar('ampliacion.js?v=yuki-4')
        ]);
        validar(extra.ok,'No se encontró la ampliación del libro.');
        ficha=componer(root.ProverbiosAmpliacion.extend(bank,await extra.json()));
      } finally { clearTimeout(temporizador); }
      document.getElementById('book').innerHTML=ficha.html;
      document.querySelector('#menu-dialog .no-results').insertAdjacentHTML('beforebegin',ficha.menu);
      document.getElementById('page-label').textContent='';
      root.ProverbiosFichas=ficha.fichas;
      validar(root.BookPdf, 'No se pudo iniciar el módulo PDF.');
      await ejecutar('respaldo.js?v=1');
      await ejecutar('lector.js?v=audio-limpio-1');
      validar(document.body.classList.contains('enhanced'), 'No se pudo iniciar el lector.');
      await ejecutar('hoja-habitos.js?v=cabecera-habitos-3');
      await ejecutar('acceso.js?v=lista-dic-3');
      ejecutar('escucha.js?v=31').catch(error => console.error('[Escucha y adivina]',error));
      clave.disabled=false;
      formulario.querySelector('button[type="submit"]').disabled=false;
      status.hidden=true;
      if (document.body.classList.contains('access-locked')) clave.focus();
    } catch (e) {
      status.textContent=e?.message?.startsWith('Abre el libro') ? e.message :
        'No se pudo cargar el libro. Recarga la página o verifica que data/proverbios/libro.json esté disponible.';
      clave.disabled=true;
      formulario.querySelector('button[type="submit"]').disabled=true;
      console.error('[Proverbios]', e);
    }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports={componer};
  else iniciar();
})(typeof window === 'undefined' ? globalThis : window);
