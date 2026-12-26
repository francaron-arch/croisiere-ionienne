/* Un voyage INVENTÉ pour les essais de la 3.0 (unitaires, écran, émulateur) : aucun lieu, titre ni personne réels.
   Îles et ports imaginaires, posés en pleine mer Tyrrhénienne pour que la carte simple les montre.
   voyage() rend un objet au format 1 ; jpeg() fabrique les octets d'une fausse image (segments seulement,
   pour le contrôleur) ; paquet() assemble le fichier unique que l'appli sait lire. */
function voyage() {
  return {
    format: 1,
    voyage: { cle: 'iles-inventees', titre: 'Îles Inventées', debut: '2031-05-10', fin: '2031-05-14', zone: 'Mer imaginaire', bateau: 'voilier',
      resume: 'Cinq jours autour de trois îles qui n\'existent pas.', vedettes: ['p002'], mn: 52, mnSource: 'calcul', eau: 'fraîche', vols: ['aller le 10', 'retour le 14'] },
    jours: {
      '2031-05-10': { ordre: 1, titre: 'Départ', moyen: 'voilier', mn: 12, mnSource: 'calcul',
        meteo: { ciel: 'soleil', tmin: 16, tmax: 22, vent: 8, rafales: 11, ventDe: 'E', houle: 0.4, eau: 18, niveau: 0 },
        etapes: [
          { id: 'e01', lieu: 'l01', nom: 'Port Factice', type: 'depart', preuve: 'position', h: '10:30' },
          { id: 'e02', lieu: 'l02', nom: 'Anse du Leurre', type: 'nuit', preuve: 'photo',
            trajet: { moyen: 'voilier', mn: 12, mnSource: 'calcul', source: 'positions', points: [{ a: 39.52, o: 12.05 }, { a: 39.56, o: 12.12 }] } }] },
      '2031-05-11': { ordre: 2, moyen: 'voilier', mn: 18,
        meteo: { ciel: 'nuageux', tmin: 15, tmax: 20, vent: 17, rafales: 24, ventDe: 'NO', houle: 1.3, niveau: 2 },
        etapes: [
          { id: 'e03', lieu: 'l02', type: 'depart', preuve: 'position' },
          { id: 'e04', lieu: 'l03', nom: 'Île Chimère', type: 'passage', preuve: 'saisi', note: 'Déjeuner au mouillage.',
            trajet: { moyen: 'voilier', mn: 10, source: 'positions', points: [{ a: 39.63, o: 12.2 }] } },
          { id: 'e05', lieu: 'l02', type: 'nuit', preuve: 'position', trajet: { moyen: 'voilier', mnEstime: 8, source: 'estime' } }] },
      /* un jour dont on ne sait rien : la route s'interrompt */
      '2031-05-12': { ordre: 3, moyen: 'voilier', etapes: [{ id: 'e06', type: 'inconnu', preuve: 'aucune', nom: 'À deviner' }] },
      '2031-05-13': { ordre: 4, moyen: 'voilier', mn: 22,
        etapes: [
          { id: 'e07', lieu: 'l04', nom: 'Cap Mirage', type: 'nuit', preuve: 'position' },
          { id: 'e08', lieu: 'l05', nom: 'Village Perché', type: 'passage', preuve: 'photo', trajet: { moyen: 'taxi', points: [{ a: 39.8, o: 12.5 }] } }] },
      '2031-05-14': { ordre: 5, moyen: 'avion', etapes: [{ id: 'e09', lieu: 'l01', type: 'passage', preuve: 'position', trajet: { moyen: 'ferry', points: [{ a: 39.7, o: 12.3 }, { a: 39.6, o: 12.1 }] } }] },
    },
    lieux: {
      l01: { nom: 'Port Factice', a: 39.5, o: 12.0, type: 'port', preuve: 'position' },
      l02: { nom: 'Anse du Leurre', a: 39.6, o: 12.15, type: 'mouillage', preuve: 'photo' },
      l03: { nom: 'Île Chimère', a: 39.66, o: 12.26, type: 'mouillage', preuve: 'saisi' },
      l04: { nom: 'Cap Mirage', a: 39.78, o: 12.45, type: 'mouillage', preuve: 'position' },
      l05: { nom: 'Village Perché', a: 39.82, o: 12.52, type: 'ville', preuve: 'photo' },
    },
    photos: {
      p001: { jour: '2031-05-10', lieu: 'l01', ordre: 1, legende: 'Le ponton', genre: 'lieu', vis: 'voyage', l: 320, h: 240, octets: 1 },
      p002: { jour: '2031-05-10', etape: 'e02', lieu: 'l02', ordre: 2, legende: 'L\'anse au soir', genre: 'paysage', vis: 'voyage', vedette: true, l: 320, h: 240, octets: 1 },
      p003: { jour: '2031-05-11', lieu: 'l03', ordre: 1, genre: 'gens', vis: 'moi', pourquoiMoi: 'visage de près', l: 240, h: 320, octets: 1 },
      p004: { jour: '2031-05-11', ordre: 2, legende: 'En route', genre: 'paysage', vis: 'voyage', l: 320, h: 240, octets: 1 },
      p005: { jour: '2031-05-13', lieu: 'l05', ordre: 1, genre: 'interet', vis: 'voyage', l: 320, h: 240, octets: 1 },
    },
    suppose: [{ ou: 'jours/2031-05-13/etapes/e08', quoi: 'nom du village déduit d\'une photo' }, { ou: 'photos/p004', quoi: 'jour supposé' }],
  };
}
/* Fausse image : la suite de segments d'un JPEG, sans image décodable. plus : segments ajoutés après l'en-tête
   ([marque, octets…]) ; apres : octets collés après la fin. */
function jpeg({ l = 320, h = 240, plus = [], apres = [], jfif = true } = {}) {
  const seg = (m, d) => [0xFF, m, (d.length + 2) >> 8, (d.length + 2) & 255, ...d];
  return Uint8Array.from([0xFF, 0xD8,
    ...(jfif ? seg(0xE0, [0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]) : []),
    ...plus.flatMap(([m, ...d]) => seg(m, d)),
    ...seg(0xDB, [0, ...Array(64).fill(1)]),
    ...seg(0xC0, [8, h >> 8, h & 255, l >> 8, l & 255, 1, 1, 0x11, 0]),
    ...seg(0xC4, [0, ...Array(16).fill(0)]),
    ...seg(0xDA, [1, 1, 0, 0, 63, 0]), 0x12, 0xFF, 0x00, 0x34, 0xFF, 0xD0, 0x56, 0xFF, 0xD9, ...apres]);
}
/* Le fichier unique : en-tête, longueur, texte du voyage avec sa table, puis les images. images : {id: octets}. */
function paquet(v, images, { forme = '1' } = {}) {
  const ids = Object.keys(images), txt = Buffer.from(JSON.stringify({ ...v, paquet: ids.map(id => ({ id, octets: images[id].length })) }), 'utf8');
  return Buffer.concat([Buffer.from('VOYAGE-PAQUET ' + forme + '\n' + String(txt.length).padStart(10, '0') + '\n', 'latin1'), txt, ...ids.map(id => Buffer.from(images[id]))]);
}
module.exports = { voyage, jpeg, paquet };
