/* Petite bibliothèque de dessin SVG pour les planches d'architecture (exécutée dans le navigateur
   par render.js). Le texte est coupé à la largeur mesurée de chaque boîte : rien ne déborde. */
const C = { navy: '#0a3b58', ink: '#0c2333', mut: '#47677c', pale: '#eef5f8', line: '#9bb7c6', white: '#fff',
  prod: '#0a3b58', rec: '#c25a00', wip: '#6b3fa0', idea: '#6b7787', sk: '#8a3b00', ok: '#1d6b45' };
const FONT = '"DejaVu Sans","Liberation Sans",Arial,sans-serif';
const cv = document.createElement('canvas').getContext('2d');
const tw = (t, size, bold) => { cv.font = (bold ? 'bold ' : '') + size + 'px ' + FONT; return cv.measureText(t).width; };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function wrap(t, max, size, bold) {
  const out = []; let l = '';
  for (const w of String(t).split(' ')) {
    const n = l ? l + ' ' + w : w;
    if (tw(n, size, bold) <= max) l = n; else { if (l) out.push(l); l = w; if (tw(w, size, bold) > max) throw new Error('mot trop large : ' + w); }
  }
  if (l) out.push(l); return out;
}
class Sheet {
  constructor(id, w, title, sub) { this.id = id; this.w = w; this.h = 0; this.back = []; this.mid = []; this.front = [];
    this.text(40, 58, title, { size: 34, bold: true, color: C.navy }); if (sub) this.text(40, 90, sub, { size: 18, color: C.mut }); }
  grow(y) { if (y > this.h) this.h = y; }
  text(x, y, t, o = {}) { const size = o.size || 17;
    this.front.push(`<text x="${x}" y="${y}" font-size="${size}" fill="${o.color || C.ink}" text-anchor="${o.anchor || 'start'}"${o.bold ? ' font-weight="bold"' : ''}${o.halo ? ' paint-order="stroke" stroke="#fff" stroke-width="5"' : ''}>${esc(t)}</text>`);
    const width = tw(t, size, o.bold), left = o.anchor === 'middle' ? x - width / 2 : o.anchor === 'end' ? x - width : x;
    if (left < 0 || left + width > this.w) throw new Error(this.id + ' : texte hors planche : ' + t); this.grow(y + 8); }
  para(x, y, t, max, o = {}) { const size = o.size || 17, lh = Math.round(size * 1.38);
    const L = wrap(t, max, size, o.bold); L.forEach((l, i) => this.text(o.anchor === 'middle' ? x + max / 2 : x, y + i * lh, l, o)); return L.length * lh; }
  rect(x, y, w, h, o = {}) { (o.layer || this.mid).push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.rx == null ? 10 : o.rx}" fill="${o.fill || C.white}" stroke="${o.stroke || C.navy}" stroke-width="${o.sw || 2}"${o.dash ? ' stroke-dasharray="9 6"' : ''}/>`); this.grow(y + h); }
  /* boîte : bandeau de titre coloré puis lignes (« • » pour les puces). Rend sa hauteur. */
  box(x, y, w, title, lines = [], o = {}) {
    const size = o.size || 16, lh = Math.round(size * 1.38), col = o.color || C.navy, pad = 14;
    const T = wrap(title, w - 2 * pad, 18, true), head = 14 + T.length * 23;
    const rows = []; for (const l of lines) { const b = l.startsWith('• '), f = l.startsWith('§ '); // § : ce qui s'écrit, en évidence
      wrap(b || f ? l.slice(2) : l, w - 2 * pad - (b ? 16 : 0), size, f).forEach((s, i) => rows.push({ s, b, f, first: i === 0 })); }
    const need = head + (rows.length ? rows.length * lh + 16 : 0), h = Math.max(need, o.h || 0);
    this.rect(x, y, w, h, { fill: o.fill || C.white, stroke: col, dash: o.dash });
    this.mid.push(`<path d="M${x + 1} ${y + head}V${y + 10}Q${x + 1} ${y + 1} ${x + 10} ${y + 1}H${x + w - 10}Q${x + w - 1} ${y + 1} ${x + w - 1} ${y + 10}V${y + head}Z" fill="${col}"/>`);
    T.forEach((t, i) => this.text(x + w / 2, y + 27 + i * 23, t, { size: 18, bold: true, color: C.white, anchor: 'middle' }));
    rows.forEach((r, i) => { const yy = y + head + 8 + lh * i + size; if (r.b && r.first) this.text(x + pad, yy, '•', { size, color: col, bold: true });
      this.text(x + pad + (r.b ? 16 : 0), yy, r.s, r.f ? { size, bold: true, color: C.mut } : { size }); });
    return h;
  }
  zone(x, y, w, h, title, color) { this.rect(x, y, w, h, { layer: this.back, fill: color + '0d', stroke: color, dash: true, rx: 16 }); this.text(x + 16, y + 26, title, { size: 16, bold: true, color }); }
  /* flèche en segments droits ; n = numéro de flux posé au point « at » */
  arrow(pts, o = {}) { const col = o.color || C.navy;
    this.mid.push(`<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${col}" stroke-width="2.6"${o.dash ? ' stroke-dasharray="9 6"' : ''} marker-end="url(#a-${col.slice(1)})"${o.both ? ` marker-start="url(#a-${col.slice(1)})"` : ''}/>`);
    pts.forEach(p => this.grow(p[1])); }
  num(x, y, n, color) { this.front.push(`<circle cx="${x}" cy="${y}" r="15" fill="${color || C.navy}" stroke="#fff" stroke-width="2"/>`); this.text(x, y + 6, String(n), { size: 16, bold: true, color: C.white, anchor: 'middle' }); }
  /* tableau : cols = largeurs ; rows[0] = en-tête. Rend la hauteur. */
  table(x, y, cols, rows, o = {}) { const size = o.size || 16, lh = Math.round(size * 1.38); let yy = y; const W = cols.reduce((a, b) => a + b, 0);
    rows.forEach((r, i) => { const cells = r.map((c, j) => wrap(c, cols[j] - 20, size, i === 0 || (o.boldFirst && j === 0)));
      const h = Math.max(...cells.map(c => c.length)) * lh + 14;
      this.rect(x, yy, W, h, { rx: 0, sw: 1, stroke: C.line, fill: i === 0 ? (o.color || C.navy) : i % 2 ? C.white : C.pale });
      let xx = x; cells.forEach((c, j) => { c.forEach((l, k) => { const center = o.center && o.center.includes(j);
          this.text(center ? xx + cols[j] / 2 : xx + 10, yy + 7 + size + k * lh - 2, l, { size, bold: i === 0 || (o.boldFirst && j === 0), color: i === 0 ? C.white : C.ink, anchor: center ? 'middle' : 'start' }); });
        xx += cols[j]; }); yy += h; });
    return yy - y; }
  svg() { const H = Math.ceil(this.h + 36);
    const mk = Object.values(C).map(c => `<marker id="a-${c.slice(1)}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${H}" viewBox="0 0 ${this.w} ${H}" font-family='${FONT}'><defs>${mk}</defs><rect width="100%" height="100%" fill="#fff"/>${this.back.join('')}${this.mid.join('')}${this.front.join('')}</svg>`; }
}
