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
  tam: leerLS('esTam', 3), f: 0, juega: false, timer: 0, raf: 0, paso: leerLS('esPaso', 0), sub: leerLS('esSub', 0), esc: null, g: null,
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
    { k: 'pata', nombre: 'Deslizador', cant: 4, largo: 5, nota: 'con plástico transparente por dentro y su platina semirredonda', aprox: true },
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
    ['Platina semirredonda del deslizador', 4, 'en cada deslizador: ahí se atornillan las X por abajo'],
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
// ---------- dibujos de detalle para el paso a paso (todo 340 de ancho) ----------
const cl = (u, a, b) => Math.max(0, Math.min(1, (u - a) / (b - a)));
const lp = (a, b, u) => a + (b - a) * u;
const eT = (x, y, t, o = {}) => `<text x="${x}" y="${y}" font-size="${o.fs || 13}" text-anchor="${o.a || 'middle'}" fill="${o.c || '#14181b'}"${o.b ? ' font-weight="800"' : ''} stroke="#fff" stroke-width="3.5" paint-order="stroke">${t}</text>`;
const eF = (x1, y1, x2, y2, c = '#d9232a') => {
  const a = Math.atan2(y2 - y1, x2 - x1), p = (d, s) => `${(x2 - 9 * Math.cos(a + s * d)).toFixed(1)},${(y2 - 9 * Math.sin(a + s * d)).toFixed(1)}`;
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="2.2"/><polygon points="${x2},${y2} ${p(.45, 1)} ${p(.45, -1)}" fill="${c}"/>`;
};
const eS = (h, body, lab) => `<svg viewBox="0 0 340 ${h}" role="img" aria-label="${lab}">${body}</svg>`;
// cabeza de tornillo vista de frente (hexágono) · grande o pequeño
const eCab = (x, y, gr, op = 1) => { const r = gr ? 8 : 5.5; return `<polygon points="${[0, 1, 2, 3, 4, 5].map(i => `${(x + r * Math.cos(i * Math.PI / 3)).toFixed(1)},${(y + r * Math.sin(i * Math.PI / 3)).toFixed(1)}`).join(' ')}" fill="#8d969d" stroke="#14181b" stroke-width="1.2" opacity="${op}"/>`; };
// tubo girado alrededor de su centro
const eTubo = (cx, cy, largo, ang, col, o = {}) => `<g transform="rotate(${ang.toFixed(2)} ${cx} ${cy})"${o.op !== undefined ? ` opacity="${o.op}"` : ''}><rect x="${cx - largo / 2}" y="${cy - 7}" width="${largo}" height="14" rx="2" fill="${col}" stroke="#14181b" stroke-width="1.3"/>${o.tap ? `<rect x="${cx - largo / 2 - 4}" y="${cy - 8}" width="5" height="16" rx="1.5" fill="#14181b"/><rect x="${cx + largo / 2 - 1}" y="${cy - 8}" width="5" height="16" rx="1.5" fill="#14181b"/>` : ''}${o.huecos !== false ? `<circle cx="${cx - largo / 2 + 8}" cy="${cy}" r="3" fill="#fff" stroke="#14181b"/><circle cx="${cx + largo / 2 - 8}" cy="${cy}" r="3" fill="#fff" stroke="#14181b"/>` : ''}</g>`;

// 1. cortar: la sierra corta, se mide y se abren los huecos
function esCorte(g, u, k) {
  const largo = k === 'ext' ? g.ext : g.int, x0 = 20, x1 = 300, y = 95, c = ES_COL[k];
  const baja = cl(u, 0, .3), cae = cl(u, .3, .5);
  let s = `<rect x="${x1}" y="${y - 9 + cae * 80}" width="34" height="18" rx="2" fill="#c9ced3" stroke="#14181b" opacity="${1 - cae}"/>`;
  s += `<rect x="${x0}" y="${y - 9}" width="${x1 - x0}" height="18" rx="2" fill="${u > .5 ? c : '#c9ced3'}" stroke="#14181b" stroke-width="1.4"/>`;
  if (u < .55) s += `<g transform="rotate(${(u * 2000).toFixed(0)} ${x1} ${lp(25, y, baja)})"><circle cx="${x1}" cy="${lp(25, y, baja)}" r="26" fill="#dfe3e6" stroke="#14181b" stroke-dasharray="4 3"/><circle cx="${x1}" cy="${lp(25, y, baja)}" r="6" fill="#14181b"/></g>`;
  if (u > .45) s += `<rect x="${x0}" y="${y + 18}" width="${x1 - x0}" height="12" fill="#f2c230" stroke="#14181b" stroke-width=".8"/>${eT((x0 + x1) / 2, y + 50, `${n1(largo)} cm`, { fs: 20, c: '#d9232a', b: 1 })}`;
  if (u > .62) s += [x0 + 9, x1 - 9].map(x => `<circle cx="${x}" cy="${y}" r="4" fill="#fff" stroke="#14181b"/>`).join('') + eT(x0 + 9, y - 18, 'hueco', { fs: 12 }) + eT(x1 - 9, y - 18, 'hueco', { fs: 12 });
  if (u > .78) s += `<circle cx="${(x0 + x1) / 2}" cy="${y}" r="5.5" fill="#fff" stroke="#d9232a" stroke-width="2.4"/>` + eT((x0 + x1) / 2, y - 18, `mitad: ${n2(largo / 2)}`, { fs: 13, c: '#d9232a', b: 1 });
  return eS(170, s, 'Cortar el tubo');
}
// lo demás que se corta
function esOtros(g) {
  let s = '';
  const fila = (y, w, col, t, med) => `<rect x="20" y="${y}" width="${w}" height="14" rx="2" fill="${col}" stroke="#14181b"/>` + eT(30 + w, y + 11, `${t}`, { a: 'start', fs: 13 }) + eT(325, y + 11, med, { a: 'end', fs: 15, c: '#d9232a', b: 1 });
  s += fila(20, 150, ES_COL.pico, 'pico (+ plástico)', `≈${n1(g.pico)}`);
  s += `<ellipse cx="20" cy="27" rx="5" ry="12" fill="#14181b"/>`;
  s += fila(55, 60, ES_COL.centro, 'tubo del centro', '≈40');
  s += fila(90, 18, ES_COL.pata, '4 deslizadores', '≈5');
  s += fila(125, 170, ES_COL.pata, '4 patas + mini pata', 'a pedido');
  return eS(160, s, 'Otros tubos');
}
// 2. pintura
function esPintura(u) {
  let s = '';
  for (let i = 0; i < 6; i++) {
    const y = 30 + i * 24, f = cl(u, i * .08, i * .08 + .45), w = 230;
    s += `<rect x="20" y="${y}" width="${w}" height="14" rx="2" fill="#c9ced3" stroke="#14181b"/><rect x="20" y="${y}" width="${(w * f).toFixed(1)}" height="14" rx="2" fill="#3b434a"/>`;
  }
  s += `<path d="M300 70 h26 v14 h-10 l-4 26 h-10 l4 -26 h-6z" fill="#5b656c" stroke="#14181b"/>`;
  for (let i = 0; i < 14; i++) { const t = (u * 7 + i / 14) % 1; s += `<circle cx="${(296 - t * 50).toFixed(1)}" cy="${(77 + Math.sin(i * 7) * 22 * t).toFixed(1)}" r="1.8" fill="#3b434a" opacity="${1 - t}"/>`; }
  s += eT(170, 190, 'ya cortados y con los huecos abiertos', { fs: 13 });
  return eS(205, s, 'Pintura');
}
// 3. lijar por dentro
function esLija(u) {
  let s = `<rect x="30" y="60" width="250" height="12" fill="#3b434a"/><rect x="30" y="128" width="250" height="12" fill="#3b434a"/>`;
  s += eT(150, 52, 'el tubo por dentro (cortado para ver)', { fs: 12, c: '#5b656c' });
  const x = 175 + 70 * Math.sin(u * Math.PI * 6);
  s += `<rect x="${x.toFixed(1)}" y="78" width="120" height="44" rx="6" fill="#c8a46a" stroke="#14181b"/><rect x="${(x + 120).toFixed(1)}" y="92" width="60" height="16" rx="3" fill="#8a6a3f" stroke="#14181b"/>`;
  for (let i = 0; i < 9; i++) { const t = (u * 3 + i / 9) % 1; s += `<rect x="${(286 + (i % 3) * 8).toFixed(0)}" y="${(100 + t * 90).toFixed(1)}" width="3" height="3" fill="#3b434a" opacity="${1 - t}"/>`; }
  s += eT(300, 205, 'esquirlas y excesos', { fs: 12 }) + eT(110, 165, 'lija', { fs: 13, c: '#8a6a3f', b: 1 });
  return eS(215, s, 'Lijar por dentro');
}
// tapones: chico en las crucetas (2 puntas) y grande en la pata (solo arriba)
function esTapones(u) {
  const a = cl(u, .1, .5), b = cl(u, .5, .9);
  let s = eTubo(130, 60, 200, 0, ES_COL.ext, { huecos: false });
  s += `<g transform="translate(${lp(70, 0, a)} 0)"><rect x="230" y="52" width="10" height="16" fill="#14181b"/><rect x="238" y="49" width="6" height="22" rx="2" fill="#14181b"/></g>`;
  s += `<g transform="translate(${lp(-70, 0, a)} 0)"><rect x="20" y="52" width="10" height="16" fill="#14181b"/><rect x="16" y="49" width="6" height="22" rx="2" fill="#14181b"/></g>`;
  s += eT(130, 95, 'cruceta: tapón chico en las 2 puntas', { fs: 13 });
  s += `<rect x="150" y="${150}" width="40" height="110" fill="${ES_COL.pata}" stroke="#14181b"/>`;
  s += `<g transform="translate(0 ${lp(-60, 0, b)})"><rect x="152" y="140" width="36" height="12" fill="#14181b"/><rect x="146" y="134" width="48" height="8" rx="2" fill="#14181b"/></g>`;
  s += eT(255, 175, 'pata: tapón', { fs: 13 }) + eT(255, 192, 'más grande,', { fs: 13 }) + eT(255, 209, 'solo arriba', { fs: 13, b: 1 });
  return eS(270, s, 'Tapones');
}
// 4. armar la X: un tubo gira sobre el otro y se pone el tornillo del medio
function esX(u, k, g) {
  const largo = k === 'ext' ? g.ext : g.int, c = ES_COL[k], gira = cl(u, .1, .55);
  let s = eTubo(170, 100, 270, -14, c, { tap: true }) + eTubo(170, 100, 270, lp(-14, 14, gira), c, { tap: true });
  if (u > .6) s += eCab(170, 100, true) + eT(170, 78, 'tornillo grande', { fs: 13, b: 1 });
  s += eT(170, 165, `2 tubos de ${n1(largo)}`, { fs: 16, c, b: 1 });
  s += eT(170, 185, k === 'ext' ? 'los grandes con los grandes' : 'los pequeños con los pequeños', { fs: 13 });
  return eS(200, s, 'Armar la X');
}
// 5. pata: tubo grande, mini pata, pines, platina de arriba, pie soldado
function esPata(u, modo = 'partes') {
  let s = '';
  const X0 = 140, X1 = 180;
  // mini pata: sube y baja en el modo 'alto'
  const hu = [205, 180, 155];
  let yb = 205, pinAfuera = true;
  if (modo === 'alto') {
    const seq = [205, 180, 155, 180], k = Math.min(3, Math.floor(u * 4)), f = cl(u * 4 - k, .15, .7);
    yb = lp(seq[k], seq[Math.min(3, k + 1)], f); pinAfuera = f < .15 || f >= .7 || k === 3;
    if (u >= 1) yb = 180;
  }
  const yMini = yb - 12;
  s += `<rect x="${X0 + 7}" y="${yMini}" width="26" height="${300 - yMini}" rx="2" fill="#f6c48f" stroke="#14181b"/>`;
  s += `<rect x="${X0 - 18}" y="300" width="76" height="9" rx="2" fill="#5b656c" stroke="#14181b"/><path d="M${X0 + 2} 300 l4 -5 l4 5 l4 -5 l4 5 l4 -5 l4 5 l4 -5 l4 5" fill="none" stroke="#d9232a" stroke-width="1.5"/>`;
  s += `<rect x="${X0}" y="36" width="40" height="190" rx="2" fill="${ES_COL.pata}" stroke="#14181b" stroke-width="1.5" opacity=".92"/>`;
  hu.forEach(y => { s += `<circle cx="${X1}" cy="${y}" r="3.6" fill="#fff" stroke="#14181b"/>`; });
  // pin de abajo (V dentro de la mini pata, bolita por el huequito)
  s += `<path d="M${X0 + 12} ${yb - 10} l8 10 l8 -10" fill="none" stroke="#d9232a" stroke-width="2.5"/>`;
  s += `<circle cx="${pinAfuera ? X1 + 3 : X1 - 4}" cy="${yb}" r="4.2" fill="#d9232a" stroke="#14181b"/>`;
  // arriba: tapón y platina semirredonda con hueco
  s += `<rect x="${X0 - 3}" y="28" width="46" height="9" rx="2" fill="#14181b"/>`;
  s += `<path d="M${X1} 40 h12 a14 14 0 0 1 0 28 h-12z" fill="#d6dbe0" stroke="#14181b"/><circle cx="${X1 + 13}" cy="54" r="3.5" fill="#fff" stroke="#14181b"/>`;
  if (modo === 'arriba') {
    // el deslizador sube hasta pasar el pin de arriba, que salta y lo sostiene
    const yd = lp(250, 92, cl(u, 0, .55)), salta = u > .55;
    s = s + `<circle cx="${salta ? X1 + 3 : X1 - 4}" cy="84" r="4.2" fill="#d9232a" stroke="#14181b"/>`;
    s += `<rect x="${X0 - 6}" y="${(yd - 12).toFixed(1)}" width="52" height="24" rx="3" fill="#5b656c" stroke="#14181b" opacity=".95"/><rect x="${X0 - 2}" y="${(yd - 12).toFixed(1)}" width="44" height="24" fill="#bfe3f5" opacity=".55"/>`;
    s += eT(260, 88, salta ? 'el pin sale y lo sostiene' : 'sube el deslizador', { fs: 13, b: 1, c: '#d9232a' });
    if (u > .8) s += eT(260, 108, 'para guardar: oprime el pin', { fs: 12 });
    s += eT(70, 88, 'pin de arriba', { fs: 13, c: '#d9232a' }) + eF(100, 84, X1 - 8, 84);
  } else if (modo === 'alto') {
    s += eT(265, 182, '3 huequitos:', { fs: 13, b: 1 }) + eT(265, 199, 'el alto del cliente', { fs: 12 });
    s += eT(70, yb + 4, 'pin de abajo', { fs: 13, c: '#d9232a' }) + eF(104, yb, X0 + 8, yb);
    s += eT(265, 240, pinAfuera ? 'suelta: queda fija' : 'oprime y corre', { fs: 13, c: '#d9232a', b: 1 });
  } else {
    s += eT(196, 34, 'tapón (solo arriba)', { fs: 12, a: 'start' });
    s += eT(212, 60, 'platina con hueco', { fs: 12, a: 'start' });
    s += eT(70, 120, 'tubo grande', { fs: 13 }) + eT(70, 270, 'mini pata', { fs: 13 });
    s += eT(265, 182, '3 huequitos', { fs: 12 }) + eT(70, yb + 4, 'pin en V', { fs: 12, c: '#d9232a' });
    s += eT(225, 318, 'platina de pie soldada', { fs: 12 });
  }
  return eS(325, s, 'La pata');
}
// 6. deslizador
function esDesl(u) {
  const yd = lp(250, 120, cl(u, .1, .8));
  let s = `<rect x="150" y="30" width="40" height="290" fill="${ES_COL.pata}" stroke="#14181b"/>`;
  s += `<line x1="150" y1="${yd + 14}" x2="40" y2="${yd + 80}" stroke="#14181b" stroke-width="16"/><line x1="150" y1="${yd + 14}" x2="40" y2="${yd + 80}" stroke="${ES_COL.ext}" stroke-width="13"/>`;
  s += `<line x1="190" y1="${yd + 14}" x2="300" y2="${yd + 80}" stroke="#14181b" stroke-width="16"/><line x1="190" y1="${yd + 14}" x2="300" y2="${yd + 80}" stroke="${ES_COL.ext}" stroke-width="13"/>`;
  s += `<rect x="140" y="${yd - 18}" width="60" height="36" rx="3" fill="#5b656c" stroke="#14181b"/><rect x="146" y="${yd - 18}" width="48" height="36" fill="#bfe3f5" opacity=".7"/>`;
  s += `<path d="M140 ${yd - 4} h-6 a12 12 0 0 0 0 24 h6z" fill="#d6dbe0" stroke="#14181b"/><path d="M200 ${yd - 4} h6 a12 12 0 0 1 0 24 h-6z" fill="#d6dbe0" stroke="#14181b"/>`;
  s += eCab(134, yd + 8, false) + eCab(206, yd + 8, false);
  if (u > .5) s += eT(70, yd - 50, 'platina semirredonda', { fs: 12, c: '#d9232a', b: 1 }) + eF(80, yd - 44, 128, yd);
  s += eT(265, yd - 22, '≈5 cm', { fs: 14, b: 1 });
  s += eT(170, yd - 28, 'plástico transparente', { fs: 12, c: '#2f6f9a', b: 1 });
  s += eT(75, yd + 112 > 320 ? yd + 60 : yd + 112, 'abajo de las X', { fs: 12 });
  if (u > .85) s += eT(250, 40, 'corre por la pata', { fs: 13, c: '#d9232a', b: 1 }) + eT(250, 57, 'y deja abrir', { fs: 13, c: '#d9232a', b: 1 });
  return eS(330, s, 'El deslizador');
}
// 7. contorno: una X llega a la pata (frente y atrás)
function esContorno(u, modo = 'llega') {
  const ent = modo === 'llega' ? cl(u, 0, .7) : 1, dx = (1 - ent) * 120;
  const P = 70, yA = 60, yB = 140, xF = 320;
  let s = `<rect x="${P - 10}" y="40" width="20" height="280" fill="${ES_COL.pata}" stroke="#14181b"/>`;
  s += `<path d="M${P + 10} ${yA - 12} h8 a12 12 0 0 1 0 24 h-8z" fill="#d6dbe0" stroke="#14181b"/>`;
  s += `<rect x="${P - 16}" y="${yB - 12}" width="32" height="24" rx="3" fill="#5b656c" stroke="#14181b"/>`;
  s += `<path d="M${P + 16} ${yB - 12} h2 a12 12 0 0 1 0 24 h-2z" fill="#d6dbe0" stroke="#14181b"/>`;
  const tubo = (x1, y1, x2, y2, front) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#14181b" stroke-width="16" stroke-linecap="round" opacity="${front ? 1 : .55}"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${ES_COL.ext}" stroke-width="13" stroke-linecap="round" opacity="${front ? 1 : .5}"/>`;
  // el de atrás (sale de abajo) y el de adelante (sale de arriba)
  s += tubo(P + 20 + dx, yB, xF + dx, yA, false);
  s += tubo(P + 20 + dx, yA, xF + dx, yB, true);
  s += eCab(P + 28 + dx, yA, false) + eCab(P + 28 + dx, yB, false, .45);
  if (modo === 'llega') { s += eT(200, 30, 'platina semirredonda de la pata', { fs: 13 }); if (u > .8) s += eT(200, 185, 'abajo: la platina semirredonda del deslizador', { fs: 12 }); }
  if (modo === 'lados') {
    s += eT(230, 40, 'adelante: tornillo por adelante', { fs: 13, b: 1, c: '#d9232a' }) + eF(160, 46, P + 34, yA - 4);
    s += eT(230, 190, 'atrás: tornillo por atrás', { fs: 13, b: 1, c: '#5b656c' }) + eF(150, 184, P + 34, yB + 6, '#5b656c');
  }
  if (modo === 'adentro') {
    s += eT(200, 220, 'todos los tornillos', { fs: 15, b: 1, c: '#d9232a' }) + eT(200, 240, 'mirando hacia ADENTRO', { fs: 15, b: 1, c: '#d9232a' });
    s += eF(P + 28, yA + 14, P + 28, yA + 40) + eF(P + 28, yB + 14, P + 28, yB + 40);
  }
  return eS(modo === 'adentro' ? 255 : 205, s, 'La X a la pata');
}
// el que sobresale adelante: siempre del mismo lado, vuelta completa
function esRegla(u) {
  const C = 170, R = 95, gira = u * Math.PI * 2;
  let s = `<rect x="${C - R}" y="${130 - R}" width="${2 * R}" height="${2 * R}" fill="none" stroke="#c4cbd1" stroke-width="2" stroke-dasharray="6 5"/>`;
  [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([a, b], i) => {
    const mx = C + a * R, my = 130 + b * R, ang = [0, 90, 180, 270][i];
    s += `<g transform="rotate(${ang} ${mx} ${my})"><rect x="${mx - 70}" y="${my - 5}" width="70" height="10" fill="${ES_COL.ext}" stroke="#14181b"/><rect x="${mx}" y="${my - 1}" width="70" height="10" fill="#9cb3e3" stroke="#14181b"/>${eT(mx - 35, my - 9, 'izq. adelante', { fs: 11, c: '#d9232a', b: 1 })}</g>`;
  });
  [[C - R, 130 - R], [C + R, 130 - R], [C + R, 130 + R], [C - R, 130 + R]].forEach(([x, y]) => { s += `<rect x="${x - 8}" y="${y - 8}" width="16" height="16" fill="${ES_COL.pata}" stroke="#14181b"/>`; });
  const ox = C + 40 * Math.cos(gira), oy = 130 + 40 * Math.sin(gira);
  s += `<circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="9" fill="#14181b"/>` + eT(C, 135, 'vista de arriba', { fs: 12, c: '#5b656c' });
  return eS(260, s, 'Siempre el mismo lado');
}
// 8. la platina en L en la mitad del lado (vista de arriba)
function esPlatL(u, modo = 'pone') {
  const yL = 70, xM = 170;
  let s = `<line x1="20" y1="${yL}" x2="320" y2="${yL}" stroke="#14181b" stroke-width="16"/><line x1="20" y1="${yL}" x2="320" y2="${yL}" stroke="${ES_COL.ext}" stroke-width="13"/>`;
  s += eT(80, 50, 'X de afuera', { fs: 12 }) + eT(260, 50, 'X de afuera', { fs: 12 }) + eT(170, 40, 'unión del medio', { fs: 12, b: 1 });
  const baja = modo === 'pone' ? cl(u, 0, .5) : 1, yp = lp(-80, 0, baja);
  // L: una oreja sobre la unión y otra hacia adentro
  s += `<g transform="translate(0 ${yp})"><path d="M${xM - 14} ${yL} a14 14 0 0 1 28 0 v60 a14 14 0 0 1 -28 0 z" fill="#14181b" opacity=".9"/><path d="M${xM} ${yL + 60} h50 a14 14 0 0 1 0 28 h-50z" fill="#14181b" opacity=".9"/><circle cx="${xM}" cy="${yL}" r="4" fill="#fff"/><circle cx="${xM + 50}" cy="${yL + 74}" r="4" fill="#fff"/></g>`;
  const llega = modo === 'pone' ? cl(u, .55, 1) : modo === 'forma' ? 0 : 1;
  if (llega > 0) {
    const x2 = xM + 50, y2 = yL + 74, xi = lp(x2 + 40, x2, llega), yi = lp(y2 + 120, y2, llega);
    s += `<line x1="${xi}" y1="${yi}" x2="${xi + 50}" y2="${yi + 150}" stroke="#14181b" stroke-width="16"/><line x1="${xi}" y1="${yi}" x2="${xi + 50}" y2="${yi + 150}" stroke="${ES_COL.int}" stroke-width="13"/>`;
    if (llega >= 1) s += eCab(x2, y2, false) + eCab(xM, yL, true);
  }
  if (modo === 'pone' && u > .9) s += eT(80, 140, 'tornillo grande', { fs: 12, b: 1 }) + eT(80, 156, 'en la unión', { fs: 12 }) + eT(280, 140, 'pequeño', { fs: 12, b: 1 }) + eT(280, 156, 'X de adentro', { fs: 12, c: ES_COL.int });
  if (modo === 'forma') s += eT(170, 245, 'medio redonda en cada lado · un huequito en cada lado', { fs: 12 }) + eT(170, 262, 'una arriba y otra abajo de la unión', { fs: 12, b: 1 });
  return eS(modo === 'forma' ? 275 : 230, s, 'Platina en L');
}
// mirando desde adentro: la X de adentro a la derecha, el tubo de afuera a la izquierda
function esDesdeAdentro(u) {
  let s = `<rect x="0" y="0" width="340" height="30" fill="#eef1fb"/>` + eT(170, 20, 'mirando desde ADENTRO de la carpa', { fs: 13, b: 1 });
  s += `<rect x="120" y="60" width="100" height="130" rx="8" fill="none" stroke="#c4cbd1" stroke-dasharray="5 4"/>`;
  s += `<rect x="128" y="70" width="34" height="110" fill="${ES_COL.ext}" stroke="#14181b"/>` + eT(118, 205, 'afuera', { fs: 13, c: ES_COL.ext, b: 1 }) + eT(118, 222, 'IZQUIERDA', { fs: 12 });
  s += `<rect x="178" y="70" width="34" height="110" fill="${ES_COL.int}" stroke="#14181b" opacity="${cl(u, 0, .4)}"/>` + eT(222, 205, 'adentro', { fs: 13, c: ES_COL.int, b: 1 }) + eT(222, 222, 'DERECHA', { fs: 12 });
  if (u > .5) s += `<rect x="216" y="85" width="14" height="80" fill="#14181b"/>` + eT(285, 120, 'platina', { fs: 12 }) + eF(300, 140, 236, 125) + eT(285, 160, 'el tornillo', { fs: 12, b: 1, c: '#d9232a' }) + eT(285, 176, 'entra por aquí', { fs: 12, b: 1, c: '#d9232a' });
  return eS(240, s, 'Desde adentro');
}
// orden de la X: el tubo derecho siempre arriba
function esOrdenX(u) {
  let s = '';
  [60, 170, 280].forEach((cx, i) => {
    const on = u > i * .25;
    s += `<g opacity="${on ? 1 : .25}">` + eTubo(cx, 100, 120, 28, '#9fd1b2') + eTubo(cx, 100, 120, -28, ES_COL.int) + eCab(cx, 100, true) + `</g>`;
  });
  s += eT(170, 185, 'el que sube a la derecha, SIEMPRE encima', { fs: 13, b: 1, c: '#d9232a' }) + eT(170, 203, '(o siempre el izquierdo: pero igual en todas)', { fs: 12 });
  return eS(215, s, 'Orden de la X');
}
// 9. centro: pieza de arriba (tubito con los bordes doblados) y tubo de 40 abajo
function esCentro(u, modo) {
  const cx = 170, yT = 70, yB0 = 120, yB1 = 290;
  let s = '';
  const arriba = modo !== 'abajo', abajo = modo !== 'doblar';
  if (arriba) {
    const d = modo === 'doblar' ? cl(u, .2, .8) : 1;
    s += `<rect x="${cx - 22}" y="${yT - 22}" width="44" height="34" fill="#a681d8" stroke="#14181b"/>`;
    s += `<path d="M${cx - 22} ${yT + 12} l${(-14 * d).toFixed(1)} ${(14 - 6 * d).toFixed(1)}" stroke="#8a4fd0" stroke-width="5" stroke-linecap="round"/><path d="M${cx + 22} ${yT + 12} l${(14 * d).toFixed(1)} ${(14 - 6 * d).toFixed(1)}" stroke="#8a4fd0" stroke-width="5" stroke-linecap="round"/>`;
    s += `<circle cx="${cx}" cy="${yT - 5}" r="6" fill="#fff" stroke="#14181b"/>`;
    if (modo === 'doblar') s += eT(cx, 25, 'tubito de ≈7', { fs: 14, b: 1 }) + eT(cx, yT + 50, 'bordes de abajo doblados hacia afuera', { fs: 12, c: '#d9232a' }) + eT(cx, yT + 66, '(solo en el de arriba)', { fs: 12 });
  }
  if (abajo) {
    s += `<rect x="${cx - 12}" y="${yB0}" width="24" height="${yB1 - yB0}" fill="${ES_COL.centro}" stroke="#14181b"/>`;
    s += `<rect x="${cx - 26}" y="${yB1 - 22}" width="52" height="22" rx="3" fill="#14181b"/>`;
    s += eT(cx + 40, (yB0 + yB1) / 2, '≈40', { fs: 15, b: 1, a: 'start' });
  }
  const tubo = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#14181b" stroke-width="15"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${ES_COL.int}" stroke-width="12"/>`;
  if (modo === 'arriba') {
    const l = cl(u, 0, .6);
    s += tubo(lp(-40, cx - 40, l), yT + lp(150, 25, l), lp(-140, cx - 140, l), yT + lp(250, 120, l)) + tubo(lp(380, cx + 40, l), yT + lp(150, 25, l), lp(480, cx + 140, l), yT + lp(250, 120, l));
    s += `<rect x="${cx - 40}" y="${yT - 2}" width="12" height="22" fill="#14181b"/><rect x="${cx + 28}" y="${yT - 2}" width="12" height="22" fill="#14181b" opacity=".35"/>`;
    if (u > .6) s += eT(cx, 22, 'platina a la DERECHA', { fs: 15, b: 1, c: '#d9232a' }) + eT(cx, 40, 'mirando cada tubo desde afuera', { fs: 12 }) + eCab(cx - 34, yT + 10, false) + eCab(cx + 34, yT + 10, false);
  }
  if (modo === 'abajo') {
    const l = cl(u, 0, .6);
    s += tubo(lp(-40, cx - 40, l), yB1 - lp(-40, 12, l), lp(-140, cx - 140, l), yB1 - lp(60, 110, l)) + tubo(lp(380, cx + 40, l), yB1 - lp(-40, 12, l), lp(480, cx + 140, l), yB1 - lp(60, 110, l));
    if (u > .6) s += eT(cx, yB1 + 30, 'platina a la IZQUIERDA', { fs: 15, b: 1, c: '#d9232a' }) + eCab(cx - 34, yB1 - 12, false) + eCab(cx + 34, yB1 - 12, false);
  }
  return eS(modo === 'doblar' ? 150 : 330, s, 'El centro');
}
// 10. resorte dentro del tubo de 40 y su tornillo
function esResorte(u) {
  const x0 = 140, x1 = 200, y0 = 40, y1 = 300;
  let s = `<rect x="${x0}" y="${y0}" width="8" height="${y1 - y0}" fill="${ES_COL.centro}"/><rect x="${x1 - 8}" y="${y0}" width="8" height="${y1 - y0}" fill="${ES_COL.centro}"/>`;
  s += eT(170, 30, 'tubo de ≈40 (cortado para ver)', { fs: 12, c: '#5b656c' });
  const cae = cl(u, 0, .35), top = lp(-150, 140, cae);
  let d = `M${x0 + 10} ${top}`; for (let i = 0; i < 12; i++) d += ` L${i % 2 ? x0 + 10 : x1 - 10} ${top + 12 + i * 12}`;
  s += `<path d="${d}" fill="none" stroke="#5b656c" stroke-width="3"/>`;
  const hueco = top + 12 + 6 * 12 + 6;
  if (u > .45) s += `<circle cx="${x0 + 4}" cy="${hueco}" r="4" fill="#fff" stroke="#14181b"/><circle cx="${x1 - 4}" cy="${hueco}" r="4" fill="#fff" stroke="#14181b"/>` + eT(270, hueco - 14, 'hueco entre', { fs: 12 }) + eT(270, hueco + 2, 'vuelta y vuelta', { fs: 12 });
  if (u > .65) { const xs = lp(330, x1 + 16, cl(u, .65, .9)); s += `<rect x="${xs - (x1 - x0) - 30}" y="${hueco - 3}" width="${x1 - x0 + 32}" height="6" fill="#8d969d" stroke="#14181b"/><rect x="${xs + 2}" y="${hueco - 10}" width="8" height="20" fill="#5b656c" stroke="#14181b"/>`; }
  if (u > .9) s += `<rect x="${x0 - 22}" y="${hueco - 8}" width="10" height="16" fill="#3b434a"/>` + eT(70, hueco + 30, 'solo tornillo', { fs: 13, b: 1, c: '#d9232a' }) + eT(70, hueco + 46, 'y tuerca', { fs: 13, b: 1, c: '#d9232a' });
  return eS(320, s, 'El resorte');
}
// 11. pico: plástico soldado arriba; entra por el centro y se puede sacar
function esPico(u, modo = 'mete') {
  const cx = 170;
  let s = '';
  if (modo === 'soldar') {
    s += `<rect x="${cx - 5}" y="80" width="10" height="220" fill="${ES_COL.pico}" stroke="#14181b"/>`;
    const b = lp(20, 66, cl(u, 0, .5));
    s += `<path d="M${cx - 45} ${b + 14} Q${cx} ${b - 10} ${cx + 45} ${b + 14} z" fill="#14181b"/>`;
    if (u > .55) for (let i = 0; i < 8; i++) { const a = u * 40 + i; s += `<circle cx="${(cx + 10 * Math.cos(a)).toFixed(1)}" cy="${(82 + 6 * Math.sin(a * 1.3)).toFixed(1)}" r="1.6" fill="#f2c230"/>`; }
    s += eT(cx, 120, 'plástico soldado', { fs: 13, b: 1 }) + eT(cx, 137, 'sostiene la lona', { fs: 12 }) + eT(cx + 40, 250, `≈${n1(ES.g.pico)}`, { fs: 15, b: 1, c: '#d9232a', a: 'start' });
    return eS(310, s, 'El pico');
  }
  const y = lp(-120, 0, cl(u, .05, .6));
  s += `<rect x="${cx - 22}" y="150" width="44" height="30" fill="#a681d8" stroke="#14181b"/><rect x="${cx - 12}" y="200" width="24" height="120" fill="${ES_COL.centro}" stroke="#14181b" opacity=".85"/>`;
  s += `<g transform="translate(0 ${y})"><rect x="${cx - 5}" y="40" width="10" height="250" fill="${ES_COL.pico}" stroke="#14181b"/><path d="M${cx - 45} 54 Q${cx} 30 ${cx + 45} 54 z" fill="#14181b"/></g>`;
  if (u > .65) s += eT(265, 110, 'no se atornilla:', { fs: 13, b: 1, c: '#d9232a' }) + eT(265, 127, 'se puede sacar', { fs: 13, b: 1, c: '#d9232a' }) + eT(265, 165, 'pieza de arriba', { fs: 12 }) + eT(265, 260, 'tubo de 40', { fs: 12 }) + eT(265, 276, 'con el resorte', { fs: 12 });
  return eS(330, s, 'El pico entra por el centro');
}
// 12. pulidora
function esPulir(u) {
  const y = 110, corta = cl(u, .2, .6), cae = cl(u, .6, .85);
  let s = eTubo(110, y, 120, 0, ES_COL.ext, { huecos: false }) + `<rect x="170" y="${y - 12}" width="10" height="24" fill="#5b656c" stroke="#14181b"/>`;
  s += `<rect x="40" y="${y - 3}" width="140" height="6" fill="#8d969d" stroke="#14181b"/><rect x="180" y="${y - 3}" width="22" height="6" fill="#8d969d" stroke="#14181b"/>`;
  s += `<rect x="202" y="${y - 3 + cae * 90}" width="60" height="6" fill="#8d969d" stroke="#14181b" opacity="${1 - cae}"/>`;
  if (u < .65) s += `<g transform="rotate(${(u * 2500).toFixed(0)} 205 ${lp(30, y, corta)})"><circle cx="205" cy="${lp(30, y, corta)}" r="30" fill="#dfe3e6" stroke="#14181b" stroke-dasharray="4 3"/><circle cx="205" cy="${lp(30, y, corta)}" r="6" fill="#14181b"/></g>`;
  if (u > .3 && u < .65) for (let i = 0; i < 10; i++) { const a = -0.5 - i * .12, r = 10 + ((u * 90 + i * 7) % 30); s += `<circle cx="${(205 + r * Math.cos(a)).toFixed(1)}" cy="${(y + r * Math.sin(-a)).toFixed(1)}" r="1.6" fill="#f2a12b"/>`; }
  s += eT(170, 190, 'solo los largos:', { fs: 13, b: 1 }) + eT(170, 207, 'centro de cada X y el del resorte', { fs: 13 });
  return eS(220, s, 'Pulir los tornillos');
}
// tornillos y arandelas: cuál es cuál
function esTornillos() {
  let s = '';
  s += `<rect x="30" y="40" width="14" height="30" rx="2" fill="#5b656c" stroke="#14181b"/><rect x="44" y="49" width="120" height="12" fill="#8d969d" stroke="#14181b"/>` + eT(97, 30, 'GRANDE', { fs: 14, b: 1 });
  s += `<rect x="200" y="44" width="11" height="22" rx="2" fill="#5b656c" stroke="#14181b"/><rect x="211" y="50" width="70" height="9" fill="#8d969d" stroke="#14181b"/>` + eT(245, 30, 'pequeño', { fs: 14, b: 1 });
  s += eT(97, 90, 'centro de las X', { fs: 12 }) + eT(97, 106, 'uniones con la L', { fs: 12 }) + eT(97, 122, 'el del resorte', { fs: 12 });
  s += eT(245, 90, 'todo lo demás', { fs: 12 });
  s += `<circle cx="97" cy="180" r="22" fill="#c9ced3" stroke="#14181b" stroke-width="3"/><circle cx="97" cy="180" r="8" fill="#fff" stroke="#14181b"/>` + eT(97, 225, 'arandela GRUESA plateada', { fs: 12, b: 1 }) + eT(97, 241, '2 en el centro de las X de afuera', { fs: 11 });
  s += `<circle cx="245" cy="180" r="15" fill="#e0b84a" stroke="#14181b"/><circle cx="245" cy="180" r="6" fill="#fff" stroke="#14181b"/>` + eT(245, 225, 'arandela DORADA pequeña', { fs: 12, b: 1 }) + eT(245, 241, 'entre tubo y tubo, en el resto', { fs: 11 });
  return eS(255, s, 'Tornillos y arandelas');
}

const esUX = k => u => esUnion(u, k === 'ext'
  ? [['tubo', ES_COL.ext, 14], ['gruesa', '#c9ced3', 7], ['gruesa', '#c9ced3', 7], ['tubo', ES_COL.ext, 14], ['tuerca', '#5b656c', 10]]
  : [['tubo', ES_COL.int, 14], ['arandela', '#e0b84a', 5], ['tubo', ES_COL.int, 14], ['tuerca', '#5b656c', 10]], k === 'ext' ? 'Centro de una X de afuera' : 'Centro de una X de adentro');
const esUL = u => esUnion(u, [['tubo', ES_COL.ext, 14], ['arandela', '#e0b84a', 5], ['tubo', ES_COL.ext, 14], ['arandela', '#e0b84a', 5], ['platina', '#14181b', 6], ['tuerca', '#5b656c', 10]], 'Unión del medio (arriba y abajo)');
const esUC = u => esUnion(u, [['tubo', ES_COL.int, 14], ['arandela', '#e0b84a', 5], ['platina', '#14181b', 6], ['tuerca', '#5b656c', 10]], 'Centro: tubo con su platina');

// ---------- el armado: un botón por paso ----------
const ES_ARMAR = [
  { t: 'Cortar', c: g => [
    { t: `Corta <b>16 tubos de ${n1(g.ext)}</b>: las X de afuera.`, anim: { dur: 4500, f: u => esCorte(g, u, 'ext') } },
    { t: `Y <b>8 de ${n1(g.int)}</b>: las X de adentro (las pequeñas).`, anim: { dur: 4500, f: u => esCorte(g, u, 'int') } },
    { t: `A cada cruceta, un hueco en <b>cada punta</b> y uno en la <b>mitad exacta</b>.`, svg: () => esTubo(g, g.tubos[0]) },
    { t: `Y también: el <b>pico</b>, el <b>tubo del centro</b>, los <b>4 deslizadores</b> y las <b>4 patas</b>.`, svg: () => esOtros(g) },
  ] },
  { t: 'Pintura', c: g => [
    { t: `Con <b>todos los huecos abiertos</b>, todo a pintura.`, anim: { dur: 5000, f: u => esPintura(u) } },
  ] },
  { t: 'Lijar y tapones', c: g => [
    { t: `Cuando llegan de pintura: <b>lija por dentro</b> las puntas. Quita los excesos y las esquirlas.`, anim: { dur: 4000, f: u => esLija(u) } },
    { t: `<b>Tapones negros</b>: crucetas en las <b>2 puntas</b>; la pata, <b>solo arriba</b> y más grande.`, anim: { dur: 4000, f: u => esTapones(u) } },
  ] },
  { t: 'Armar las X', c: g => [
    { t: `X de afuera: <b>2 tubos de ${n1(g.ext)}</b>. Los grandes con los grandes.`, anim: { dur: 4000, f: u => esX(u, 'ext', g) } },
    { t: `En el centro, <b>tornillo grande</b> y <b>2 arandelas gruesas</b> plateadas entre los 2 tubos.`, anim: { dur: 4000, f: esUX('ext') } },
    { t: `X de adentro: <b>2 tubos de ${n1(g.int)}</b>. Los pequeños con los pequeños.`, anim: { dur: 4000, f: u => esX(u, 'int', g) } },
    { t: `En el centro, <b>tornillo grande</b> y <b>1 arandela dorada</b> entre los 2 tubos.`, anim: { dur: 4000, f: esUX('int') } },
    { t: `Ni muy apretado ni muy suelto: la X <b>tiene que abrir</b>. Salen <b>8 X de afuera</b> y <b>4 de adentro</b>.`, svg: () => esTornillos() },
  ] },
  { t: 'Patas', c: g => [
    { t: `La pata: <b>tubo grande</b> y adentro la <b>mini pata</b>, con su <b>platina de pie soldada</b>.`, svg: () => esPata(0, 'partes'), alto: true },
    { t: `<b>Pin de abajo</b> (en V): oprímelo, corre la mini pata y suéltalo en el huequito que sirva.`, anim: { dur: 6000, f: u => esPata(u, 'alto') }, alto: true },
    { t: `Los <b>3 huequitos</b> del tubo grande se abren según el <b>alto que pida el cliente</b>.`, svg: () => esPata(1, 'alto'), alto: true },
    { t: `<b>Pin de arriba</b>: al subir la estructura, sale y la sostiene. Para guardarla, se oprime.`, anim: { dur: 5000, f: u => esPata(u, 'arriba') }, alto: true },
  ] },
  { t: 'Deslizador', c: g => [
    { t: `Un tubito de <b>≈5</b> con <b>plástico transparente</b> por dentro y una <b>platinita semirredonda</b> como la de arriba de la pata.`, svg: () => esDesl(0), alto: true },
    { t: `Se mete en la pata y las X se atornillan <b>abajo, en su platinita semirredonda</b>. Así corre y la deja abrir.`, anim: { dur: 5000, f: u => esDesl(u) }, alto: true },
  ] },
  { t: 'Contorno', c: g => [
    { t: `Arriba, la X va a la <b>platina semirredonda</b> de la pata; abajo, a la <b>platina semirredonda del deslizador</b>, que es la que corre.`, anim: { dur: 4500, f: u => esContorno(u, 'llega') } },
    { t: `El tubo de <b>adelante</b> se atornilla <b>por adelante</b>; el de <b>atrás</b>, <b>por atrás</b>.`, svg: () => esContorno(1, 'lados') },
    { t: `<b>Todos los tornillos mirando hacia adentro.</b>`, svg: () => esContorno(1, 'adentro') },
    { t: `El tubo que sobresale adelante, <b>siempre del mismo lado</b> en toda la estructura.`, anim: { dur: 5000, f: u => esRegla(u) } },
    { t: `Las 4 patas y las 8 X de afuera: el <b>contorno</b> listo.`, anim: { dur: 5000, f: u => es3D(g, -0.4 + u * 1.4, { solo: ['pata', 'ext'], res: ['ext', 'pata'] }) } },
  ] },
  { t: 'X de adentro', c: g => [
    { t: `En la <b>mitad de cada lado</b>, donde se unen las 2 X de afuera, va una <b>platina en L</b>.`, anim: { dur: 5000, f: u => esPlatL(u, 'pone') } },
    { t: `La L: <b>medio redonda</b> en cada lado y con un <b>huequito</b> en cada lado. Una <b>arriba</b> y otra <b>abajo</b>.`, svg: () => esPlatL(1, 'forma') },
    { t: `En la unión: tornillo grande, tubo, arandela, tubo, arandela, <b>platina</b> y tuerca.`, anim: { dur: 4500, f: esUL } },
    { t: `Desde adentro: la X de adentro a la <b>derecha</b>, el tubo de afuera a la <b>izquierda</b>. El tornillo entra <b>por la platina</b>.`, anim: { dur: 4000, f: u => esDesdeAdentro(u) } },
    { t: `Con orden, como afuera: el tubo derecho <b>siempre arriba</b>, el otro abajo.`, anim: { dur: 3500, f: u => esOrdenX(u) } },
    { t: `Las <b>4 X de adentro</b>, de la mitad de cada lado hacia el centro.`, anim: { dur: 5000, f: u => es3D(g, 0.2 + u * 1.2, { solo: ['pata', 'ext', 'int'], res: ['int', 'herr'] }) } },
  ] },
  { t: 'Centro', c: g => [
    { t: `Arriba, un <b>tubito de ≈7</b>: los bordes de abajo se <b>doblan hacia afuera</b>, como pelándolo.`, anim: { dur: 4000, f: u => esCentro(u, 'doblar') } },
    { t: `Los <b>4 tubos de arriba</b> van a esa pieza, con la platina a la <b>DERECHA</b>.`, anim: { dur: 4500, f: u => esCentro(u, 'arriba') }, alto: true },
    { t: `Los <b>4 de abajo</b> van al <b>tubo de ≈40</b>, con la platina a la <b>IZQUIERDA</b>.`, anim: { dur: 4500, f: u => esCentro(u, 'abajo') }, alto: true },
    { t: `Siempre: el tornillo entra <b>por la platina</b>, con <b>arandela y tuerca</b>.`, anim: { dur: 4000, f: esUC } },
    { t: `El centro armado.`, svg: () => es3D(g, 0.9, { res: ['centro', 'int'], e: .3 }) },
  ] },
  { t: 'Resorte', c: g => [
    { t: `El <b>resorte</b> va dentro del tubo de 40: es el que da el <b>alto de la punta</b>. Por un espacio entre vueltas se abre un hueco y va un <b>tornillo con tuerca</b>, nada más.`, anim: { dur: 6000, f: u => esResorte(u) }, alto: true },
  ] },
  { t: 'Pico', c: g => [
    { t: `Al tubo delgado se le <b>suelda arriba el plástico</b> que sostiene la lona.`, anim: { dur: 4000, f: u => esPico(u, 'soldar') }, alto: true },
    { t: `Entra por el hueco del centro. <b>No se atornilla</b>: se puede sacar.`, anim: { dur: 4500, f: u => esPico(u) }, alto: true },
  ] },
  { t: 'Pulir', c: g => [
    { t: `Con la <b>pulidora</b> y disco de corte, se corta lo que sobra de los tornillos largos.`, anim: { dur: 4500, f: u => esPulir(u) } },
    { t: `Lista: abre y cierra.`, anim: { dur: 6000, f: u => es3D(g, 0.6 + u * 1.2, { abre: 1 - Math.sin(u * Math.PI) * .85 }) } },
  ] },
];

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
    { t: `Tornillo <b>grande</b>: centro de las X, uniones con la L y el resorte. El resto, <b>pequeño</b>.`, svg: () => esTornillos() },
    { t: `Centro de las X de afuera: <b>2 arandelas gruesas</b> plateadas.`, anim: { dur: 3500, f: u => esUnion(u, [['tubo', ES_COL.ext, 14], ['gruesa', '#c9ced3', 7], ['gruesa', '#c9ced3', 7], ['tubo', ES_COL.ext, 14], ['tuerca', '#5b656c', 10]], 'Centro de una X de afuera') } },
    { t: `Unión con la L: tornillo, tubo, arandela, tubo, arandela, <b>platina</b> y tuerca.`, anim: { dur: 4500, f: u => esUnion(u, [['tubo', ES_COL.ext, 14], ['arandela', '#e0b84a', 5], ['tubo', ES_COL.ext, 14], ['arandela', '#e0b84a', 5], ['platina', '#14181b', 6], ['tuerca', '#5b656c', 10]], 'Mitad del lado (arriba y abajo)') } },
  ] }),
  armar: g => {
    const i = ES.sub = Math.min(Math.max(0, ES.sub), ES_ARMAR.length - 1), p = ES_ARMAR[i], sig = ES_ARMAR[i + 1];
    return { titulo: `Armar · ${i + 1}. ${p.t}`,
      arriba: `<p class="guia">Toca cada paso. Van en orden, como se hace en el taller.</p><div class="es-sub">${ES_ARMAR.map((x, j) => `<button data-es-sub="${j}" ${j === i ? 'aria-current="step"' : ''}><span>${j + 1}</span>${x.t}</button>`).join('')}</div>`,
      cuadros: p.c(g), abajo: sig ? `<button class="sec es-sig" data-es-sub="${i + 1}">Paso ${i + 2}: ${sig.t} →</button>` : '' };
  },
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
  if (b.dataset.esSub) { ES.sub = +b.dataset.esSub; guardarLS('esSub', ES.sub); pintarEstructura(); const h = $('#esCuerpo h1'); if (h) h.scrollIntoView({ block: 'start' }); return; }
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
