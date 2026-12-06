'use strict';
// =================== Cuentas de Cubricol ===================
// 6-dic-2026 · v50 (6-dic): precio como lo cobran ellos.
//
// Cómo se calcula el precio de un trabajo:
//   costo = material + ayudantes (con su comida) + instalación (recoge / en Bogotá / fuera)
//   precio = costo + % de ganancia sobre el costo (ellos cobran ~30 %)
//   El precio NO lleva sueldo de los dueños, ni deudas, ni gastos fijos, ni impuestos (son exentos del IVA).
//
// Cuando llega un pago: primero se cubre el costo del trabajo (para poder comprar);
// lo demás es ganancia y se parte en: gastos fijos y deudas, colchón, carpas nuevas y ganancia libre.
// Las deudas y los gastos fijos salen de un % de las ganancias que se va sumando en el mes.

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
  lonas: { n: '', ancho: 0, v: 0 }, tubos: { n: '', v: 0 }, tipos: { n: '', ayu: 0, inst: 0 },
  alquiler: { n: '', cant: 0, costo: 0, precio: 0, extra: 0, lavado: 0, pers: 1, horas: 0 },
};
const CU_DEF = {
  version: 3, listo: false, paso: 0,
  diaAyu: 0, almuerzo: 0, refrigerio: 0,
  proyMes: 0, retazo: 0, recorte: 0,
  margen: 30, repFij: 50, repCol: 20, repCre: 15, colchonMeses: 3, metaCarpas: 0,
  fijos: CU_FIJOS.map(([n, p]) => ({ n, v: 0, p, neg: 100 })),
  deudas: [], maquinas: [], lonas: [], tubos: [],
  cremallera: 0, tornilleria: 0,
  tipos: ['Plegable', 'Fija', 'Cochera', 'Glamping', 'Hangar'].map(n => ({ n, ayu: 0, inst: 0 })),
  alquiler: [],
  vida: 25, transpCiudad: 0, transpFuera: 0, diaFuera: 0,
};
const pct = (a, b) => b > 0 ? Math.min(100, a / b * 100) : 0;
const div0 = (a, b) => b > 0 ? a / b : 0;
const ENTREGA = [['recoge', 'El cliente recoge'], ['ciudad', 'Instalación en Bogotá'], ['fuera', 'Instalación fuera de Bogotá']];

const BOLS = {
  mat: { t: 'Material y gastos del trabajo', c: '#5462b4' },
  fij: { t: 'Gastos fijos y deudas', c: '#39444b' },
  col: { t: 'Colchón', c: '#7a4fb5' },
  cre: { t: 'Carpas nuevas y máquinas', c: '#d9232a' },
  lib: { t: 'Ganancia libre', c: '#0f9fa8' },
};
const cuLibre = () => Math.max(0, 100 - CU.c.repFij - CU.c.repCol - CU.c.repCre);
// reparte una ganancia en los 4 bolsillos
const cuPartirGan = g => ({ fij: g * CU.c.repFij / 100, col: g * CU.c.repCol / 100, cre: g * CU.c.repCre / 100, lib: g * cuLibre() / 100 });

// datos guardados con la versión anterior (precio con sueldo e impuestos): se pasan a la nueva forma
function cuMigrar(c) {
  if ((c.version || 0) < 3) {
    if (c.margen === 15) c.margen = 30;
    if (c.repCol === 40 && c.repCre === 30) { c.repCol = 20; c.repCre = 15; }
    c.version = 3;
  }
  return c;
}

const CU = {
  c: cuMigrar({ ...structuredClone(CU_DEF), ...leerLS('cuentasCfg', {}) }),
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
  const fijTot = fijos + deudas + desgaste;
  // con el % de la ganancia que va a fijos y deudas, cuánta ganancia hay que hacer en el mes para cubrirlos
  const ganNecesaria = div0(fijTot, c.repFij / 100);
  return { fijos, deudas, desgaste, fijTot, ganNecesaria, porTrabajo: div0(ganNecesaria, c.proyMes) };
}

// ---------- cotizar ----------
function cuNuevaCot(tipo = 0) {
  const t = CU.c.tipos[tipo] || CU_TPL.tipos;
  return { id: Date.now(), nombre: '', cliente: '', fecha: hoyISO(), tipo, ayu: t.ayu, inst: t.inst,
    entrega: 'ciudad', persFuera: 2, lonas: [{ i: 0, m: 0 }], tubos: [{ i: 0, t: 0 }], crem: 0, torn: CU.c.tornilleria, otros: 0, cobro: 0 };
}
// cotizaciones guardadas con la versión anterior (casilla «fuera»)
const cuEntrega = q => q.entrega || (q.fuera ? 'fuera' : 'ciudad');

function cuCalc(q) {
  const c = CU.c, ent = cuEntrega(q);
  const lona = q.lonas.reduce((s, l) => s + (c.lonas[l.i]?.v || 0) * l.m * (1 + c.retazo / 100), 0);
  const tubo = q.tubos.reduce((s, t) => s + (c.tubos[t.i]?.v || 0) * t.t, 0);
  const material = lona + tubo + q.crem * c.cremallera + q.torn + q.otros;
  const comida = c.almuerzo + c.refrigerio;
  const ayudantes = q.ayu * (c.diaAyu + comida);
  const instalacion = ent === 'recoge' ? 0
    : ent === 'ciudad' ? q.inst * (c.diaAyu + comida) + c.transpCiudad
    : c.transpFuera + q.inst * q.persFuera * c.diaFuera;
  const costo = material + ayudantes + instalacion;
  const precio = arriba(costo * (1 + c.margen / 100));
  const gan = precio - costo;
  // si cobran otro precio, cuánto ganan de verdad
  const cobro = q.cobro || 0;
  const ganCobro = cobro ? cobro - costo : null;
  return { lona, tubo, material, ayudantes, instalacion, costo, gan, precio, cobro, ganCobro, ent };
}

function cuOpts(lista, sel) { return lista.map((x, i) => `<option value="${i}" ${i === +sel ? 'selected' : ''}>${esc(x.n)}</option>`).join(''); }
function cuDinero(k, v, extra = '') { return `<input class="cu-in" inputmode="numeric" data-k="${k}" value="${v ? Math.round(v).toLocaleString('es-CO') : ''}" placeholder="0" ${extra}>`; }
function cuNum(k, v, paso = 1) { return `<input class="cu-in cu-corto" inputmode="decimal" data-k="${k}" data-paso="${paso}" value="${v || ''}" placeholder="0">`; }

function cuVistaCotizar() {
  const q = CU.q || (CU.q = cuNuevaCot());
  const c = CU.c, r = cuCalc(q), M = cuMes(), pg = cuPartirGan(r.gan);
  const barra = [['Material', r.material, BOLS.mat.c], ['Ayudantes', r.ayudantes, '#8f99d6'], ['Instalación y transporte', r.instalacion, '#b9c0e8'],
    [`Ganancia (${c.margen} %)`, r.gan, BOLS.cre.c]];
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
    <h2>Ayudantes</h2>
    <div class="cu-fila"><span class="cu-lbl">Días de ayudante</span><div class="cu-u">${cuNum('q.ayu', q.ayu, .5)}<span>días</span></div></div>
    <p class="nota">Cada día: ${$$p(c.diaAyu)} + ${$$p(c.almuerzo + c.refrigerio)} de comida.</p>
  </div>

  <div class="cu-caja">
    <h2>Entrega</h2>
    <div class="cu-chips">${ENTREGA.map(([k, t]) => `<button class="cu-chip ${k === r.ent ? 'on' : ''}" data-entrega="${k}">${t}</button>`).join('')}</div>
    ${r.ent === 'recoge' ? '<p class="nota">Sin instalación ni transporte.</p>' : `
    <div class="cu-fila"><span class="cu-lbl">Días de instalación</span><div class="cu-u">${cuNum('q.inst', q.inst, .5)}<span>días</span></div></div>`}
    ${r.ent === 'ciudad' ? `<p class="nota">Un ayudante por día de instalación + ${$$p(c.transpCiudad)} de gasolina.</p>` : ''}
    ${r.ent === 'fuera' ? `<div class="cu-fila"><span class="cu-lbl">Profesionales que van</span>${cuNum('q.persFuera', q.persFuera)}</div>
      <p class="nota">${$$p(c.transpFuera)} de transporte + ${$$p(c.diaFuera)} por profesional al día.</p>` : ''}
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
    ${r.gan > 0 ? `<p class="nota">De la ganancia: ${$$p(pg.fij)} para gastos fijos y deudas · ${$$p(pg.col)} colchón · ${$$p(pg.cre)} carpas nuevas · ${$$p(pg.lib)} libre.</p>` : ''}
    ${M.porTrabajo ? `<p class="nota">Para cubrir el mes, cada trabajo debería dejar unos ${$$p(M.porTrabajo)} de ganancia (con ${c.proyMes} trabajos al mes).</p>` : ''}
  </div>

  <div class="cu-caja">
    <h2>¿Y si cobro otro precio?</h2>
    <div class="cu-fila"><span class="cu-lbl">Precio que pensaba cobrar</span>${cuDinero('q.cobro', q.cobro)}</div>
    ${r.ganCobro === null ? '' : r.ganCobro >= 0
      ? `<p class="cu-ok">Ganan <b>${$$p(r.ganCobro)}</b> (${Math.round(r.ganCobro / r.cobro * 100)} % del precio), ya pagado el material, los ayudantes y la instalación.</p>`
      : `<p class="cu-mal">Así <b>pierden ${$$p(-r.ganCobro)}</b>: no alcanza ni para el material, los ayudantes y la instalación.</p>`}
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
  // 1) primero se cubre el costo del trabajo (material, ayudantes, instalación), contando los pagos anteriores
  // 2) lo que pasa del costo es ganancia y se parte en los 4 bolsillos
  const costo = cot ? cuCalc(cot).costo : materialSin;
  const ya = cot ? CU.movs.filter(m => m.cot === cot.id).reduce((s, m) => s + (m.rep.mat_b ?? m.rep.mat ?? 0), 0) : 0;
  const v = cot ? valor : valor.pago;
  const mat = Math.min(v, Math.max(0, costo - ya));
  return { mat, mat_b: mat, ...cuPartirGan(v - mat) };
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
      <div class="cu-fila"><span class="cu-lbl">Lo que cuesta el trabajo (material, ayudantes, instalación)</span>${cuDinero('pago.mat', s.mat)}</div>`}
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
  const hacerla = t.costo;
  const repo = hacerla / Math.max(1, c.vida);
  const montaje = t.pers * t.horas * 2 * (c.diaAyu / 9);   // montar y desmontar
  const oper = t.lavado + montaje + (a.fuera ? c.transpFuera : c.transpCiudad);
  const gan = Math.max(0, precio - oper - repo);
  const pg = cuPartirGan(gan);
  return { precio, hacerla, repo, montaje, oper, gan, rep: { mat: oper, ...pg, cre: repo + pg.cre } };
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
    <p class="nota">El material de una ${esc(c.alquiler[a.i].n)} nueva cuesta ${$$p(r.hacerla)}.</p></div>
  ${cuRepartoHTML(r.rep, r.precio)}
  <div class="acciones"><button class="cta verde" data-acc="guardarAlq">Guardar el alquiler</button></div>` : ''}
  <div class="cu-caja"><h2>Fondo para carpas nuevas</h2>
    <div class="cu-meta"><i style="width:${pct(fondo, c.metaCarpas)}%"></i></div>
    <p class="nota">${$$p(fondo)} de ${$$p(c.metaCarpas)}</p></div>`;
}

// ---------- mes ----------
function cuVistaMes() {
  const mes = CU.mesSel || mesDe(hoyISO());
  const M = cuMes(), c = CU.c;
  const movs = CU.movs.filter(m => mesDe(m.f) === mes);
  const tot = {}; Object.keys(BOLS).forEach(k => tot[k] = movs.reduce((s, m) => s + (m.rep[k] || 0), 0));
  const entro = movs.reduce((s, m) => s + m.v, 0);
  const hist = {}; Object.keys(BOLS).forEach(k => hist[k] = CU.movs.reduce((s, m) => s + (m.rep[k] || 0), 0));
  const metaCol = M.fijTot * c.colchonMeses;
  const meses = [...new Set([mesDe(hoyISO()), ...CU.movs.map(m => mesDe(m.f))])].sort().reverse();
  const cubre = tot.fij >= M.fijTot - 1;
  const ganMes = tot.fij + tot.col + tot.cre + tot.lib;
  return `
  <div class="cu-caja">
    <select class="cu-in" data-k="mesSel">${meses.map(m => `<option ${m === mes ? 'selected' : ''} value="${m}">${new Date(m + '-15').toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })}</option>`).join('')}</select>
  </div>
  <div class="cu-precio"><span class="etq">Entró este mes</span><b>${$$p(entro)}</b>
    <p>Ganancia del mes: <b>${$$p(ganMes)}</b>. Para pagar los gastos fijos y deudas (${$$p(M.fijTot)}) con el ${c.repFij} % de la ganancia, hay que ganar <b>${$$p(M.ganNecesaria)}</b> en el mes</p></div>
  <div class="cu-caja"><h2>Cómo va el mes</h2>
    <div class="cu-avance"><span>Gastos fijos y deudas</span><div class="cu-meta"><i style="width:${pct(tot.fij, M.fijTot)}%;background:${BOLS.fij.c}"></i></div><small>${$$p(tot.fij)} de ${$$p(M.fijTot)}</small></div>
    <p class="${cubre ? 'cu-ok' : 'nota'}">${cubre ? '✓ Este mes ya se juntó lo de los gastos fijos y deudas.' : `Faltan ${$$p(Math.max(0, M.fijTot - tot.fij))} para los gastos fijos y deudas del mes.`}</p>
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
    <div class="cu-tot"><dt>Total</dt><dd>${$$p(M.fijTot)}</dd></div></dl>
    <p class="nota">No se le cobra al cliente: sale del ${c.repFij} % de las ganancias.${M.porTrabajo ? ` Con ${c.proyMes} trabajos al mes, cada uno debería dejar unos ${$$p(M.porTrabajo)} de ganancia.` : ''}</p></div>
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
  { t: 'Los ayudantes', d: 'Lo que se le paga a un ayudante por día y lo que se gasta en su comida. Esto sí va en el precio de cada trabajo.',
    h: () => `${cuSimple('diaAyu', 'Un día de un ayudante', '$')}${cuSimple('almuerzo', 'Almuerzo por persona', '$', 'Si el almuerzo sale del mercado de la casa, pongan 0')}
      ${cuSimple('refrigerio', 'Refrigerios por persona al día', '$')}` },
  { t: 'Gastos fijos del mes', d: 'Lo que se paga aunque no haya trabajo. No se le cobra al cliente: sale de un % de las ganancias. «% negocio» es la parte que le toca al negocio. Si algo no lo pagan, déjenlo en 0.',
    h: () => cuLista('fijos', [['v', 'Valor', '$'], ['p', 'Cada', 'p'], ['neg', '% negocio', 'n']], 'Otro gasto') },
  { t: 'Deudas', d: 'Préstamos, tarjetas y cuotas: lo que se paga cada mes. Tampoco se le cobra al cliente: sale de las ganancias.',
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
  { t: 'Tipos de carpa', d: 'Cuántos días de ayudante y de instalación lleva cada tipo. Al cotizar se ponen solos y se pueden cambiar.',
    h: () => cuLista('tipos', [['ayu', 'Días de ayudante', 'n'], ['inst', 'Días de instalar', 'n']], 'Otro tipo') },
  { t: 'Transporte e instalación', d: 'Lo que cuesta llevar e instalar. Si el cliente recoge, no se cobra nada de esto.',
    h: () => `${cuSimple('transpCiudad', 'Gasolina de una entrega en Bogotá', '$')}${cuSimple('transpFuera', 'Transporte fuera de Bogotá', '$')}
      ${cuSimple('diaFuera', 'Un profesional fuera de Bogotá, por día', '$', 'Lo que cobra cada uno, con los viáticos')}` },
  { t: 'Carpas de alquiler', d: 'Cada carpa que alquilan: el precio del alquiler, el material para hacerla, el lavado y el montaje.',
    h: () => `${cuLista('alquiler', [['precio', 'Alquiler', '$'], ['extra', 'Día extra', '$'], ['costo', 'Material para hacerla', '$'], ['lavado', 'Lavado', '$'], ['pers', 'Personas para montar', 'n'], ['horas', 'Horas', 'n'], ['cant', 'Cuántas tienen', 'n']], 'Agregar carpa')}
      ${cuSimple('vida', 'Alquileres que aguanta una carpa', 'n')}` },
  { t: 'Ganancia y ahorro', d: 'Ya vienen con valores sugeridos. El precio no lleva impuestos: son exentos del IVA.',
    h: () => { const M = cuMes(), malo = CU.c.repFij + CU.c.repCol + CU.c.repCre > 100; return `${cuSimple('margen', 'Ganancia (% que se le suma al costo)', 'n', 'Hoy cobran más o menos 30 %')}
      ${cuSimple('repFij', 'De la ganancia, % a gastos fijos y deudas', 'n')}
      ${cuSimple('repCol', 'De la ganancia, % al colchón', 'n')}${cuSimple('repCre', 'De la ganancia, % a carpas nuevas', 'n', `Ganancia libre: ${cuLibre()} %`)}
      ${malo ? '<p class="cu-mal">Los tres porcentajes suman más de 100.</p>' : ''}
      ${cuSimple('proyMes', 'Trabajos en un mes normal', 'n')}
      ${M.porTrabajo ? `<p class="nota">Para pagar ${$$p(M.fijTot)} de gastos fijos y deudas, cada trabajo debería dejar unos ${$$p(M.porTrabajo)} de ganancia.</p>` : ''}
      ${cuSimple('colchonMeses', 'Meses de colchón', 'n')}${cuSimple('metaCarpas', 'Meta para carpas nuevas y máquinas', '$')}`; } },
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
    if (d.tipo) { const t = CU.c.tipos[+d.tipo]; Object.assign(CU.q, { tipo: +d.tipo, ayu: t.ayu, inst: t.inst }); }
    else if (d.entrega) { CU.q.entrega = d.entrega; delete CU.q.fuera; }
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
