/* Preuve que chaque manœuvre est réussissable (#585) : un pilote cherche, avec le moteur du jeu et aux réglages classés,
   une suite de commandes qui gagne (recherche en faisceau, distance qui contourne les murs et les bateaux).
   node _source/scripts/manoeuvres_essai.js [niveau] [bateau] ; sans argument : tout. Sortie : une ligne par essai.
   Un échec ne prouve pas l'impossibilité : relancer avec FAISCEAU=600 avant d'adoucir un niveau.
   Les arrivées au port sont longues à chercher : TIRAGES=1 n'essaie qu'une place par niveau et par bateau. */
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..');
/* évalué dans le contexte principal : dans un bac à sable « vm », chaque accès global coûte dix fois plus cher */
const C = new Function('NAV_T', 'ACT_T', 'PHOTOS', 'PH', fs.readFileSync(path.join(src, 'donnees/voyage.js'), 'utf8') + fs.readFileSync(path.join(src, 'core.js'), 'utf8') +
  ';return{MV_NIVEAUX,MV_BATEAUX,MV_REG,MV_LIGNES,mvPartie,mvDepart,mvTour,mvLigne,mvPareb,mvAncre,mvMouille,mvVoulues,mvLgLien,mvLgDist,mvLgMolle,mvAuQuai,mvMou,mvFiler,mvPoint,mvFond,mvRaide}')([], [], {}, {});
const LARGE = +process.env.FAISCEAU || 200, PAS = +process.env.PAS || .8, MAXI = +process.env.MAXI || 220;

/* distance par l'eau jusqu'à l'arrivée : une case par mètre, les murs et les voisins gonflés de la demi largeur */
function champ(P, B, bx, by) {
  const W = Math.ceil(P.l) + 1, H = Math.ceil(P.h) + 1, D = new Float32Array(W * H).fill(1e9), m = B.large / 2 + .3;
  const rects = [...P.murs, ...P.voisins.map(v => v.boite)];
  const libre = (x, y) => x >= m && y >= m && x <= P.l - m && y <= P.h - 2 && !rects.some(([a, b, c, d]) => x > a - m && x < c + m && y > b - m && y < d + m);
  const file = [[Math.round(bx), Math.round(by)]]; D[file[0][1] * W + file[0][0]] = 0;
  for (let k = 0; k < file.length; k++) { const [x, y] = file[k];
    for (const [i, j, c] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]]) {
      const a = x + i, b = y + j; if (a < 0 || b < 0 || a >= W || b >= H) continue;
      const d = D[y * W + x] + c; if (d < D[b * W + a] && libre(a, b)) { D[b * W + a] = d; file.push([a, b]); } } }
  return (x, y) => { const d = D[Math.max(0, Math.min(H - 1, Math.round(y))) * W + Math.max(0, Math.min(W - 1, Math.round(x)))]; return d < 1e9 ? d : 200 + Math.hypot(x - bx, y - by); };
}
const ecart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
function commandes(B) {
  const L = [];
  if (!B.safran) { for (const l of [-1, -.5, -.18, 0, .18, .5, 1]) for (const r of [-1, -.5, -.18, 0, .18, .5, 1]) L.push({ l, r }); }
  else for (const l of [-1, -.4, -.18, 0, .18, .4, 1]) for (const barre of [-1, 0, 1]) for (const etr of B.etrave ? [-1, 0, 1] : [0]) L.push({ l, barre, etr });
  return L;
}
/* les gestes sont faits dès qu'ils sont possibles : ils ne coûtent rien. Dans l'ordre du skipper : amarres longues,
   pendilles, chaîne, puis amarres reprises et fixées à un mètre du quai */
function gestes(s, cmd, P, B) {
  const N = P.niv, geste = (k, g) => { s = C.mvLigne(s, k, g, cmd, P, B); };
  if (N.mouil) {
    const nez = C.mvPoint(s, B.long / 2, 0);
    if (N.partir) { if (s.patte) s = C.mvMouille(s, 'patte', P, B); if (s.ancre) s = C.mvMouille(s, 'remonter', P, B); return s; }
    if (!s.ancre && Math.hypot(nez[0] - N.but.x, nez[1] - N.but.y) < 2.5) s = C.mvMouille(s, 'mouiller', P, B);
    if (s.ancre && s.out < C.mvFiler(P)) s = C.mvMouille(s, 'filer', P, B);
    if (s.croc === 1 && !s.patte) s = C.mvMouille(s, 'patte', P, B);
    return s;
  }
  if (!N.lignes || N.but.type === 'port' && !s.annonce) return s;
  const am = C.mvVoulues(P, B).filter(k => !C.MV_LIGNES[k].av), pd = C.mvVoulues(P, B).filter(k => C.MV_LIGNES[k].av), lien = k => C.mvLgLien(k, s), quai = C.mvAuQuai(s, P, B), ancre = N.but.type === 'amarre';
  if (ancre && !s.ancre && C.mvPoint(s, B.long / 2, 0)[1] < P.q - 26 && Math.abs(s.x - P.place) < 1 && ecart(s.h, 0) < 8) s = C.mvAncre(s, 'mouiller', P, B);
  if (ecart(s.h, 0) > 20) return s;
  for (const k of am) if (!lien(k)) geste(k, 'passer');
  if (!am.every(lien)) return s;
  for (const k of pd) { if (!lien(k)) geste(k, 'passer'); else if (!lien(k).fixe) geste(k, 'fixer'); else if (C.mvLgMolle(k, s, P, B) && quai < .9) { geste(k, 'defaire'); geste(k, 'moins'); geste(k, 'fixer'); } }
  if (ancre && quai < 2.5) s = C.mvAncre(s, 'reprendre', P, B);
  if (!pd.every(lien) || ancre && !C.mvRaide(s, B)) return s;
  if (quai < 1.6 || N.tenir) for (const k of am) if (!lien(k).fixe) { for (let i = 0; i < 6; i++) if (lien(k).long - C.mvLgDist(k, s, P, B) > .3) geste(k, 'moins'); geste(k, 'fixer'); }
  return { ...s, alerte: null };
}
/* plusieurs façons de noter l'approche : où se présenter (recul), quand on s'engage, ce que pèse le cap */
const VARIANTES = [{ recul: 17, axe: 2, cap: 25, saut: 40, k: .15 }, { recul: 17, axe: 4, cap: 50, saut: 12, k: .05 }, { recul: 24, axe: 3, cap: 35, saut: 20, k: .1 }, { recul: 10, axe: 8, cap: 100, saut: 0, k: .08 }];
function cherche(niv, B, hasard, V) {
  let n = 0; const P = C.mvPartie(niv, () => hasard[n++ % hasard.length]), but = niv.but;
  const bx = but.type === 'zone' ? but.x : P.place, by = but.type === 'zone' ? but.y : P.q - B.long / 2 - .6;
  const amarre = !!niv.lignes, tient = niv.tenir || niv.bouee;
  /* devant la place d'abord, puis en marche arrière dedans */
  const devant = but.type === 'zone' ? by : P.q - (but.type === 'amarre' ? 30 : V.recul), loin = champ(P, B, bx, devant), pres = champ(P, B, bx, by);
  const note = s => {
    const v = Math.hypot(...C.mvFond(s, P.env));
    if (niv.partir) return s.ancre ? 200 + C.mvMou(s, s.ancre, B) + s.out : 100 - s.y + ecart(s.h, 180) * .1;
    if (niv.mouil) { const n = C.mvPoint(s, B.long / 2, 0); return s.ancre ? 20 - s.croc * 20 - C.mvMou(s, s.ancre, B) * .3 + v * (s.croc === 1 ? 9 : 0) + ecart(s.h, 0) * .05 - s.tenu * 20 : 40 + Math.hypot(n[0] - but.x, n[1] - but.y) + v * 4; }
    if (niv.bouee) return C.mvMou(s, niv.bouee, B);
    if (but.type === 'zone') return Math.hypot(s.x - bx, s.y - by) * 2 + v * 3 - s.tenu * 30 - (s.tenu ? 20 : 0);
    const axe = Math.abs(s.x - bx), cap = ecart(s.h, 0), engage = s.y > devant - 2 && axe < V.axe && cap < V.cap;
    let d = engage ? pres(s.x, s.y) + axe * 4 + cap * V.k : V.saut + loin(s.x, s.y) + (s.y > devant - 8 ? axe * 2 + cap * .08 : 0);
    if (s.y > by - 6) d += v * 4;
    if (amarre) d -= s.liens.length * 6 + s.liens.filter(l => l.fixe).length * 6 + Object.keys(s.porte).length * 4 + (C.mvRaide(s, B) ? 8 : 0) + (s.ancre ? 10 : 0);
    if (tient && s.liens.some(l => l.fixe)) d = -30 + ecart(s.h, 0) * .3 + Math.abs(s.x - P.place) + v * 6 - s.calme * 10;
    return d + s.chocs * 30 - s.tenu * 30 - (s.tenu ? 20 : 0);
  };
  let debut = C.mvDepart(P, B); if (niv.volant) { for (const k of niv.pose > 1 ? ['ar', 'bab'] : niv.pose ? ['ar'] : []) debut = C.mvPareb(debut, k, P); debut = C.mvPareb(debut, 'tri', P); } else if (niv.parebat) for (const k of niv.besoin || ['bab', 'tri', 'ar']) debut = C.mvPareb(debut, k, P);
  let faisceau = [{ s: debut, cmd: {} }]; const C0 = commandes(B);
  for (let k = 0; k < MAXI; k++) {
    const cases = new Map();
    for (const e of faisceau) for (const cmd of C0) {
      let s = gestes(e.s, cmd, P, B);
      for (let i = 0; i < Math.round(PAS / .05) && !s.fin; i++) s = C.mvTour(s, cmd, P, .05, C.MV_REG, B);
      if (s.fin === 'ok') return { ok: true, t: s.t, chocs: s.chocs };
      if (s.fin) continue;
      /* une seule tête par situation voisine : le faisceau reste varié */
      const cle = [Math.round(s.x / 1.5), Math.round(s.y / 1.5), Math.round(s.h / 20), Math.round(s.u * 3), Math.round(s.v * 3), Math.round(s.r * 5), s.liens.length, s.liens.filter(l => l.fixe).length, Object.keys(s.porte).length, s.chocs, s.ancre ? 1 : 0, Math.round(s.out), Math.round(s.croc * 3), Math.round((s.tenu + s.calme) * 2)].join();
      const x = note(s), deja = cases.get(cle); if (!deja || x < deja.x) cases.set(cle, { s, x });
    }
    faisceau = [...cases.values()].sort((a, b) => a.x - b.x).slice(0, LARGE);
    if (!faisceau.length) break;
  }
  return { ok: false, reste: faisceau.length ? faisceau[0].x.toFixed(0) : 'aucun' };
}
/* les arrivées au port tirent la place, le vent et le courant : essayés au vent le plus fort, des deux côtés */
const TIRAGES = niv => niv.but.type === 'port' ? [[0, .2, .999, .2], [.999, .8, .999, .9], [.5, .2, .999, .6]] : [[.1]];
const [, , seul, bat] = process.argv;
let rates = 0;
for (const niv of C.MV_NIVEAUX) { if (seul && seul !== 'tout' && !seul.split(',').includes(niv.id)) continue;
  for (const B of C.MV_BATEAUX) { if (bat && B.id !== bat) continue;
    TIRAGES(niv).slice(0, +process.env.TIRAGES || 3).forEach((h, i) => { const d = Date.now(); let r; for (const V of VARIANTES) { r = cherche(niv, B, h, V); if (r.ok) break; } if (!r.ok) rates++;
      console.log((r.ok ? 'OK    ' : 'ÉCHEC ') + niv.id + ' ' + B.id + ' t' + i + (r.ok ? ' ' + Math.round(r.t) + ' s, ' + r.chocs + ' faute(s)' : ' reste ' + r.reste) + ' (' + Math.round((Date.now() - d) / 1000) + ' s de calcul)'); }); } }
process.exitCode = rates ? 1 : 0;
