//~ Lit le fichier de la carte détaillée (cartes/*.pmtiles, niveau 14) pour dire si un point est à terre (#349).
//~ Pour les essais seulement : rien d'ici n'entre dans l'appli, et aucune dépendance (zlib suffit).
const fs = require('node:fs'), zlib = require('node:zlib');

/* un entier « varint » (protobuf et annuaires PMTiles) ; le curseur o.i avance */
function varint(b, o) { let n = 0, m = 1, c; do { c = b[o.i++]; n += (c & 127) * m; m *= 128; } while (c & 128); return n; }
/* les champs d'un bloc protobuf : [numéro, valeur] (nombre, ou octets pour un bloc) */
function champs(b) {
  const o = { i: 0 }, out = [];
  while (o.i < b.length) {
    const k = varint(b, o), t = k & 7;
    if (t === 0) out.push([k >>> 3, varint(b, o)]);
    else if (t === 2) { const n = varint(b, o); out.push([k >>> 3, b.subarray(o.i, o.i += n)]); }
    else o.i += t === 1 ? 8 : 4;
  }
  return out;
}
/* numéro d'une tuile dans le fichier : les zooms précédents, puis sa place sur la courbe de Hilbert */
function tileId(z, x, y) {
  let id = (4 ** z - 1) / 3;
  for (let s = 2 ** (z - 1); s >= 1; s /= 2) {
    const rx = (x & s) ? 1 : 0, ry = (y & s) ? 1 : 0;
    id += s * s * ((3 * rx) ^ ry);
    if (!ry) { if (rx) { x = s - 1 - x; y = s - 1 - y; } [x, y] = [y, x]; }
  }
  return id;
}
/* les anneaux d'un polygone : commandes « aller à », « trait », « fermer » en écarts signés */
function anneaux(g) {
  const o = { i: 0 }, out = []; let x = 0, y = 0, r;
  const zz = n => (n % 2 ? -(n + 1) / 2 : n / 2);
  while (o.i < g.length) {
    const c = varint(g, o), id = c & 7;
    if (id === 7) continue;
    for (let k = c >>> 3; k; k--) { x += zz(varint(g, o)); y += zz(varint(g, o)); if (id === 1) out.push(r = []); r.push([x, y]); }
  }
  return out;
}
/* pair-impair sur tous les anneaux d'un objet : les trous (un îlot dans l'eau) ressortent tout seuls */
function dedans(rings, x, y) {
  let in_ = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) in_ = !in_;
  }
  return in_;
}

function ouvrir(fichier, z = 14) {
  const f = fs.readFileSync(fichier);
  if (f.toString('latin1', 0, 7) !== 'PMTiles' || f[7] !== 3) throw new Error('pas un fichier PMTiles v3 : ' + fichier);
  const u = i => Number(f.readBigUInt64LE(i)), gz = (b, mode) => (mode === 2 ? zlib.gunzipSync(b) : b);
  const racine = [u(8), u(16)], feuilles = u(40), donnees = u(56);
  function annuaire([off, len]) {
    const b = gz(f.subarray(off, off + len), f[97]), o = { i: 0 }, n = varint(b, o), e = [];
    for (let i = 0, id = 0; i < n; i++) e.push({ id: id += varint(b, o) });
    for (const x of e) x.run = varint(b, o);
    for (const x of e) x.len = varint(b, o);
    e.forEach((x, i) => { const v = varint(b, o); x.off = v ? v - 1 : e[i - 1].off + e[i - 1].len; });
    return e;
  }
  function tuile(id, dir = racine) {
    const e = annuaire(dir).filter(x => x.id <= id).pop();
    if (!e) return null;
    if (!e.run) return tuile(id, [feuilles + e.off, e.len]);
    return id < e.id + e.run ? gz(f.subarray(donnees + e.off, donnees + e.off + e.len), f[98]) : null;
  }
  const vues = new Map();
  /* les polygones « earth » et « water » d'une tuile */
  function couches(x, y) {
    const cle = x + '/' + y;
    if (vues.has(cle)) return vues.get(cle);
    const t = tuile(tileId(z, x, y));
    if (!t) throw new Error('tuile hors du fichier : ' + z + '/' + cle);
    const out = { earth: [], water: [], etendue: 4096 };
    for (const [n, couche] of champs(t)) {
      if (n !== 3) continue;
      const c = champs(couche), nom = c.find(a => a[0] === 1)[1].toString();
      if (nom !== 'earth' && nom !== 'water') continue;
      out.etendue = (c.find(a => a[0] === 5) || [5, 4096])[1];
      for (const [k, objet] of c) {
        if (k !== 2) continue;
        const o = new Map(champs(objet));
        if (o.get(3) === 3) out[nom].push(anneaux(o.get(4)));
      }
    }
    vues.set(cle, out); return out;
  }
  /* à terre = dans « earth » et dans aucune eau */
  function terre(la, lo) {
    const n = 2 ** z, X = (lo + 180) / 360 * n, Y = (1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * n;
    const c = couches(Math.floor(X), Math.floor(Y)), px = (X % 1) * c.etendue, py = (Y % 1) * c.etendue;
    return c.earth.some(r => dedans(r, px, py)) && !c.water.some(r => dedans(r, px, py));
  }
  return { terre };
}

/* mètres entre deux points proches */
const metres = (a, b) => Math.hypot((b[0] - a[0]) * 111195, (b[1] - a[1]) * 111195 * Math.cos((a[0] + b[0]) * Math.PI / 360));

/* les passages à terre d'un trait, un point tous les 5 m, sans les premiers et derniers mètres
   (`bouts` : un nombre, ou [au départ, à l'arrivée] pour sortir du port) */
function aTerre(fond, pts, bouts = 150, pas = 5) {
  const L = pts.slice(1).map((q, i) => metres(pts[i], q)), total = L.reduce((a, b) => a + b, 0), out = [];
  const [b0, b1] = [].concat(bouts, bouts);
  let fait = 0, cur = null;
  pts.slice(1).forEach((q, i) => {
    const p = pts[i], n = Math.max(1, Math.ceil(L[i] / pas));
    for (let k = 0; k < n; k++) {
      const t = (k + .5) / n, s = fait + t * L[i], m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      if (s > b0 && s < total - b1 && fond.terre(m[0], m[1])) {
        if (!cur) out.push(cur = { m: 0, de: s, a: s, i, ou: m });
        cur.m += L[i] / n; cur.a = s;
      } else cur = null;
    }
    fait += L[i];
  });
  return out;
}
module.exports = { ouvrir, metres, aTerre };
