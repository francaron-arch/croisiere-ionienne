//~ La 3.0 en préparation (#32, #33) : dans la seule appli de recette, jamais dans la vraie appli ni dans la démo.
/* Éteinte tant qu'on n'a pas touché « Essayer la 3.0 » (le bouton arrive avec le premier écran de la 3.0) :
   les essais des versions 2.x ne sont pas brouillés. Tout écran de la 3.0 commence par tester V3. */
const V3=(()=>{try{return localStorage.getItem("ion27:v3")==="1"}catch(_){return false}})(); /* stockage refusé : la 3.0 reste éteinte */
/* allumée, cela se voit sur tous les écrans (pastille en bas à gauche) : on ne valide pas une 2.x avec la 3.0 allumée sans le savoir */
if(V3)document.documentElement.classList.add("v3on");
