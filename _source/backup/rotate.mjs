/* Publication d'une copie en release privée, purge et contrôle des trous (dépôt des sauvegardes).
     GH_TOKEN=… GITHUB_REPOSITORY=… node rotate.mjs <copie.json.gz> <résumé.txt> [suffixe]
   Échoue volontairement (code 1, donc mail de GitHub) si la copie précédente avait plus de 9 jours. */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { copies, backupName, backupsToPurge, gapDays } = createRequire(import.meta.url)('./lib.js');

const [file, summaryFile, suffix = ''] = process.argv.slice(2);
const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8' });
const list = copies(JSON.parse(gh('release', 'list', '--limit', '200', '--json', 'tagName,publishedAt')));
const now = Date.now(), gap = gapDays(list, now);
const name = backupName(now, list.map(b => b.name)) + (suffix ? '-' + suffix : '');
/* voyages passés (#408) : un second fichier quand il y en a (nom : voisin(), voyages.mjs) */
const voyages = file.replace(/\.json\.gz$/, '') + '.voyages.json.gz';
gh('release', 'create', name, file + '#copie.json.gz', '--title', name, '--notes-file', summaryFile);
console.log('Copie publiée : ' + name);
// après, et à part : un envoi raté ici ne doit pas priver de la copie de la croisière
let rate = existsSync(voyages + '.alerte');
if (existsSync(voyages)) try { gh('release', 'upload', name, voyages + '#voyages.json.gz'); } catch (_) { rate = true; }
// la copie de la croisière est publiée ; celle des voyages passés a échoué : le dire, et arrêter une restauration
if (rate) console.error('ALERTE : les voyages passés n\'ont pas pu être copiés.');
if (rate && suffix) process.exit(1);
// avant une restauration : ni purge (elle pourrait effacer la copie qu'on va remettre) ni alerte, qui l'arrêterait
if (suffix) process.exit(0);
const purge = backupsToPurge([...list, { name, at: now }], now);
for (const n of purge) gh('release', 'delete', n, '--yes', '--cleanup-tag');
console.log('Copies supprimées (plus de 31 jours) : ' + (purge.length ? purge.join(', ') : 'aucune'));
console.log('Copies conservées : ' + (list.length + 1 - purge.length));
if (gap !== null && gap > 9) { console.error('ALERTE : la copie précédente avait ' + gap + ' jours (passages manqués ou en échec).'); process.exit(1); }
if (rate) process.exit(1);
