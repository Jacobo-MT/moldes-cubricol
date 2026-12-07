'use strict';
// =================== Estructura: plegable de 1 punta (2×2, 3×3, 4×4) ===================
// 7-dic-2026. Todo en cm. Lo que vale es la hoja de la 6×3 (cada mitad es una 3×3):
//   cruceta de afuera 147, cruceta de adentro 145, pico 143,5 desde abajo del centro, 299 de pata a pata.
// Andrés pidió calcular a 300 EXACTOS: la 3×3 sube medio cm en cada cruceta (147,5 y 145,5).
// La 2×2 sale de la misma X: la cruceta es la diagonal de la X (mitad del lado por lo que abre la tijera).
//   Lo que abre la tijera (cabeza → deslizador) no está medido: se toma 30 → ±1 cm en la 2×2.
// La 4×4 lleva 3 medidas de cruceta: PENDIENTE hasta que Andrés diga cuál es la tercera.
// Altura: la manda la lona (módulo Carpa): la punta sube 93/300 × lado sobre la gola y la gola cae 40.
// El armado completo está en carpas-moldes/estructura/PASO-A-PASO.md.
const ES = {
  T_EXT: 147.5, T_INT: 145.5,   // 3×3 a 300 exactos
  ABRE: 30,                     // supuesto: de la cabeza al deslizador con la carpa abierta
  BAJO: 21,                     // el centro de abajo queda 21 más abajo que la esquina (hoja de la 6×3: 143,5 − 122,6)
  GOLA: 40, PATA: 237,
  tam: leerLS('esTam', 3), f: 0, juega: false, timer: 0, raf: 0, paso: leerLS('esPaso', 0), esc: null, g: null,
};
const ES_COL = { ext: '#2f56c8', int: '#2f9e5a', pata: '#e8892b', centro: '#8a4fd0', pico: '#d9232a', herr: '#14181b', gris: '#c4cbd1' };
const esR = v => Math.round(v * 2) / 2;
const n2 = v => v.toLocaleString('es-CO', { maximumFractionDigits: 2 });

// ---------- cálculos ----------
function esCalcular() {
  const L = ES.tam * 100, h = ES.ABRE;
  const ext = esR(ES.T_EXT + Math.hypot(L / 2 - 4, h) - Math.hypot(146, h));
  const int = esR(ES.T_INT + Math.hypot(L / 2 - 6, h) - Math.hypot(144, h));
  const H = 93 / 300 * L;                       // la punta sobre la gola (lona del módulo Carpa)
  const pico = esR(H + ES.BAJO);
  const g = { L, ext, int, H, pico, pend: ES.tam === 4, exacta: ES.tam === 3 };
  g.tubos = [
    { k: 'ext', nombre: 'Cruceta de afuera', cant: 16, largo: ext, nota: '4 lados × 2 X × 2 tubos' },
    { k: 'int', nombre: 'Cruceta de adentro', cant: 8, largo: int, nota: '4 X de la mitad de cada lado al centro' },
    { k: 'pico', nombre: 'Tubo del pico', cant: 1, largo: pico, nota: 'con el plástico soldado arriba; no va atornillado', aprox: true },
    { k: 'centro', nombre: 'Tubo del centro', cant: 1, largo: 40, nota: 'con resorte por dentro; platinas abajo', aprox: true },
    { k: 'pata', nombre: 'Pata grande + mini pata', cant: 4, largo: null, nota: 'el alto lo pide el cliente' },
    { k: 'pata', nombre: 'Deslizador', cant: 4, largo: 5, nota: 'con plástico transparente por dentro', aprox: true },
  ];
  g.herraje = [
    ['Tornillos grandes', 21, 'centro de las 12 X (8 de afuera y 4 de adentro), 8 uniones con la platina en L y 1 del resorte'],
    ['Tornillos pequeños', 32, '16 en las patas (arriba y deslizador), 8 al otro lado de las L y 8 en el centro'],
    ['Tuercas', 53, 'una por tornillo'],
    ['Arandelas gruesas plateadas', 16, '2 en el centro de cada X de afuera'],
    ['Arandelas doradas pequeñas', 52, 'una entre tubo y tubo en cada unión; 2 en las uniones con L'],
    ['Platinas en L', 8, '2 por lado, arriba y abajo de la unión del medio'],
    ['Platinas del centro', 8, '4 en el tubo de 40 (abajo) y 4 en la pieza de arriba'],
    ['Platina semirredonda de pata', 4, 'arriba de cada pata'],
    ['Platina de pie rectangular', 4, 'soldada abajo de cada mini pata'],
    ['Pines en V', 8, '2 por pata: arriba sujeta, abajo da el alto'],
    ['Tapones de cruceta', 48, 'las 2 puntas de los 24 tubos'],
    ['Tapones de pata', 4, 'solo arriba'],
    ['Resorte', 1, 'dentro del tubo de 40'],
  ];
  return g;
}

// ---------- modelo 3D: tubos como segmentos, uniones como puntos ----------
function esModelo(g) {
  const L = g.L, ZE = ES.PATA, ZB = ZE - ES.ABRE, C = [L / 2, L / 2];
  const zcb = ZE - ES.BAJO, zct = zcb + ES.ABRE, punta = ZE + g.H;
  const T = [], P = [];
  const tubo = (k, a, b, w, extra = {}) => T.push({ k, a, b, w, ...extra });
  const esq = [[0, 0], [L, 0], [L, L], [0, L]];
  esq.forEach(([x, y]) => {
    tubo('pata', [x, y, 60], [x, y, ZE + 3], 5, { parte: 'grande' });
    tubo('pata', [x, y, 0], [x, y, 75], 3.6, { parte: 'mini' });
    tubo('pata', [x, y, ZB - 3], [x, y, ZB + 3], 8, { parte: 'desl' });
    P.push({ k: 'pata', p: [x, y, ZE], r: 4, parte: 'platina' }, { k: 'pata', p: [x, y, 0], r: 6, parte: 'pie' });
  });
  for (let i = 0; i < 4; i++) {
    const A = esq[i], B = esq[(i + 1) % 4], M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    [[A, M], [M, B]].forEach(([u, v], j) => {
      tubo('ext', [...u, ZE], [...v, ZB], 3, { lado: i, x: j });
      tubo('ext', [...u, ZB], [...v, ZE], 3, { lado: i, x: j });
      P.push({ k: 'ext', p: [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (ZE + ZB) / 2], r: 3.4, parte: 'medio' });
    });
    tubo('int', [...M, ZE], [...C, zcb], 3, { lado: i });
    tubo('int', [...M, ZB], [...C, zct], 3, { lado: i });
    P.push({ k: 'int', p: [(M[0] + C[0]) / 2, (M[1] + C[1]) / 2, (ZE + ZB + zcb + zct) / 4], r: 3.4, parte: 'medio' });
    P.push({ k: 'herr', p: [...M, ZE], r: 3.6, parte: 'L' }, { k: 'herr', p: [...M, ZB], r: 3.6, parte: 'L' });
  }
  tubo('centro', [...C, zcb - 2], [...C, zcb + 40], 6, { parte: '40' });
  tubo('centro', [...C, zct - 3.5], [...C, zct + 3.5], 9, { parte: 'arriba' });
  tubo('pico', [...C, zcb + 6], [...C, punta], 2.6);
  P.push({ k: 'pico', p: [...C, punta], r: 7, parte: 'plastico' });
  return { T, P, ZE, ZB, zcb, zct, punta, C };
}

const esHex = (h, k) => { const n = parseInt(h.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.round(Math.min(255, v * k))); return `rgb(${c.join(',')})`; };
// o.res: tipos resaltados (los demás en gris) · o.solo: tipos que se ven · o.abre: 0 cerrada → 1 abierta · o.textos
function es3D(g, a, o = {}) {
  const m = esModelo(g), L = g.L, e = o.e !== undefined ? o.e : 0.42;
  const ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e);
  const ab = o.abre === undefined ? 1 : o.abre;
  // cerrar: todo se junta hacia el centro de la planta (como cuando se pliega)
  const fx = 0.18 + 0.82 * ab;
  const pr = ([x, y, z]) => {
    const X = (x - L / 2) * fx, Y = (y - L / 2) * fx;
    const xr = X * ca - Y * sa, d = X * sa + Y * ca;
    return [xr, -(z - 170) * ce + d * se, d * ce + (z - 170) * se * .2];
  };
  const ver = k => !o.solo || o.solo.includes(k);
  const col = k => !o.res || o.res.includes(k) ? ES_COL[k] : ES_COL.gris;
  const el = [];
  m.T.filter(t => ver(t.k)).forEach(t => {
    const A = pr(t.a), B = pr(t.b), c = col(t.k), w = t.w * (o.res && !o.res.includes(t.k) ? .7 : 1);
    el.push({ d: (A[2] + B[2]) / 2, s: `<line x1="${A[0].toFixed(1)}" y1="${A[1].toFixed(1)}" x2="${B[0].toFixed(1)}" y2="${B[1].toFixed(1)}" stroke="#14181b" stroke-width="${(w + 1.6).toFixed(1)}" stroke-linecap="round"/><line x1="${A[0].toFixed(1)}" y1="${A[1].toFixed(1)}" x2="${B[0].toFixed(1)}" y2="${B[1].toFixed(1)}" stroke="${c}" stroke-width="${w.toFixed(1)}" stroke-linecap="round"/>` });
  });
  m.P.filter(p => ver(p.k) || (p.k === 'herr' && (!o.solo || o.solo.includes('ext')))).forEach(p => {
    const Q = pr(p.p), c = p.k === 'herr' ? (o.res && !o.res.includes('herr') ? '#8d969d' : '#14181b') : col(p.k);
    el.push({ d: Q[2] + .5, s: `<circle cx="${Q[0].toFixed(1)}" cy="${Q[1].toFixed(1)}" r="${p.r}" fill="${c}" stroke="#fff" stroke-width="1.2"/>` });
  });
  el.sort((A, B) => B.d - A.d);
  const R = 300 * 0.75 + 30, top = -(m.punta + 25 - 170) * ce - R * se, bot = 170 * ce + R * se + 20;
  let s = `<svg viewBox="${-R - 20} ${top.toFixed(0)} ${2 * R + 40} ${(bot - top).toFixed(0)}" role="img" aria-label="Estructura en 3D">`;
  s += `<ellipse cx="0" cy="${(170 * ce).toFixed(0)}" rx="${(L * .62 * fx + 40).toFixed(0)}" ry="${((L * .62 * fx + 40) * se).toFixed(0)}" fill="#14181b" opacity=".07"/>`;
  s += el.map(x => x.s).join('');
  (o.textos || []).forEach(([p, t, c]) => { const q = pr(p); s += `<text x="${q[0].toFixed(1)}" y="${q[1].toFixed(1)}" font-size="22" text-anchor="middle" fill="${c || '#14181b'}" stroke="#fff" stroke-width="5" paint-order="stroke">${t}</text>`; });
  return s + '</svg>';
}

// ---------- dibujos de detalle ----------
// un tubo cortado, con los huecos de las puntas y el del medio
function esTubo(g, t) {
  const W = 340, x0 = 20, x1 = 320, y = 60, c = ES_COL[t.k];
  const medio = t.k === 'ext' || t.k === 'int';
  let s = `<svg viewBox="0 0 ${W} 130" role="img" aria-label="${t.nombre}">`;
  s += `<rect x="${x0}" y="${y - 9}" width="${x1 - x0}" height="18" rx="3" fill="${c}" stroke="#14181b" stroke-width="1.5"/>`;
  s += `<rect x="${x0 - 5}" y="${y - 10}" width="6" height="20" rx="2" fill="#14181b"/><rect x="${x1 - 1}" y="${y - 10}" width="6" height="20" rx="2" fill="#14181b"/>`;
  [x0 + 10, x1 - 10].forEach(x => { s += `<circle cx="${x}" cy="${y}" r="4" fill="#fff" stroke="#14181b"/>`; });
  if (medio) s += `<circle cx="${(x0 + x1) / 2}" cy="${y}" r="5.5" fill="#fff" stroke="#d9232a" stroke-width="2"/>`;
  s += `<line x1="${x0}" y1="${y + 26}" x2="${x1}" y2="${y + 26}" stroke="#d9232a" stroke-width="2"/><line x1="${x0}" y1="${y + 20}" x2="${x0}" y2="${y + 32}" stroke="#d9232a" stroke-width="2"/><line x1="${x1}" y1="${y + 20}" x2="${x1}" y2="${y + 32}" stroke="#d9232a" stroke-width="2"/>`;
  s += `<text x="${(x0 + x1) / 2}" y="${y + 50}" font-size="20" text-anchor="middle" fill="#d9232a">${t.largo ? n1(t.largo) : '—'} cm</text>`;
  if (medio) s += `<text x="${(x0 + x1) / 2}" y="${y - 18}" font-size="13" text-anchor="middle" fill="#14181b">hueco del medio a ${n2(t.largo / 2)}</text>`;
  s += `<text x="${x0}" y="${y - 18}" font-size="12" fill="#5b656c">tapón</text><text x="${x1}" y="${y - 18}" font-size="12" text-anchor="end" fill="#5b656c">tapón</text>`;
  return s + '</svg>';
}
// orden de una unión: tornillo, tubo, arandela, tubo, arandela, platina, tuerca
function esUnion(u, capas, titulo) {
  const n = capas.length, W = 340, paso = 260 / n;
  let s = `<svg viewBox="0 0 ${W} 170" role="img" aria-label="${titulo}">`;
  const tx = 40 + (1 - u) * 230;
  s += `<rect x="${tx - 26}" y="72" width="${n * paso + 30}" height="10" rx="3" fill="#8d969d" stroke="#14181b"/><rect x="${tx - 34}" y="62" width="10" height="30" rx="2" fill="#5b656c" stroke="#14181b"/>`;
  capas.forEach(([t, c, gr], i) => {
    const x = 40 + i * paso + paso / 2, ok = u > (i + 1) / (n + 1);
    s += `<g opacity="${ok ? 1 : .25}"><rect x="${x - gr / 2}" y="${t === 'tubo' ? 48 : 58}" width="${gr}" height="${t === 'tubo' ? 58 : 38}" rx="2" fill="${c}" stroke="#14181b"/></g>`;
    s += `<text x="${x}" y="${i % 2 ? 140 : 125}" font-size="13" text-anchor="middle" fill="#14181b">${t}</text>`;
  });
  s += `<text x="170" y="24" font-size="15" text-anchor="middle" fill="#14181b">${titulo}</text>`;
  return s + '</svg>';
}
// la pata por dentro: mini pata, pines en V y los 3 huequitos del alto
function esPata(u) {
  const sube = 60 * Math.min(1, u * 1.3);
  let s = `<svg viewBox="0 0 340 300" role="img" aria-label="La pata por dentro">`;
  s += `<rect x="150" y="20" width="40" height="190" rx="3" fill="${ES_COL.pata}" stroke="#14181b" stroke-width="1.5"/>`;
  s += `<path d="M140 20 h60 a12 12 0 0 1 -12 -10 h-36 z" fill="#14181b"/><circle cx="214" cy="26" r="9" fill="#d6dbe0" stroke="#14181b"/><circle cx="214" cy="26" r="3" fill="#fff"/>`;
  s += `<text x="232" y="30" font-size="12" fill="#14181b">platina con hueco</text>`;
  [90, 120, 150].forEach((y, i) => { s += `<circle cx="170" cy="${y}" r="4" fill="#fff" stroke="#14181b"/><text x="196" y="${y + 4}" font-size="12" fill="#14181b">${i === 0 ? '3 huequitos: el alto' : ''}</text>`; });
  const y0 = 150 - sube;
  s += `<rect x="158" y="${y0}" width="24" height="${280 - y0 - 20}" rx="2" fill="#f6c48f" stroke="#14181b"/>`;
  s += `<path d="M162 ${y0 + 10} l8 12 l8 -12" fill="none" stroke="#d9232a" stroke-width="2.5"/><circle cx="170" cy="${y0 + 8}" r="3.5" fill="#d9232a"/>`;
  s += `<rect x="140" y="262" width="60" height="10" rx="2" fill="#5b656c" stroke="#14181b"/><text x="208" y="271" font-size="12" fill="#14181b">platina de pie soldada</text>`;
  s += `<text x="70" y="${y0 + 14}" font-size="12" text-anchor="middle" fill="#d9232a">pin en V</text><text x="70" y="250" font-size="12" text-anchor="middle" fill="#14181b">mini pata</text>`;
  return s + '</svg>';
}

// ---------- láminas ----------
const esTam = () => `<div class="tamanos es-tam">${[2, 3, 4].map(t => `<button data-es-tam="${t}" class="${ES.tam === t ? 'activo' : ''}"><b>${t}×${t}</b><span>${t === 4 ? 'pendiente' : 'metros'}</span></button>`).join('')}</div>`;
const esL = (k, t) => `<b style="color:${ES_COL[k]}">${t}</b>`;
const ES_ESC = {
  inicio: g => ({ titulo: 'La estructura', arriba: esTam() + (g.pend ? `<p class="aviso">La 4×4 lleva <b>3 medidas</b> de cruceta: falta la tercera. Mientras, se ve el esqueleto, pero sin medidas de corte.</p>` : ''), cuadros: [
    { t: `Plegable de <b>1 punta</b>, ${g.L / 100}×${g.L / 100}: 4 patas, 2 X por lado y 4 X hacia el centro.`, anim: { dur: 8000, f: u => es3D(g, -0.6 + u * 6.283) } },
    { t: `Así se pliega: todas las X se juntan hacia el centro.`, anim: { dur: 4500, f: u => es3D(g, 0.5, { abre: 1 - Math.sin(u * Math.PI) * .85 }) } },
    { t: `${esL('ext', 'Afuera')}: <b>16 tubos</b>, el contorno. ${esL('int', 'Adentro')}: <b>8 tubos</b>, al centro.`, svg: () => es3D(g, 0.5, { res: ['ext', 'int'] }) },
    { t: `La punta queda a <b>${n1(ES.PATA + g.H)}</b> del piso con patas de ${ES.PATA}: sube <b>${n1(g.H)}</b> sobre la gola (lona del módulo Carpa).`, svg: () => es3D(g, 0.5, { res: ['pico', 'centro'], textos: [[[g.L / 2, g.L / 2, ES.PATA + g.H + 22], `+${n1(g.H)}`, ES_COL.pico]] }) },
  ] }),
  cortes: g => ({ titulo: 'Cortes de tubo', arriba: esTam() + (g.pend
    ? `<p class="aviso">4×4: pendiente. Falta la tercera medida de cruceta.</p>`
    : `<div class="es-lista">${g.tubos.map(t => `<div><i style="background:${ES_COL[t.k]}"></i><span><b>${t.cant} ×</b> ${t.nombre}<small>${t.nota}</small></span><em>${t.largo ? (t.aprox ? '≈ ' : '') + n1(t.largo) : 'a pedido'}</em></div>`).join('')}</div>
      <p class="guia">${g.exacta ? 'La 3×3 sale de la hoja de la 6×3 (147 y 145 a 299), llevada a <b>300 exactos</b>.' : `La 2×2 sale de la misma X de la 3×3, más corta. Puede variar <b>±1 cm</b> hasta medir cuánto abre la tijera (de la cabeza al deslizador).`} El pico sale de la lona: lo que sube la punta + ${ES.BAJO}.</p>`), cuadros: g.pend ? [
    { t: `La 4×4 queda pendiente.`, svg: () => es3D(g, 0.5) },
  ] : [
    { t: `${esL('ext', `16 tubos de ${n1(g.ext)}`)}: las crucetas de afuera.`, svg: () => es3D(g, 0.5, { res: ['ext'] }) },
    { t: `Hueco en cada punta y uno <b>en la mitad</b> (${n2(g.ext / 2)}), donde se cruzan.`, svg: () => esTubo(g, g.tubos[0]) },
    { t: `${esL('int', `8 tubos de ${n1(g.int)}`)}: las crucetas de adentro, de la mitad de cada lado al centro.`, svg: () => es3D(g, 0.5, { res: ['int'] }) },
    { t: `Igual: hueco en las puntas y en la mitad (${n2(g.int / 2)}).`, svg: () => esTubo(g, g.tubos[1]) },
    { t: `${esL('pico', `Pico ≈ ${n1(g.pico)}`)} con su plástico. ${esL('centro', 'Tubo de ≈40')} con resorte.`, svg: () => es3D(g, 0.9, { res: ['pico', 'centro'], e: .25 }) },
    { t: `${esL('pata', '4 patas')} con su mini pata y <b>4 deslizadores</b> de ≈5.`, svg: () => es3D(g, 0.5, { res: ['pata'] }) },
  ] }),
  piezas: g => ({ titulo: 'Tornillos y piezas', arriba: `<div class="es-lista">${g.herraje.map(([n, c, d]) => `<div><i style="background:#14181b"></i><span><b>${c} ×</b> ${n}<small>${d}</small></span></div>`).join('')}</div>
    <p class="guia">Contado de lo que dictó el taller: revisar contra una carpa armada.</p>`, cuadros: [
    { t: `Tornillo <b>grande</b>: centro de las X, uniones con la L y el resorte. El resto, <b>pequeño</b>.`, svg: () => es3D(g, 0.5, { res: ['herr', 'ext', 'int'] }) },
    { t: `Centro de las X de afuera: <b>2 arandelas gruesas</b> plateadas.`, anim: { dur: 3500, f: u => esUnion(u, [['tubo', ES_COL.ext, 14], ['gruesa', '#c9ced3', 7], ['gruesa', '#c9ced3', 7], ['tubo', ES_COL.ext, 14], ['tuerca', '#5b656c', 10]], 'Centro de una X de afuera') } },
    { t: `Unión con la L: tornillo, tubo, arandela, tubo, arandela, <b>platina</b> y tuerca.`, anim: { dur: 4500, f: u => esUnion(u, [['tubo', ES_COL.ext, 14], ['arandela', '#e0b84a', 5], ['tubo', ES_COL.ext, 14], ['arandela', '#e0b84a', 5], ['platina', '#14181b', 6], ['tuerca', '#5b656c', 10]], 'Mitad del lado (arriba y abajo)') } },
  ] }),
  armar: g => ({ titulo: 'Armar', cuadros: [
    { t: `1. Cortar todos los tubos y abrir los huecos de cada tornillo.`, svg: () => esTubo(g, g.tubos[0]) },
    { t: `2. A pintura. 3. Al volver, <b>lijar por dentro</b> (excesos y esquirlas) y poner los <b>tapones negros</b>.`, svg: () => esTubo(g, g.tubos[1]) },
    { t: `4. Armar las X: las <b>pequeñas con las pequeñas</b> y las <b>grandes con las grandes</b>.`, anim: { dur: 3500, f: u => esUnion(u, [['tubo', ES_COL.ext, 14], ['gruesa', '#c9ced3', 7], ['gruesa', '#c9ced3', 7], ['tubo', ES_COL.ext, 14], ['tuerca', '#5b656c', 10]], 'Centro de la X') } },
    { t: `5. Patas: mini pata adentro, <b>pin de arriba</b> sujeta, <b>pin de abajo</b> da el alto (3 huequitos según el cliente).`, anim: { dur: 4000, f: u => esPata(u) } },
    { t: `6. <b>Deslizador</b>: tubito de ≈5 con plástico transparente, en la pata, atornillado abajo de las X.`, svg: () => es3D(g, 0.5, { res: ['pata'], solo: ['pata', 'ext'] }) },
    { t: `7. X de afuera a las patas: el de adelante por adelante, el de atrás por atrás, <b>tornillos hacia adentro</b>, el que sobresale <b>siempre del mismo lado</b>.`, anim: { dur: 5000, f: u => es3D(g, -0.4 + u * 1.2, { solo: ['pata', 'ext'], res: ['ext'] }) } },
    { t: `8. X de adentro: en la mitad de cada lado, <b>platina en L</b> arriba y abajo. Desde adentro, la de adentro <b>a la derecha</b>.`, anim: { dur: 5000, f: u => es3D(g, 0.2 + u * .9, { solo: ['pata', 'ext', 'int'], res: ['int', 'herr'] }) } },
    { t: `9. Centro: los 4 de abajo al <b>tubo de 40</b> (platina a la <b>izquierda</b>); los 4 de arriba a la pieza de arriba (platina a la <b>derecha</b>).`, svg: () => es3D(g, 0.9, { res: ['centro', 'int'], e: .3 }) },
    { t: `10. Resorte dentro del tubo de 40 y un tornillo con tuerca por uno de sus huecos.`, svg: () => es3D(g, 0.9, { res: ['centro'], e: .3 }) },
    { t: `11. El <b>pico</b> con su plástico soldado entra por el hueco del centro. No se atornilla: se puede sacar.`, anim: { dur: 4000, f: u => es3D(g, 0.9, { res: ['pico'], e: .3 }) } },
    { t: `12. Pulidora: cortar los tornillos largos (centro de cada X y el del resorte).`, anim: { dur: 7000, f: u => es3D(g, 0.9 + u * 6.283) } },
  ] }),
  final: g => ({ titulo: 'Listo', cuadros: [
    { t: g.pend ? `4×4: pendiente la tercera medida.` : `${g.L / 100}×${g.L / 100}: <b>16 de ${n1(g.ext)}</b>, <b>8 de ${n1(g.int)}</b> y el pico de <b>≈${n1(g.pico)}</b>.`, anim: { dur: 7000, f: u => es3D(g, 0.5 + u * 6.283) } },
  ], abajo: g.pend ? '' : `<button class="cta verde" id="esCompartir">Enviar cortes por WhatsApp</button>` }),
};
const ES_PASOS = [['inicio', 'Estructura'], ['cortes', 'Cortes'], ['piezas', 'Tornillos'], ['armar', 'Armar'], ['final', 'Listo']];

function esTexto(g) {
  let t = `*ESTRUCTURA PLEGABLE ${g.L / 100}×${g.L / 100}* (1 punta)\n*Cortes de tubo:*\n`;
  g.tubos.forEach(x => { t += `\n${x.cant} × ${x.nombre}: ${x.largo ? (x.aprox ? '≈' : '') + n1(x.largo) : 'a pedido'}`; });
  t += `\n\nCrucetas: hueco en cada punta y en la mitad.\n\n*Tornillería:*\n`;
  g.herraje.forEach(([n, c]) => { t += `\n${c} × ${n}`; });
  return t;
}

// =================== reproductor (igual que el bolsito) ===================
function esParar() { clearTimeout(ES.timer); cancelAnimationFrame(ES.raf); }
function esCuadro(j) {
  esParar();
  const esc = ES.esc, n = esc.cuadros.length;
  ES.f = Math.max(0, Math.min(n - 1, j));
  const cu = esc.cuadros[ES.f], caja = $('#esSvg');
  caja.classList.toggle('alto', !!cu.alto);
  $('#esTxt').innerHTML = cu.t;
  $('#esDots').innerHTML = esc.cuadros.map((_, k) => `<button data-f="${k}" aria-label="Cuadro ${k + 1}" ${k === ES.f ? 'aria-current="true"' : ''}></button>`).join('');
  $('#esPlay').textContent = ES.juega ? '❚❚' : '▶';
  const sigue = ms => { if (ES.juega) ES.timer = setTimeout(() => { if (ES.f < n - 1) esCuadro(ES.f + 1); else { ES.juega = false; $('#esPlay').textContent = '▶'; } }, ms); };
  if (cu.anim) {
    const t0 = performance.now();
    const paso = now => { const u = Math.min(1, (now - t0) / cu.anim.dur); caja.innerHTML = cu.anim.f(u); if (u < 1) ES.raf = requestAnimationFrame(paso); else sigue(1500); };
    ES.raf = requestAnimationFrame(paso);
  } else { caja.innerHTML = cu.svg(); sigue(4200); }
}
function pintarEstructura() {
  esParar();
  const g = ES.g = esCalcular();
  ES.paso = Math.min(Math.max(0, ES.paso), ES_PASOS.length - 1);
  const i = ES.paso, [id] = ES_PASOS[i];
  $('#pillCarpa').textContent = `Estructura ${ES.tam}×${ES.tam}`;
  $('#esPasos').innerHTML = ES_PASOS.map(([k, t], j) => `<button data-paso="${j}" ${j === i ? 'aria-current="step"' : ''}><span>${j + 1}</span>${t}</button>`).join('');
  const esc = ES.esc = ES_ESC[id](g);
  $('#esCuerpo').innerHTML = `<h1>${esc.titulo}</h1>${esc.arriba || ''}
    <div class="co-lamina">
      <div class="co-svg" id="esSvg"></div>
      <p class="co-frase" id="esTxt" aria-live="polite"></p>
      <div class="co-ctrl">
        <button class="co-b" id="esAnt" aria-label="Cuadro anterior">◀</button>
        <div class="co-dots" id="esDots"></div>
        <button class="co-b" id="esPlay" aria-label="Reproducir o pausar"></button>
        <button class="co-b" id="esProx" aria-label="Cuadro siguiente">▶</button>
      </div>
    </div>
    <div class="gl-leyenda">
      ${[['ext', 'Cruceta de afuera'], ['int', 'Cruceta de adentro'], ['pata', 'Patas'], ['centro', 'Centro'], ['pico', 'Pico']].map(([k, t]) => `<span><i style="background:${ES_COL[k]}"></i>${t}</span>`).join('')}
    </div>${esc.abajo || ''}`;
  $('#esAtras').hidden = i === 0;
  $('#esSig').hidden = i === ES_PASOS.length - 1;
  $('#esSig').textContent = `Siguiente: ${ES_PASOS[i + 1] ? ES_PASOS[i + 1][1] : ''} →`;
  const chip = $('#esPasos [aria-current]'); if (chip) chip.scrollIntoView({ block: 'nearest', inline: 'center' });
  guardarLS('esPaso', i);
  ES.juega = false;
  esCuadro(0);
}
function esIr(j) { ES.paso = j; pintarEstructura(); window.scrollTo(0, 0); }

$('#v-estructura').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.esTam) { ES.tam = +b.dataset.esTam; guardarLS('esTam', ES.tam); const y = window.scrollY; pintarEstructura(); window.scrollTo(0, y); return; }
  if (b.dataset.paso) return esIr(+b.dataset.paso);
  if (b.id === 'esAtras') return esIr(ES.paso - 1);
  if (b.id === 'esSig') return esIr(ES.paso + 1);
  if (b.dataset.f) { ES.juega = false; return esCuadro(+b.dataset.f); }
  if (b.id === 'esAnt') { ES.juega = false; return esCuadro(ES.f - 1); }
  if (b.id === 'esProx') { ES.juega = false; return esCuadro(ES.f + 1); }
  if (b.id === 'esPlay') { ES.juega = !ES.juega; if (ES.juega && ES.f === ES.esc.cuadros.length - 1) return esCuadro(0); return esCuadro(ES.f); }
  if (b.id === 'esCompartir') {
    const t = esTexto(ES.g);
    if (navigator.share) { try { await navigator.share({ text: t }); return; } catch (err) { if (err.name === 'AbortError') return; } }
    location.href = 'https://wa.me/?text=' + encodeURIComponent(t);
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) esParar(); });
