'use strict';
// =================== Cuentas de Cubricol ===================
// 6-dic-2026.
//
// Cómo se calcula el precio de un trabajo:
//   costo = material + gastos del trabajo (ayudantes, comida, instalación, tornillería…)
//         + su parte de los gastos fijos del mes + su parte del sueldo de los dueños
//   La "parte" se reparte por días: (gastos fijos + deudas + sueldos del mes) ÷ días-trabajo que caben en el mes × días del trabajo.
//   precio = costo ÷ (1 − impuestos − ganancia)
//
// Cuando llega un pago: primero se cubre el material y los gastos del trabajo (para poder comprar),
// lo demás se reparte en proporción entre gastos fijos, sueldos, impuestos y ganancia;
// la ganancia se parte en colchón, carpas nuevas y ganancia libre.

// La app NO trae ningún número del negocio: el repositorio es público.
// La primera vez, un formulario paso a paso les pide sus datos; quedan guardados solo en ese celular
// (y en la copia de seguridad que ellos mismos guarden). Todo se puede cambiar después en Ajustes.
const CU_FIJOS = [['Arriendo', 'mes'], ['Luz', 'mes'], ['Agua', 'mes'], ['Gas', 'mes'], ['Internet', 'mes'], ['Celulares', 'mes'],
  ['Programa de facturas', 'mes'], ['Página de internet', 'mes'], ['Publicidad', 'mes'], ['Salud y pensión de ustedes', 'mes'],
  ['Seguro del carro', 'año'], ['Tecnomecánica del carro', 'año'], ['Seguro de la moto', 'año'], ['Tecnomecánica de la moto', 'año'],
  ['Gasolina', 'mes'], ['Cámara de comercio', 'año'], ['Contador', 'año'], ['Hilo, ojaletes, cuerdas, reatas, velcro', 'mes'],
  ['Soldadura, gas y discos', 'mes'], ['Pintura', 'mes'], ['Arreglos de máquinas', 'año'], ['Compras que salen de improviso', 'año']];
const CU_TPL = {   // fila vacía de cada lista (para «+ Agregar»)
  fijos: { n: '', v: 0, p: 'mes', neg: 100 }, deudas: { n: '', v: 0, neg: 100 }, maquinas: { n: '', v: 0, anos: 10 },
  lonas: { n: '', ancho: 0, v: 0 }, tubos: { n: '', v: 0 }, tipos: { n: '', lm: 0, w: 0, ayu: 0, inst: 0 },
  alquiler: { n: '', cant: 0, costo: 0, dias: 0, precio: 0, extra: 0, lavado: 0, pers: 1, horas: 0 },
};
const CU_DEF = {
  version: 2, listo: false, paso: 0,
  nomL: '', nomE: '',                   // nombres de quien hace las lonas y quien hace la estructura
  diaLM: 0, diaW: 0, diaAyu: 0, almuerzo: 0, refrigerio: 0, diasMes: 26,
  proyMes: 0, diasProy: 0, retazo: 0, recorte: 0,
  impuestos: 4, margen: 15, repCol: 40, repCre: 30, colchonMeses: 3, metaCarpas: 0,
  fijos: CU_FIJOS.map(([n, p]) => ({ n, v: 0, p, neg: 100 })),
  deudas: [], maquinas: [], lonas: [], tubos: [],
  cremallera: 0, tornilleria: 0,
  tipos: ['Plegable', 'Fija', 'Cochera', 'Glamping', 'Hangar'].map(n => ({ n, lm: 0, w: 0, ayu: 0, inst: 0 })),
  alquiler: [],
  vida: 25, transpCiudad: 0, transpFuera: 0,
};
const cuNL = () => CU.c.nomL || 'Lonas', cuNE = () => CU.c.nomE || 'Estructura';
const cuNs = () => CU.c.nomL && CU.c.nomE ? `${CU.c.nomL} y ${CU.c.nomE}` : 'ustedes';
const pct = (a, b) => b > 0 ? Math.min(100, a / b * 100) : 0;
const div0 = (a, b) => b > 0 ? a / b : 0;

const BOLS = {
  mat: { t: 'Material y gastos del trabajo', c: '#5462b4' },
  fij: { t: 'Gastos fijos y deudas', c: '#39444b' },
  sue: { t: 'Sueldo de ustedes', c: '#1f8f4e' },
  imp: { t: 'Impuestos', c: '#b8860b' },
  col: { t: 'Colchón', c: '#7a4fb5' },
  cre: { t: 'Carpas nuevas y máquinas', c: '#d9232a' },
  lib: { t: 'Ganancia libre', c: '#0f9fa8' },
};

const CU = {
  c: { ...structuredClone(CU_DEF), ...leerLS('cuentasCfg', {}) },
  cots: leerLS('cuentasCots', []),
  movs: leerLS('cuentasMovs', []),
  tab: leerLS('cuentasTab', 'cotizar'),
  q: null,        // cotización en curso
};
const cuGuardar = () => { guardarLS('cuentasCfg', CU.c); guardarLS('cuentasCots', CU.cots); guardarLS('cuentasMovs', CU.movs); };

const $$p = v => '$' + Math.round(v).toLocaleString('es-CO');
const numDe = s => { const t = String(s).replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.'); const v = parseFloat(t); return isFinite(v) ? v : 0; };
const arriba = (v, a = 10000) => Math.ceil(v / a) * a;
const esc = s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const hoyISO = () => new Date().toISOString().slice(0, 10);
const mesDe = f => f.slice(0, 7);

// ---------- números del mes ----------
function cuMes() {
  const c = CU.c;
  const fijos = c.fijos.reduce((s, f) => s + (f.p === 'año' ? f.v / 12 : f.v) * f.neg / 100, 0);
  const deudas = c.deudas.reduce((s, d) => s + d.v * d.neg / 100, 0);
  const desgaste = c.maquinas.reduce((s, m) => s + m.v / Math.max(1, m.anos) / 12, 0);
  const sueldos = (c.diaLM + c.diaW) * c.diasMes;
  const capacidad = Math.max(1, c.proyMes * c.diasProy);     // días-trabajo que caben en el mes
  const fijTot = fijos + deudas + desgaste;
  return { fijos, deudas, desgaste, sueldos, fijTot, capacidad, total: fijTot + sueldos,
    porDiaFij: fijTot / capacidad, porDiaSue: sueldos / capacidad };
}

// ---------- cotizar ----------
function cuNuevaCot(tipo = 0) {
  const t = CU.c.tipos[tipo] || CU_TPL.tipos;
  return { id: Date.now(), nombre: '', cliente: '', fecha: hoyISO(), tipo, lm: t.lm, w: t.w, ayu: t.ayu, inst: t.inst,
    fuera: false, persFuera: 2, lonas: [{ i: 0, m: 0 }], tubos: [{ i: 0, t: 0 }], crem: 0, torn: CU.c.tornilleria, otros: 0, cobro: 0 };
}

function cuCalc(q) {
  const c = CU.c, M = cuMes();
  const lona = q.lonas.reduce((s, l) => s + (c.lonas[l.i]?.v || 0) * l.m * (1 + c.retazo / 100), 0);
  const tubo = q.tubos.reduce((s, t) => s + (c.tubos[t.i]?.v || 0) * t.t, 0);
  const material = lona + tubo + q.crem * c.cremallera + q.torn + q.otros;
  const comida = c.almuerzo + c.refrigerio;
  const ayudantes = q.ayu * (c.diaAyu + comida);
  const instalacion = q.inst * (c.diaAyu + comida) + (q.fuera ? c.transpFuera + q.inst * q.persFuera * 150000 : 0);
  const variables = ayudantes + instalacion;
  const dias = Math.max(q.lm, q.w) + q.inst;
  const fij = M.porDiaFij * dias, sue = M.porDiaSue * dias;
  const costo = material + variables + fij + sue;
  const div = 1 - (c.impuestos + c.margen) / 100;
  const precio = arriba(costo / Math.max(.3, div));
  const imp = precio * c.impuestos / 100;
  const gan = precio - costo - imp;
  // si cobran otro precio, cuánto ganan de verdad
  const cobro = q.cobro || 0;
  const ganCobro = cobro ? cobro - costo - cobro * c.impuestos / 100 : null;
  return { lona, tubo, material, ayudantes, instalacion, variables, dias, fij, sue, costo, imp, gan, precio, cobro, ganCobro };
}

function cuOpts(lista, sel) { return lista.map((x, i) => `<option value="${i}" ${i === +sel ? 'selected' : ''}>${esc(x.n)}</option>`).join(''); }
function cuDinero(k, v, extra = '') { return `<input class="cu-in" inputmode="numeric" data-k="${k}" value="${v ? Math.round(v).toLocaleString('es-CO') : ''}" placeholder="0" ${extra}>`; }
function cuNum(k, v, paso = 1) { return `<input class="cu-in cu-corto" inputmode="decimal" data-k="${k}" data-paso="${paso}" value="${v || ''}" placeholder="0">`; }

function cuVistaCotizar() {
  const q = CU.q || (CU.q = cuNuevaCot());
  const c = CU.c, r = cuCalc(q);
  const barra = [['Material', r.material, BOLS.mat.c], ['Ayudantes e instalación', r.variables, '#8f99d6'], ['Gastos fijos y deudas', r.fij, BOLS.fij.c],
    [`Sueldo de ${cuNs()}`, r.sue, BOLS.sue.c], ['Impuestos', r.imp, BOLS.imp.c], ['Ganancia', r.gan, BOLS.cre.c]];
  const sobreMat = r.material ? (r.precio / r.material - 1) * 100 : 0;
  return `
  <div class="cu-caja">
    <label class="cu-et">Tipo de carpa</label>
    <div class="cu-chips">${c.tipos.map((t, i) => `<button class="cu-chip ${i === q.tipo ? 'on' : ''}" data-tipo="${i}">${esc(t.n)}</button>`).join('')}</div>
    <div class="cu-dos">
      <div><label class="cu-et">Nombre del trabajo</label><input class="cu-in" data-k="q.nombre" value="${esc(q.nombre)}" placeholder="Ej: Plegable 6×3"></div>
      <div><label class="cu-et">Cliente</label><input class="cu-in" data-k="q.cliente" value="${esc(q.cliente)}" placeholder="Nombre"></div>
    </div>
  </div>

  <div class="cu-caja">
    <h2>Lona y plástico</h2>
    ${c.lonas.length ? `<p class="nota">Metros que lleva la carpa. El ${c.retazo} % de retazo se suma solo.</p>` : '<p class="cu-mal">Primero agreguen sus lonas en Ajustes.</p>'}
    ${q.lonas.map((l, i) => `<div class="cu-fila"><select class="cu-in" data-k="q.lonas.${i}.i">${cuOpts(c.lonas, l.i)}</select>
      <div class="cu-u">${cuNum(`q.lonas.${i}.m`, l.m, .5)}<span>m</span></div>
      <button class="cu-x" data-quitar="lonas.${i}" aria-label="Quitar">✕</button></div>`).join('')}
    <button class="cu-mas" data-agregar="lonas">+ Otra lona</button>
    <div class="cu-fila"><span class="cu-lbl">Cremallera</span><div class="cu-u">${cuNum('q.crem', q.crem, .5)}<span>m</span></div></div>
  </div>

  <div class="cu-caja">
    <h2>Estructura</h2>
    ${c.tubos.length ? '<p class="nota">Tiras que se compran (con el recorte ya contado).</p>' : '<p class="cu-mal">Primero agreguen sus tubos en Ajustes.</p>'}
    ${q.tubos.map((t, i) => `<div class="cu-fila"><select class="cu-in" data-k="q.tubos.${i}.i">${cuOpts(c.tubos, t.i)}</select>
      <div class="cu-u">${cuNum(`q.tubos.${i}.t`, t.t)}<span>tiras</span></div>
      <button class="cu-x" data-quitar="tubos.${i}" aria-label="Quitar">✕</button></div>`).join('')}
    <button class="cu-mas" data-agregar="tubos">+ Otro tubo</button>
    <div class="cu-fila"><span class="cu-lbl">Tornillos, remaches, tensores</span>${cuDinero('q.torn', q.torn)}</div>
    <div class="cu-fila"><span class="cu-lbl">Otros (pintura, accesorios…)</span>${cuDinero('q.otros', q.otros)}</div>
  </div>

  <div class="cu-caja">
    <h2>Días de trabajo</h2>
    <div class="cu-cuatro">
      <label>${esc(cuNL())}<br><small>lonas</small>${cuNum('q.lm', q.lm, .5)}</label>
      <label>${esc(cuNE())}<br><small>estructura</small>${cuNum('q.w', q.w, .5)}</label>
      <label>Ayudante<br><small>días</small>${cuNum('q.ayu', q.ayu, .5)}</label>
      <label>Instalar<br><small>días</small>${cuNum('q.inst', q.inst, .5)}</label>
    </div>
    <label class="cu-check"><input type="checkbox" data-k="q.fuera" ${q.fuera ? 'checked' : ''}> Instalación fuera de la ciudad
      <small>(+ ${$$p(c.transpFuera)} de transporte y 150.000 por profesional al día)</small></label>
    ${q.fuera ? `<div class="cu-fila"><span class="cu-lbl">Profesionales que van</span>${cuNum('q.persFuera', q.persFuera)}</div>` : ''}
  </div>

  <div class="cu-precio">
    <span class="etq">Cobrar</span>
    <b>${$$p(r.precio)}</b>
    <p>${r.material ? `Es el material × ${(r.precio / r.material).toFixed(2).replace('.', ',')} · le sube un <b>${Math.round(sobreMat)} %</b> al material` : 'Pon los metros de lona y las tiras de tubo'}</p>
  </div>

  <div class="cu-caja">
    <h2>De dónde sale ese precio</h2>
    <div class="cu-barra">${barra.filter(b => b[1] > 0).map(b => `<i style="flex:${b[1]};background:${b[2]}"></i>`).join('')}</div>
    <dl class="cu-lista">${barra.map(b => `<div><dt><i style="background:${b[2]}"></i>${b[0]}</dt><dd>${$$p(b[1])}</dd></div>`).join('')}
      <div class="cu-tot"><dt>Precio</dt><dd>${$$p(r.precio)}</dd></div></dl>
    <p class="nota">Este trabajo ocupa ${r.dias} días del taller. Cada día del taller cuesta ${$$p(cuMes().porDiaFij + cuMes().porDiaSue)} en gastos fijos, deudas y sueldos.</p>
  </div>

  <div class="cu-caja">
    <h2>¿Y si cobro otro precio?</h2>
    <div class="cu-fila"><span class="cu-lbl">Precio que pensaba cobrar</span>${cuDinero('q.cobro', q.cobro)}</div>
    ${r.ganCobro === null ? '' : r.ganCobro >= 0
      ? `<p class="cu-ok">Ganan <b>${$$p(r.ganCobro)}</b> de verdad (${Math.round(r.ganCobro / r.cobro * 100)} %), ya pagado todo.</p>`
      : `<p class="cu-mal">Así <b>pierden ${$$p(-r.ganCobro)}</b>. Lo pagan con el sueldo de ustedes o con los gastos fijos.</p>`}
  </div>

  <div class="acciones dos">
    <button class="sec" data-acc="nueva">Empezar otra</button>
    <button class="cta verde" data-acc="guardarCot">${CU.cots.some(x => x.id === q.id) ? 'Actualizar' : 'Guardar trabajo'}</button>
  </div>
  ${CU.cots.length ? `<div class="cu-caja"><h2>Trabajos guardados</h2>
    ${CU.cots.slice().reverse().map(x => { const rr = cuCalc(x), pag = cuPagado(x.id); return `
      <div class="cu-item"><button class="cu-abrir" data-abrir="${x.id}"><b>${esc(x.nombre || CU.c.tipos[x.tipo]?.n)}</b>
        <span>${esc(x.cliente)} · ${x.fecha} · ${$$p(x.cobro || rr.precio)} · pagado ${$$p(pag)}</span></button>
        <button class="cu-x" data-borrarcot="${x.id}" aria-label="Borrar">✕</button></div>`; }).join('')}</div>` : ''}`;
}

// ---------- llegó un pago ----------
const cuPagado = id => CU.movs.filter(m => m.cot === id).reduce((s, m) => s + m.v, 0);

function cuRepartirPago(cot, valor, materialSin) {
  const c = CU.c, M = cuMes();
  let base;   // lo que el trabajo debe cubrir de cada cosa
  if (cot) {
    const r = cuCalc(cot), precio = cot.cobro || r.precio;
    base = { mat: r.material + r.variables, fij: r.fij, sue: r.sue, imp: precio * c.impuestos / 100 };
    base.gan = Math.max(0, precio - base.mat - base.fij - base.sue - base.imp);
  } else {
    // trabajo sin cotización: el material lo dicen ellos, lo demás en la proporción del mes
    const precio = valor.total;
    const resto = Math.max(0, precio - materialSin - precio * c.impuestos / 100);
    const gan = resto * div0(c.margen, 100 - c.impuestos);
    const cubrir = resto - gan;
    base = { mat: materialSin, fij: cubrir * div0(M.fijTot, M.total), sue: cubrir * div0(M.sueldos, M.total), imp: precio * c.impuestos / 100, gan };
  }
  const ya = { mat: 0, fij: 0, sue: 0, imp: 0, gan: 0 };
  if (cot) CU.movs.filter(m => m.cot === cot.id).forEach(m => { for (const k in ya) ya[k] += m.rep[k + '_b'] || 0; });
  let v = cot ? valor : valor.pago;
  const rep = {};
  // 1) material y gastos del trabajo primero
  const faltaMat = Math.max(0, base.mat - ya.mat);
  rep.mat_b = Math.min(v, faltaMat); v -= rep.mat_b;
  // 2) lo demás en proporción a lo que falta de cada cosa
  const faltan = ['fij', 'sue', 'imp', 'gan'].map(k => [k, Math.max(0, base[k] - ya[k])]);
  const tot = faltan.reduce((s, [, x]) => s + x, 0);
  faltan.forEach(([k, x]) => { rep[k + '_b'] = tot ? v * x / tot : (k === 'gan' ? v : 0); });
  const g = rep.gan_b;
  const out = { mat: rep.mat_b, fij: rep.fij_b, sue: rep.sue_b, imp: rep.imp_b,
    col: g * c.repCol / 100, cre: g * c.repCre / 100, lib: g * (100 - c.repCol - c.repCre) / 100 };
  return { ...out, ...rep };
}

function cuVistaPago() {
  const s = CU.pago || (CU.pago = { cot: CU.cots.at(-1)?.id || 0, v: 0, total: 0, mat: 0, nota: '' });
  const cot = CU.cots.find(x => x.id === +s.cot);
  let rep = null;
  if (s.v > 0) rep = cot ? cuRepartirPago(cot, s.v) : cuRepartirPago(null, { pago: s.v, total: s.total || s.v }, s.mat);
  return `
  <div class="cu-caja">
    <label class="cu-et">¿De qué trabajo es?</label>
    <select class="cu-in" data-k="pago.cot"><option value="0">Trabajo sin cotización guardada</option>
      ${CU.cots.slice().reverse().map(x => `<option value="${x.id}" ${x.id === +s.cot ? 'selected' : ''}>${esc(x.nombre || CU.c.tipos[x.tipo]?.n)} · ${esc(x.cliente)}</option>`).join('')}</select>
    ${cot ? `<p class="nota">Vale ${$$p(cot.cobro || cuCalc(cot).precio)} · ya pagaron ${$$p(cuPagado(cot.id))}</p>` : `
      <div class="cu-fila"><span class="cu-lbl">Valor total del trabajo</span>${cuDinero('pago.total', s.total)}</div>
      <div class="cu-fila"><span class="cu-lbl">Lo que cuesta el material</span>${cuDinero('pago.mat', s.mat)}</div>`}
    <label class="cu-et">¿Cuánto llegó?</label>
    ${cuDinero('pago.v', s.v, 'style="font-size:1.6rem"')}
  </div>
  ${rep ? cuRepartoHTML(rep, s.v) + `<div class="acciones"><button class="cta verde" data-acc="guardarPago">Guardar el pago</button></div>` : '<p class="guia">Escribe cuánto llegó y te digo a dónde va cada peso.</p>'}`;
}

function cuRepartoHTML(rep, total) {
  const filas = Object.entries(BOLS).filter(([k]) => rep[k] > 0.5);
  return `<div class="cu-caja"><h2>Pásenlo así</h2>
    <div class="cu-barra">${filas.map(([k, b]) => `<i style="flex:${rep[k]};background:${b.c}"></i>`).join('')}</div>
    <dl class="cu-lista">${filas.map(([k, b]) => `<div><dt><i style="background:${b.c}"></i>${b.t}</dt><dd>${$$p(rep[k])}</dd></div>`).join('')}
    <div class="cu-tot"><dt>Total</dt><dd>${$$p(total)}</dd></div></dl></div>`;
}

// ---------- alquiler ----------
function cuCalcAlq(a) {
  const c = CU.c, t = c.alquiler[a.i]; if (!t) return null;
  const precio = t.precio + Math.max(0, a.dias - 1) * t.extra + (a.fuera ? c.transpFuera : 0);
  const hacerla = t.costo + t.dias * (c.diaLM + c.diaW);
  const repo = hacerla / Math.max(1, c.vida);
  const montaje = t.pers * t.horas * 2 * (c.diaAyu / 9);   // montar y desmontar
  const oper = t.lavado + montaje + (a.fuera ? c.transpFuera : c.transpCiudad);
  const imp = precio * c.impuestos / 100;
  const gan = precio * c.margen / 100;
  const resto = Math.max(0, precio - oper - repo - imp - gan);
  const M = cuMes();
  return { precio, hacerla, repo, montaje, oper, imp, gan, rep: {
    mat: oper, cre: repo + gan * c.repCre / 100, imp, fij: resto * div0(M.fijTot, M.total), sue: resto * div0(M.sueldos, M.total),
    col: gan * c.repCol / 100, lib: gan * (100 - c.repCol - c.repCre) / 100 } };
}

function cuVistaAlquiler() {
  const a = CU.alq || (CU.alq = { i: 0, dias: 1, fuera: false, cliente: '' });
  const c = CU.c, r = cuCalcAlq(a);
  const fondo = CU.movs.reduce((s, m) => s + (m.rep.cre || 0), 0);
  return `
  <div class="cu-caja">
    <label class="cu-et">¿Qué carpa?</label>
    <div class="cu-chips">${c.alquiler.map((t, i) => `<button class="cu-chip ${i === a.i ? 'on' : ''}" data-alq="${i}">${esc(t.n)}</button>`).join('')}</div>
    <div class="cu-dos">
      <div><label class="cu-et">Días</label>${cuNum('alq.dias', a.dias)}</div>
      <div><label class="cu-et">Cliente</label><input class="cu-in" data-k="alq.cliente" value="${esc(a.cliente)}"></div>
    </div>
    <label class="cu-check"><input type="checkbox" data-k="alq.fuera" ${a.fuera ? 'checked' : ''}> Fuera de la ciudad (+ ${$$p(c.transpFuera)})</label>
  </div>
  ${!c.alquiler.length ? '<p class="cu-mal">Primero agreguen sus carpas de alquiler en Ajustes.</p>' : ''}
  ${r ? `<div class="cu-precio"><span class="etq">Cobrar</span><b>${$$p(r.precio)}</b>
    <p>De aquí guarden <b>${$$p(r.rep.cre)}</b> para hacer carpas nuevas</p></div>
  <div class="cu-caja"><h2>Lo que cuesta cada alquiler</h2><dl class="cu-lista">
    <div><dt>Lavado</dt><dd>${$$p(c.alquiler[a.i].lavado)}</dd></div>
    <div><dt>Montar y desmontar</dt><dd>${$$p(r.montaje)}</dd></div>
    <div><dt>Transporte</dt><dd>${$$p(a.fuera ? c.transpFuera : c.transpCiudad)}</dd></div>
    <div><dt>Desgaste de la carpa (1 de ${c.vida} alquileres)</dt><dd>${$$p(r.repo)}</dd></div></dl>
    <p class="nota">Hacer una ${esc(c.alquiler[a.i].n)} nueva cuesta ${$$p(r.hacerla)} con el trabajo de ustedes.</p></div>
  ${cuRepartoHTML(r.rep, r.precio)}
  <div class="acciones"><button class="cta verde" data-acc="guardarAlq">Guardar el alquiler</button></div>` : ''}
  <div class="cu-caja"><h2>Fondo para carpas nuevas</h2>
    <div class="cu-meta"><i style="width:${pct(fondo, c.metaCarpas)}%"></i></div>
    <p class="nota">${$$p(fondo)} de ${$$p(c.metaCarpas)} (hangar + 6×6 + dos 4×4)</p></div>`;
}

// ---------- mes ----------
function cuVistaMes() {
  const mes = CU.mesSel || mesDe(hoyISO());
  const M = cuMes(), c = CU.c;
  const movs = CU.movs.filter(m => mesDe(m.f) === mes);
  const tot = {}; Object.keys(BOLS).forEach(k => tot[k] = movs.reduce((s, m) => s + (m.rep[k] || 0), 0));
  const entro = movs.reduce((s, m) => s + m.v, 0);
  const hist = {}; Object.keys(BOLS).forEach(k => hist[k] = CU.movs.reduce((s, m) => s + (m.rep[k] || 0), 0));
  const metaCol = M.total * c.colchonMeses;
  const meses = [...new Set([mesDe(hoyISO()), ...CU.movs.map(m => mesDe(m.f))])].sort().reverse();
  const cubre = tot.fij >= M.fijTot - 1;
  return `
  <div class="cu-caja">
    <select class="cu-in" data-k="mesSel">${meses.map(m => `<option ${m === mes ? 'selected' : ''} value="${m}">${new Date(m + '-15').toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })}</option>`).join('')}</select>
  </div>
  <div class="cu-precio"><span class="etq">Entró este mes</span><b>${$$p(entro)}</b>
    <p>El negocio necesita <b>${$$p(M.total)}</b> al mes solo para cubrir gastos fijos, deudas y el sueldo de ustedes</p></div>
  <div class="cu-caja"><h2>Cómo va el mes</h2>
    <div class="cu-avance"><span>Gastos fijos y deudas</span><div class="cu-meta"><i style="width:${pct(tot.fij, M.fijTot)}%;background:${BOLS.fij.c}"></i></div><small>${$$p(tot.fij)} de ${$$p(M.fijTot)}</small></div>
    <div class="cu-avance"><span>Sueldo de ${esc(cuNs())}</span><div class="cu-meta"><i style="width:${pct(tot.sue, M.sueldos)}%;background:${BOLS.sue.c}"></i></div><small>${$$p(tot.sue)} de ${$$p(M.sueldos)}</small></div>
    <p class="${cubre ? 'cu-ok' : 'nota'}">${cubre ? '✓ Este mes ya se cubrieron los gastos fijos.' : 'Mientras la barra de gastos fijos no se llene, el mes va en pérdida.'}</p>
  </div>
  <div class="cu-caja"><h2>En cada bolsillo este mes</h2><dl class="cu-lista">
    ${Object.entries(BOLS).map(([k, b]) => `<div><dt><i style="background:${b.c}"></i>${b.t}</dt><dd>${$$p(tot[k])}</dd></div>`).join('')}</dl></div>
  <div class="cu-caja"><h2>Ahorros (desde el principio)</h2>
    <div class="cu-avance"><span>Colchón de ${c.colchonMeses} meses</span><div class="cu-meta"><i style="width:${pct(hist.col, metaCol)}%;background:${BOLS.col.c}"></i></div><small>${$$p(hist.col)} de ${$$p(metaCol)}</small></div>
    <div class="cu-avance"><span>Carpas nuevas y máquinas</span><div class="cu-meta"><i style="width:${pct(hist.cre, c.metaCarpas)}%;background:${BOLS.cre.c}"></i></div><small>${$$p(hist.cre)} de ${$$p(c.metaCarpas)}</small></div>
  </div>
  <div class="cu-caja"><h2>Movimientos</h2>
    ${movs.length ? movs.slice().reverse().map(m => `<div class="cu-item"><div class="cu-abrir"><b>${$$p(m.v)} · ${esc(m.t)}</b><span>${m.f} · ${esc(m.d)}</span></div>
      <button class="cu-x" data-borrarmov="${m.id}" aria-label="Borrar">✕</button></div>`).join('') : '<p class="nota">Todavía no hay pagos ni alquileres guardados este mes.</p>'}
  </div>
  <div class="cu-caja"><h2>Lo que cuesta el negocio al mes</h2><dl class="cu-lista">
    <div><dt>Gastos fijos (parte del negocio)</dt><dd>${$$p(M.fijos)}</dd></div>
    <div><dt>Deudas (parte del negocio)</dt><dd>${$$p(M.deudas)}</dd></div>
    <div><dt>Desgaste de las máquinas</dt><dd>${$$p(M.desgaste)}</dd></div>
    <div><dt>Sueldo de ${esc(cuNs())} (${c.diasMes} días)</dt><dd>${$$p(M.sueldos)}</dd></div>
    <div class="cu-tot"><dt>Total</dt><dd>${$$p(M.total)}</dd></div></dl>
    <p class="nota">Con ${c.proyMes} trabajos al mes de ~${c.diasProy} días, cada día de trabajo debe dejar ${$$p(M.porDiaFij + M.porDiaSue)} para esto.</p></div>
  <div class="acciones dos"><button class="sec" data-acc="copia">Copia de seguridad</button><button class="sec" data-acc="restaurarCopia">Cargar copia</button></div>`;
}

// ---------- ajustes y formulario de la primera vez ----------
// Las mismas secciones sirven para los dos: en Ajustes se ven todas; la primera vez, una por una.
function cuFilaAj(lista, i, campos) {
  const x = CU.c[lista][i];
  return `<div class="cu-aj">
    <input class="cu-in cu-nom" data-k="c.${lista}.${i}.n" value="${esc(x.n)}" placeholder="Nombre">
    <div class="cu-aj-cs">${campos.map(([k, et, tipo]) => `<label><small>${et}</small>${
      tipo === '$' ? cuDinero(`c.${lista}.${i}.${k}`, x[k]) : tipo === 'p' ? `<select class="cu-in" data-k="c.${lista}.${i}.p"><option ${x.p === 'mes' ? 'selected' : ''}>mes</option><option ${x.p === 'año' ? 'selected' : ''}>año</option></select>` : cuNum(`c.${lista}.${i}.${k}`, x[k])}</label>`).join('')}
      <button class="cu-x" data-quitaraj="${lista}.${i}" aria-label="Quitar">✕</button></div></div>`;
}
function cuSimple(k, et, tipo, nota = '') {
  const c = CU.c;
  const campo = tipo === '$' ? cuDinero('c.' + k, c[k]) : tipo === 't' ? `<input class="cu-in" data-k="c.${k}" value="${esc(c[k])}" placeholder="Nombre">` : cuNum('c.' + k, c[k]);
  return `<div class="cu-aj"><div class="cu-fila"><span class="cu-lbl">${et}</span>${campo}</div>${nota ? `<small class="cu-nota">${nota}</small>` : ''}</div>`;
}
const cuLista = (l, campos, mas) => CU.c[l].map((_, i) => cuFilaAj(l, i, campos)).join('') + `<button class="cu-mas" data-agregaraj="${l}">+ ${mas}</button>`;

const CU_SECC = [
  { t: 'Ustedes y los ayudantes', d: 'Cuánto vale un día de trabajo de cada uno. Si a ustedes no se les paga por día, pongan lo que le pagarían a otra persona por hacer lo mismo.',
    h: () => `${cuSimple('nomL', 'Quien hace las lonas', 't')}${cuSimple('nomE', 'Quien hace la estructura', 't')}
      ${cuSimple('diaLM', `Un día de ${esc(CU.c.nomL || 'quien hace las lonas')}`, '$')}${cuSimple('diaW', `Un día de ${esc(CU.c.nomE || 'quien hace la estructura')}`, '$')}
      ${cuSimple('diaAyu', 'Un día de un ayudante', '$')}${cuSimple('almuerzo', 'Almuerzo por persona', '$')}
      ${cuSimple('refrigerio', 'Refrigerios por persona al día', '$')}${cuSimple('diasMes', 'Días de trabajo al mes', 'n', 'De lunes a sábado son 26')}` },
  { t: 'Gastos fijos del mes', d: 'Lo que se paga aunque no haya trabajo. «% negocio» es la parte que le toca al negocio: si el local es la misma casa, el resto es de la casa. Si algo no lo pagan, déjenlo en 0.',
    h: () => cuLista('fijos', [['v', 'Valor', '$'], ['p', 'Cada', 'p'], ['neg', '% negocio', 'n']], 'Otro gasto') },
  { t: 'Deudas', d: 'Préstamos, tarjetas y cuotas: lo que se paga cada mes.',
    h: () => cuLista('deudas', [['v', 'Cuota al mes', '$'], ['neg', '% negocio', 'n']], 'Agregar deuda') },
  { t: 'Lonas y plástico', d: 'Cada tipo que compran, con el precio por metro.',
    h: () => `${cuLista('lonas', [['v', 'Precio por metro', '$'], ['ancho', 'Ancho del rollo (cm)', 'n']], 'Agregar lona')}
      ${cuSimple('retazo', '% de lona que se pierde en retazos', 'n')}${cuSimple('cremallera', 'Cremallera por metro', '$')}` },
  { t: 'Tubos', d: 'Cada tubo, platina o varilla, con el precio de la tira.',
    h: () => `${cuLista('tubos', [['v', 'Precio de la tira', '$']], 'Agregar tubo')}
      ${cuSimple('recorte', '% de tubo que se pierde en recortes', 'n')}${cuSimple('tornilleria', 'Tornillos y tensores por estructura', '$')}` },
  { t: 'Subir precios por inflación', d: 'Cuando suban los materiales, pongan el % y toquen el botón: sube todas las lonas, tubos, cremallera y tornillería de una vez.', soloAj: 1,
    h: () => `<div class="cu-fila"><span class="cu-lbl">Subir los materiales</span><div class="cu-u">${cuNum('infla', CU.infla, .5)}<span>%</span></div></div>
      <button class="sec" data-acc="inflar">Subir ${CU.infla || 0} % todos los materiales</button>` },
  { t: 'Máquinas', d: 'Para guardar cada mes la plata de reponerlas cuando se gasten.',
    h: () => cuLista('maquinas', [['v', 'Cuánto costó', '$'], ['anos', 'Años que dura', 'n']], 'Agregar máquina') },
  { t: 'Tipos de carpa', d: 'Cuántos días toma cada tipo. Al cotizar se ponen solos y se pueden cambiar.',
    h: () => cuLista('tipos', [['lm', esc(cuNL()), 'n'], ['w', esc(cuNE()), 'n'], ['ayu', 'Ayudante', 'n'], ['inst', 'Instalar', 'n']], 'Otro tipo') },
  { t: 'Cuánto trabajo cabe en el mes', d: 'Con esto se reparten los gastos fijos entre los trabajos.',
    h: () => { const M = cuMes(); return `${cuSimple('proyMes', 'Trabajos en un mes normal', 'n')}${cuSimple('diasProy', 'Días que dura un trabajo normal', 'n')}
      ${M.total ? `<p class="nota">Cada día de trabajo debe dejar ${$$p(M.porDiaFij + M.porDiaSue)} para gastos fijos, deudas y sueldos.</p>` : ''}`; } },
  { t: 'Carpas de alquiler', d: 'Cada carpa que alquilan: lo que costó hacerla, el precio del alquiler, el lavado y el montaje.',
    h: () => `${cuLista('alquiler', [['precio', 'Alquiler', '$'], ['extra', 'Día extra', '$'], ['costo', 'Material para hacerla', '$'], ['dias', 'Días de hacerla', 'n'], ['lavado', 'Lavado', '$'], ['pers', 'Personas para montar', 'n'], ['horas', 'Horas', 'n'], ['cant', 'Cuántas tienen', 'n']], 'Agregar carpa')}
      ${cuSimple('vida', 'Alquileres que aguanta una carpa', 'n')}${cuSimple('transpCiudad', 'Gasolina de un alquiler en la ciudad', '$')}${cuSimple('transpFuera', 'Transporte fuera de la ciudad', '$')}` },
  { t: 'Ganancia y ahorro', d: 'Ya vienen con valores sugeridos; los impuestos confírmenlos con el contador.',
    h: () => `${cuSimple('margen', 'Ganancia (% del precio)', 'n')}${cuSimple('impuestos', 'Impuestos y retención (% del precio)', 'n')}
      ${cuSimple('repCol', 'De la ganancia, % al colchón', 'n')}${cuSimple('repCre', 'De la ganancia, % a carpas nuevas', 'n', `Ganancia libre: ${100 - CU.c.repCol - CU.c.repCre} %`)}
      ${cuSimple('colchonMeses', 'Meses de colchón', 'n')}${cuSimple('metaCarpas', 'Meta para carpas nuevas y máquinas', '$')}` },
];

function cuVistaAjustes() {
  return `<p class="aviso">Estos datos se guardan <b>solo en este celular</b>. Cámbienlos cuando suba o baje un precio. Guarden una copia de seguridad en «El mes».</p>
  ${CU_SECC.map(s => `<div class="cu-caja"><h2>${s.t}</h2><p class="nota">${s.d}</p>${s.h()}</div>`).join('')}
  <div class="acciones"><button class="sec" data-acc="borrarTodo">Borrar todos los datos</button></div>`;
}

function cuVistaPrimera() {
  const pasos = CU_SECC.filter(s => !s.soloAj), n = Math.min(CU.c.paso || 0, pasos.length - 1), s = pasos[n];
  return `<div class="cu-bienv">
    <span class="etq">Paso ${n + 1} de ${pasos.length}</span>
    <div class="cu-meta"><i style="width:${(n + 1) / pasos.length * 100}%"></i></div>
    ${n === 0 ? '<p>Para que las cuentas den, primero llenen los datos del negocio. Solo se hace una vez y se guarda <b>solo en este celular</b>.</p>' : ''}
  </div>
  <div class="cu-caja"><h2>${s.t}</h2><p class="nota">${s.d}</p>${s.h()}</div>
  <div class="acciones dos">
    ${n > 0 ? '<button class="sec" data-acc="pasoAtras">← Atrás</button>' : '<span></span>'}
    <button class="cta verde" data-acc="pasoSig">${n === pasos.length - 1 ? 'Terminar ✓' : 'Siguiente →'}</button>
  </div>
  ${n === 0 ? '<button class="sec" data-acc="restaurarCopia">¿Ya tienen una copia de seguridad? Cargarla</button>' : ''}`;
}

// ---------- pintar y eventos ----------
const CU_TABS = [['cotizar', 'Cotizar'], ['pago', 'Llegó un pago'], ['alquiler', 'Alquilé'], ['mes', 'El mes'], ['ajustes', 'Ajustes']];
function pintarCuentas() {
  $('#cuPasos').innerHTML = CU_TABS.map(([k, t], i) => `<button data-cutab="${k}" ${k === CU.tab ? 'aria-current="page"' : ''}><span>${i + 1}</span>${t}</button>`).join('');
  if (!CU.c.listo) { $('#cuPasos').innerHTML = ''; $('#cuCuerpo').innerHTML = cuVistaPrimera(); return; }
  const f = { cotizar: cuVistaCotizar, pago: cuVistaPago, alquiler: cuVistaAlquiler, mes: cuVistaMes, ajustes: cuVistaAjustes }[CU.tab] || cuVistaCotizar;
  $('#cuCuerpo').innerHTML = f();
}
function cuRepintar() {
  // conserva el campo con el foco para no cerrar el teclado
  const a = document.activeElement, k = a?.dataset?.k, pos = a?.selectionStart;
  pintarCuentas();
  if (k) { const n = $(`#cuCuerpo [data-k="${CSS.escape(k)}"]`); if (n) { if (n.tagName === 'INPUT' && n.type !== 'checkbox') n.value = a.value; n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } }
}

function cuRuta(k) {
  const p = k.split('.'), raiz = p.shift();
  let o = raiz === 'q' ? CU.q : raiz === 'c' ? CU.c : raiz === 'pago' ? CU.pago : raiz === 'alq' ? CU.alq : CU;
  if (raiz === 'mesSel' || raiz === 'infla') return [CU, raiz];
  while (p.length > 1) o = o[p.shift()];
  return [o, p[0]];
}
function cuAsignar(el) {
  const [o, k] = cuRuta(el.dataset.k);
  if (el.type === 'checkbox') o[k] = el.checked;
  else if (el.tagName === 'SELECT') o[k] = isNaN(+el.value) || el.dataset.k.endsWith('.p') || el.dataset.k === 'mesSel' ? el.value : +el.value;
  else if (el.inputMode === 'numeric' || el.inputMode === 'decimal') o[k] = numDe(el.value);
  else o[k] = el.value;
}

function cuMov(t, d, v, rep, extra = {}) {
  CU.movs.push({ id: Date.now(), f: hoyISO(), t, d, v, rep, ...extra });
  cuGuardar();
}

(function cuEventos() {
  const caja = $('#v-cuentas'); if (!caja) return;
  caja.addEventListener('input', e => {
    const el = e.target; if (!el.dataset.k) return;
    cuAsignar(el); if (el.dataset.k.startsWith('c.')) cuGuardar();
    // los textos libres no necesitan repintar
    if (/\.(nombre|cliente|n)$/.test(el.dataset.k)) return;
    clearTimeout(CU.tm); CU.tm = setTimeout(cuRepintar, 350);
  });
  caja.addEventListener('change', e => {
    const el = e.target; if (!el.dataset.k) return;
    cuAsignar(el); if (el.dataset.k.startsWith('c.')) cuGuardar();
    // solo listas y casillas repintan al cambiar; los campos de texto ya repintan mientras se escribe
    // (repintar al salir de un campo reemplazaría el campo que se acaba de tocar y se perdería lo escrito)
    if (el.tagName === 'SELECT' || el.type === 'checkbox') cuRepintar();
  });
  caja.addEventListener('focusout', e => {   // poner los puntos de miles al salir
    const el = e.target; if (el.inputMode === 'numeric' && el.value) el.value = numDe(el.value).toLocaleString('es-CO');
  });
  caja.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.cutab) { CU.tab = d.cutab; guardarLS('cuentasTab', CU.tab); pintarCuentas(); window.scrollTo(0, 0); return; }
    if (d.tipo) { const t = CU.c.tipos[+d.tipo]; Object.assign(CU.q, { tipo: +d.tipo, lm: t.lm, w: t.w, ayu: t.ayu, inst: t.inst }); }
    else if (d.alq) CU.alq.i = +d.alq;
    else if (d.agregar) CU.q[d.agregar].push(d.agregar === 'lonas' ? { i: 0, m: 0 } : { i: 0, t: 0 });
    else if (d.quitar) { const [l, i] = d.quitar.split('.'); CU.q[l].splice(+i, 1); }
    else if (d.agregaraj) { CU.c[d.agregaraj].push({ ...CU_TPL[d.agregaraj] }); cuGuardar(); }
    else if (d.quitaraj) { const [l, i] = d.quitaraj.split('.'); CU.c[l].splice(+i, 1); cuGuardar(); }
    else if (d.abrir) { CU.q = structuredClone(CU.cots.find(x => x.id === +d.abrir)); window.scrollTo(0, 0); }
    else if (d.borrarcot) { CU.cots = CU.cots.filter(x => x.id !== +d.borrarcot); cuGuardar(); }
    else if (d.borrarmov) { CU.movs = CU.movs.filter(x => x.id !== +d.borrarmov); cuGuardar(); }
    else if (d.acc === 'nueva') CU.q = cuNuevaCot(CU.q?.tipo || 0);
    else if (d.acc === 'guardarCot') {
      const i = CU.cots.findIndex(x => x.id === CU.q.id);
      if (!CU.q.nombre) CU.q.nombre = CU.c.tipos[CU.q.tipo]?.n || 'Trabajo';
      if (i >= 0) CU.cots[i] = structuredClone(CU.q); else CU.cots.push(structuredClone(CU.q));
      cuGuardar(); cuAviso('Trabajo guardado');
    }
    else if (d.acc === 'guardarPago') {
      const s = CU.pago, cot = CU.cots.find(x => x.id === +s.cot);
      const rep = cot ? cuRepartirPago(cot, s.v) : cuRepartirPago(null, { pago: s.v, total: s.total || s.v }, s.mat);
      cuMov('Pago', cot ? `${cot.nombre} · ${cot.cliente}` : 'Trabajo sin cotización', s.v, rep, { cot: cot?.id || 0 });
      CU.pago = { cot: s.cot, v: 0, total: 0, mat: 0 }; cuAviso('Pago guardado');
    }
    else if (d.acc === 'guardarAlq') {
      const a = CU.alq, r = cuCalcAlq(a);
      cuMov('Alquiler', `${CU.c.alquiler[a.i].n} · ${a.dias} día(s) ${a.cliente ? '· ' + a.cliente : ''}`, r.precio, r.rep);
      CU.alq = { ...a, cliente: '' }; cuAviso('Alquiler guardado');
    }
    else if (d.acc === 'pasoSig') { const tot = CU_SECC.filter(x => !x.soloAj).length; if ((CU.c.paso || 0) >= tot - 1) { CU.c.listo = true; CU.tab = 'cotizar'; cuAviso('¡Listo! Ya pueden cotizar'); } else CU.c.paso = (CU.c.paso || 0) + 1; cuGuardar(); window.scrollTo(0, 0); }
    else if (d.acc === 'pasoAtras') { CU.c.paso = Math.max(0, (CU.c.paso || 0) - 1); cuGuardar(); window.scrollTo(0, 0); }
    else if (d.acc === 'inflar') {
      const f = 1 + (CU.infla || 0) / 100; if (f === 1) return;
      CU.c.lonas.forEach(x => x.v = Math.round(x.v * f / 100) * 100); CU.c.tubos.forEach(x => x.v = Math.round(x.v * f / 100) * 100);
      CU.c.cremallera = Math.round(CU.c.cremallera * f / 100) * 100; CU.c.tornilleria = Math.round(CU.c.tornilleria * f / 100) * 100;
      cuAviso(`Materiales subidos ${CU.infla} %`); CU.infla = 0; cuGuardar();
    }
    else if (d.acc === 'borrarTodo') { if (!confirmarSuave(b)) return; CU.c = structuredClone(CU_DEF); CU.cots = []; CU.movs = []; CU.q = null; cuGuardar(); }
    else if (d.acc === 'copia') { cuCopia(); return; }
    else if (d.acc === 'restaurarCopia') { cuCargarCopia(); return; }
    else return;
    pintarCuentas();
  });
})();

// en vez de un confirm() del navegador: tocar dos veces
function confirmarSuave(b) {
  if (b.dataset.seguro) return true;
  b.dataset.seguro = '1'; const t = b.textContent; b.textContent = 'Toca otra vez para confirmar';
  setTimeout(() => { delete b.dataset.seguro; b.textContent = t; }, 3000);
  return false;
}
function cuAviso(t) {
  let a = $('#cuAviso'); if (!a) { a = document.createElement('div'); a.id = 'cuAviso'; a.className = 'cu-toast'; document.body.appendChild(a); }
  a.textContent = t; a.classList.add('ver'); clearTimeout(a.tm); a.tm = setTimeout(() => a.classList.remove('ver'), 2200);
}
async function cuCopia() {
  const txt = 'CUBRICOL-CUENTAS ' + JSON.stringify({ c: CU.c, cots: CU.cots, movs: CU.movs });
  try { await navigator.clipboard.writeText(txt); cuAviso('Copia guardada en el portapapeles: péguenla en un chat de WhatsApp'); }
  catch (e) { prompt('Copien este texto y guárdenlo', txt); }
}
async function cuCargarCopia() {
  let txt = '';
  try { txt = await navigator.clipboard.readText(); } catch (e) {}
  if (!txt.startsWith('CUBRICOL-CUENTAS ')) txt = prompt('Peguen aquí la copia de seguridad') || '';
  if (!txt.startsWith('CUBRICOL-CUENTAS ')) { cuAviso('Eso no es una copia de las cuentas'); return; }
  try { const d = JSON.parse(txt.slice(17)); CU.c = { ...structuredClone(CU_DEF), ...d.c }; CU.cots = d.cots || []; CU.movs = d.movs || []; cuGuardar(); pintarCuentas(); cuAviso('Copia cargada'); }
  catch (e) { cuAviso('La copia está dañada'); }
}
