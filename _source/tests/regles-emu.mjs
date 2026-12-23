/* Charge dans l'émulateur les règles telles que le skipper les collera : le modèle firestore.rules
   rempli par regles.js avec les empreintes des voyages du test. Avant cet appel, l'émulateur refuse
   tout (ferme.rules). Un modèle non rempli est refusé, comme dans la console. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { empreinte, remplir, ouvrir } = createRequire(import.meta.url)('../scripts/regles/regles.js');
export const modele = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
export async function poser(content) {
  const r = await fetch('http://127.0.0.1:8085/emulator/v1/projects/demo-ion27:securityRules', {
    method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content }] } }),
  });
  if (!r.ok) throw new Error('règles refusées : ' + (await r.text()).slice(0, 400));
}
export const declarer = async (...cles) => poser(remplir(modele, await Promise.all(cles.map(empreinte))));
export const toutOuvrir = () => poser(ouvrir(modele));
