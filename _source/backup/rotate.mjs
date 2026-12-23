/* Publication d'une copie en release privée, purge et contrôle des trous (dépôt des sauvegardes).
     GH_TOKEN=… GITHUB_REPOSITORY=… node rotate.mjs <copie.json.gz> <résumé.txt> [suffixe]
   Échoue volontairement (code 1, donc mail de GitHub) si la copie précédente avait plus de 9 jours. */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { backupName, backupsToPurge, gapDays } = createRequire(import.meta.url)('./lib.js');

const [file, summaryFile, suffix = ''] = process.argv.slice(2);
const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8' });
const list = JSON.parse(gh('release', 'list', '--limit', '200', '--json', 'tagName,createdAt'))
  .filter(r => r.tagName.startsWith('sauvegarde-')).map(r => ({ name: r.tagName, at: Date.parse(r.createdAt) }));
const now = Date.now(), gap = gapDays(list, now);
const name = backupName(now, list.map(b => b.name)) + (suffix ? '-' + suffix : '');
gh('release', 'create', name, file + '#copie.json.gz', '--title', name, '--notes-file', summaryFile);
console.log('Copie publiée : ' + name);
const purge = backupsToPurge([...list, { name, at: now }], now);
for (const n of purge) gh('release', 'delete', n, '--yes', '--cleanup-tag');
console.log('Copies supprimées (plus de 31 jours) : ' + (purge.length ? purge.join(', ') : 'aucune'));
console.log('Copies conservées : ' + (list.length + 1 - purge.length));
if (gap !== null && gap > 9) { console.error('ALERTE : la copie précédente avait ' + gap + ' jours (passages manqués ou en échec).'); process.exit(1); }
