/* Un voyage à venir entièrement inventé (3.0, ticket 440), au format de contenu-format.js : deux jours, trois lieux.
   Sert à unit.js et à contenu-emu.mjs. Aucun vrai lieu, aucune vraie personne. */
const PAGES = { voyage: ['fmap', 'feuilleB'], rythme: ['nights', 'checks'], eau: ['water'], bateau: ['boatGal', 'boatAide', 'creds'], budget: ['perPers', 'bars', 'btab'] };
function contenu() {
  const jour = (id, x) => Object.assign({ id, d: id, D: 'Jour ' + id, c: '#14a8bd', t: 'Titre ' + id, stops: ['ile'], segs: ['base-ile'], ph: 'p1', horaires: [{ h: '9 h', x: 'Départ' }] }, x);
  const pages = {}; for (const p in PAGES) pages[p] = PAGES[p].map((w, i) => ({ id: 'f' + i, b: 'fixe', w }));
  pages.budget.push({ id: 'b1', b: 'p', x: 'Prix inventé' });
  pages.bateau.push({ id: 'b1', b: 'h2', x: 'Le bateau' }, { id: 'b2', b: 'p', x: 'Vu [[prix secret]] ici', s: 'gris' }, { id: 'b3', b: 'puces', l: [{ x: 'Une' }, { x: '**Deux**' }] });
  return {
    voyage: { nom: 'Essai inventé', zone: 'zone', depart: '2031-05-10T18:00', retour: '2031-05-11T10:00', jours: [{ id: 'a10', le: '2031-05-10' }, { id: 'b11', le: '2031-05-11' }], fuseau: 'Europe/Paris', decalage: '+02:00',
      roles: { premier: 'a10', dernier: 'b11', finNav: 'b11', parDefaut: 'a10', base: 'base' }, noeuds: 5, photos: { semaine: 'p1', incontournables: 'p2' } },
    stops: [{ id: 'base', type: 'base', la: 1, lo: 2, short: 'Base', name: 'Port Inventé', day: 'a10', when: '', pitch: '', desc: '' }, { id: 'ile', type: 'nuit', la: 1.1, lo: 2.1, short: 'Île', name: 'Île Inventée', day: 'a10', when: '', pitch: '', desc: 'Jolie', ph: 'p2', navily: 'https://example.com/ile' }],
    pois: [{ id: 'cap', type: 'vue', near: 'ile', la: 1.2, lo: 2.2, short: 'Cap', name: 'Cap', day: 'b11', when: '', pitch: '', desc: '', path: [{ la: 1.1, lo: 2.1 }, { la: 1.2, lo: 2.2 }] }],
    segs: { 'base-ile': ['base', 'ile'] }, jours: [jour('a10', { night: 'ile' }), jour('b11', { night: null })], longues: {},
    ph: { p1: { a: 'Auteur', u: 'https://example.com/1', c: 'Une' }, p2: { a: 'Auteur', u: 'https://example.com/2', c: 'Deux', l: 'CC' } }, slides: ['p1', 'p2'],
    abris: { ile: { de: 90, a: 180, vent: 'sud', source: 'x' } }, navily: { ile: 'mouillage/ile/1' }, gmaps: { ile: { n: 'Île', la: 1, lo: 2, q: 'x' } }, mcons: [{ n: 'Balise', la: 1, lo: 2, u: 'https://example.com/m' }],
    checks: [{ e: 'ok', t: 'Vérifié', x: 'Bon', s: 'Source', p: '12 €' }], sacg: [{ id: 'g1', titre: 'Utile' }], sac: [{ id: 's1', groupe: 'g1', nom: 'Lampe' }],
    urgg: [{ id: 'u1', titre: 'Secours' }], urg: [{ id: 'n1', groupe: 'u1', nom: 'Secours', tel: '112', sur: true }],
    budget: { paye: 100, pack: 10, vol: 50, parts: 2, lignes: [{ n: 'Bateau', v: '100 €' }] }, eau: [{ j: 'Sa', f: 'f', x: '' }],
    accueil: { accroche: 'Accroche', titre: 'Grand titre', texte: 'Avec {bateau}' }, pages };
}
const ctx = () => ({ id: 'essai', jours: ['a10', 'b11'], lieux: ['base', 'ile', 'cap'], sorties: ['cap'], traces: ['base-ile'], photos: ['p1', 'p2'] });
module.exports = { contenu, ctx };
