//~ Abris de la nuit (secteur de vent exposé, sourcé) et jours. Données du voyage.
const ABRIS={
 portLeone:{de:35,a:100,vent:"de nord-est à est",source:"CruisersWiki"},
 kioni:{de:45,a:90,vent:"d'est-nord-est",source:"Törnfinder"},
 sarakiniko:{de:150,a:210,vent:"de sud",source:"CruisersWiki, Navily"}};
/* quantième de chaque jour, tiré des dates du voyage (le dernier matin n'a pas de nuit) */
const DAYNUM=Object.fromEntries(Object.entries(VOYAGE.jours).filter(([,d])=>d!==VOYAGE.roles.dernier).map(([n,d])=>[d,+n]));
