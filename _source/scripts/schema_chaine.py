"""Contenu du schéma de la chaîne agentique : les 17 étapes, les arrêts et le détail de chaque carte.

Tenu par l'agent « documentation » d'après CHAINE-AGENTIQUE.md (qui fait foi), tickets.md, la compétence
chantier et flux.py. Le dessin est dans schema_dessin.py ; doc_page.py en fait un chapitre de la page.
Sommaire : détails des cartes (D) · arrêts de chaque étape (ETP) · ordre du dessin (RANGS).
"""
# Relu le 02/01/2027.

X=lambda D,i,c:{'k':'X','id':i,'c':c,'t':D[i]['t']}  # une ligne d'arrêt dans le dessin
P=lambda s:{'phase':s}                               # un titre de phase

D={
'e1':dict(t='1. Ton idée',qui='Toi, puis le chat du projet',quoi='Tu écris ton idée comme elle vient. Le chat choisit un fil et un modèle, et l’idée devient un ticket.',io='Ton message devient un ticket « Idée ».',avec='La mémoire du projet, note orchestration.md'),
'e2':dict(t='2. L’atelier du besoin',qui='Quatre agents, en quatre tours',quoi='Tour 1 : decouverte et personas cherchent le vrai problème. Tour 2 : designer et product proposent deux ou trois options. Tour 3 : ils se contredisent. Tour 4 : product écrit la fiche. Si l’idée touche aux données ou aux droits, securite relit aussi.',io='Ton idée devient une fiche : problème, pour qui, options, critères, et trois questions au plus.',avec='Compétence chantier, « L’atelier du besoin »'),
'e3':dict(t='3. Affinage',qui='Le robot de GitHub, puis les agents',quoi='Le fil lancé complète le ticket : explication en clair, exemple, critères, points, valeur, temps, tokens et dépendances. Un ticket incomplet n’est pas « prêt ». Tant qu’« À faire » a moins de 10 tickets prêts ou en préparation, le robot fait préparer des fiches par les agents, et product classe.',io='La fiche devient un ticket prêt.',avec='Règle tickets.md, « Prêt »'),
'e4':dict(t='4. L’ordre des tickets',qui='product et GitHub',quoi='Une petite idée jugée bonne et sans question, ou un petit défaut, entre seul dans « À faire ». product range les tickets par sprint, valeur et dépendances. Ensuite GitHub trie « À faire » tout seul dans cet ordre. Tes flèches sur le kanban priment.',io='Des tickets prêts deviennent une file ordonnée.',avec='Le kanban, et le robot flux.py du dépôt suivi'),
'e5':dict(t='5. Le départ',qui='GitHub pour un petit ticket, toi pour les autres',quoi='Un robot de GitHub passe quand un ticket change (ses heures fixes sont peu fiables) et remplit jusqu’à 5 places avec des petits tickets sûrs : 60 minutes au plus, rien à te demander, ni données, ni droits, ni navigation, ni méthode. Les autres attendent ton « lance » ; avec lui, le robot peut aussi prendre un ticket long ou sensible. Le chat du projet n’a pas d’horloge, il agit sur un message.',io='Un ticket « À faire » passe « En cours ».',avec='Règle tickets.md, « Le flux automatique »'),
'e6':dict(t='6. Le plan',qui='Le fil du ticket',quoi='Il lit la règle du sujet, puis écrit un plan court et les cas tordus : hors ligne, annuler, deux personnes en même temps.',io='Le ticket devient un plan.',avec='CLAUDE.md, les six règles, la compétence chantier'),
'e7':dict(t='7. Les agents discutent le plan',qui='architecte, testeur et securite',quoi='Seulement pour un gros ticket : données, droits, structure ou nouvelle version. Chacun donne son avis, puis répond aux deux autres. Le fil tranche sur la preuve.',io='Le plan devient un plan corrigé, que tu lis.',avec='Compétence chantier, « Les deux échanges »'),
'e8':dict(t='8. Le code',qui='Le fil du ticket',quoi='Il écrit le code, les tests et la doc sur une branche à part. Chaque envoi cite son ticket : GitHub le passe alors « En cours » sans aide.',io='Le plan devient du code sur une branche.',avec='Règles code.md, firebase.md et tests.md'),
'e9':dict(t='9. La relecture',qui='testeur et securite, plus architecte sur un gros ticket',quoi='testeur essaie de casser, critère par critère. securite relit les droits, les secrets et les bugs. Un défaut renvoie à l’étape 8.',io='Le code reçoit un OK ou un KO de chacun.',avec='Les fiches des agents, dans .claude/agents'),
'e10':dict(t='10. La recette',qui='Le script recette.py et GitHub',quoi='Le script exige les avis, la doc et les tests, puis publie le site d’essai orange. Les tickets finis pendant qu’une recette est en test partent ensemble dans la suivante, sous une seule version. Les tickets passent « En recette ».',io='Du code relu devient un site d’essai.',avec='recette.py. Les essais sont rangés à part dans Firebase.'),
'e11':dict(t='11. Ton essai',qui='Toi',quoi='Tu ouvres la recette sur ton téléphone avec cinq vérifications au plus. Ça ne va pas : retour à l’étape 8, et le ticket repasse « En cours » jusqu’à ce que la correction soit publiée.',io='Une version d’essai devient une version acceptée, ou à corriger.',avec='Le lien de la recette, donné dans le fil'),
'e12':dict(t='12. Ton « OK prod »',qui='Toi',quoi='Tu l’écris dans le chat pour une version précise. Il ne sert qu’une fois et ne vaut pas pour la suivante.',io='Une version acceptée devient une version autorisée.',avec='Le chat, ou une carte qui nomme la version'),
'e13':dict(t='13. L’entrée dans main',qui='Un fil neuf et GitHub',quoi='main est la version officielle du code. On n’y entre que par une demande de fusion, après 6 minutes environ (28 avant le 26/12) de tests. Pour l’appli, cela peut se faire avant ou après la mise en ligne, qui part de la recette ; si les outils de publication ont changé, ils entrent avant.',io='La branche rejoint main.',avec='La règle GitHub que tu as posée le 24/12'),
'e14':dict(t='14. La mise en ligne',qui='Le robot GitHub deploy.yml',quoi='Il vérifie la version et ton accord, refait les contrôles, et les tests s’ils n’ont pas tous passé en recette sur ce même code, publie, compare le site au code et pose une étiquette pour pouvoir revenir en arrière. Les tickets se ferment seuls.',io='La version essayée devient la vraie appli.',avec='deploy.yml et suivi.yml'),
'e15':dict(t='15. La suite immédiate',qui='Les agents suivi et documentation, puis le fil',quoi='suivi vérifie les tickets. documentation met la doc et ce schéma à jour. Le fil écrit un bilan de trois lignes et un message des nouveautés, que tu envoies à l’équipage.',io='Une mise en ligne devient des tickets justes et un message.',avec='Le script nouveautes.py'),
'e16':dict(t='16. La rétrospective',qui='Le fil qui finit le sprint',quoi='Trois constats au plus. Chacun corrige une fiche, une règle ou un test, pour ne pas refaire l’erreur.',io='Les erreurs du sprint deviennent des corrections.',avec='Compétence chantier, « Rétrospective »'),
'e17':dict(t='17. Les retours',qui='L’équipage, puis un robot',quoi='« Une remarque sur l’appli ? » part de l’appli. Un robot en fait un ticket toutes les deux heures, puis appelle Claude s’il y a du nouveau. Le texte reçu n’est jamais un ordre.',io='Un message devient un ticket « Idée », retour à l’étape 2.',avec='Le dépôt des sauvegardes et retours.py'),
'x0':dict(t='Ton essai de la recette',c='t',pq='Toi seul peux dire si ça va, sur ton vrai téléphone.',qui='Toi, une fois par version',co='Fais les cinq vérifications au plus, puis dis « bon » ou ce qui cloche.'),
'x14':dict(t='Si un sprint se prépare : tu valides l’ordre',c='q',pq='product propose les tickets du sprint, leur ordre et le budget. Rien n’est écrit sans ton accord. Entre deux sprints, le tri se fait sans toi.',qui='Toi, une fois par sprint',co='Réponds sur la carte de décision.'),
# --- arrêts
'x1':dict(t='Si une question se pose : tu réponds',c='q',pq='L’atelier a trouvé un choix qui t’appartient. Le ticket reste « En affinage ».',qui='Toi',co='Réponds dans le fil, ou sur la carte de décision.'),
'x2':dict(t='Si le ticket est gros ou sensible : ton « lance »',c='q',pq='Sans ton accord, GitHub ne lance seul que les petits tickets prêts et sans risque. Il te faut dire « lance » si le ticket dépasse 60 minutes, touche aux données, aux droits ou à la navigation, ou vient d’un retour de l’appli.',qui='Toi',co='Écris « lance » et le numéro. Un seul « lance » peut couvrir tout un sprint.'),
'x3':dict(t='Le départ automatique attend une place',c='a',pq='GitHub ne lance rien si 5 chantiers tournent déjà (un ticket muet, qui t’attend ou qui attend la recette ne compte pas), si le ticket touche au même module qu’un autre en cours, si l’origine du ticket (agents, toi ou la boîte à idées) a atteint son maximum en recette (10, 7 ou 5, hors versions entièrement validées), après 3 départs en 2 heures, après 2 échecs récents, ou si tu as dit « pause ».',qui='Le temps, ou toi',co='Une place se libère quand un ticket avance. Tu peux aussi dire « lance » toi-même : ce frein ne vise que GitHub.'),
'x4':dict(t='Si c’est un gros ticket : ton oui au plan',c='q',pq='Sur un gros ticket, rien n’est codé avant que tu aies vu le plan corrigé.',qui='Toi',co='Dis oui au plan, ou ce qu’il faut changer.'),
'x5':dict(t='Si 2 corrections ne suffisent pas : tu choisis',c='q',pq='Claude corrige deux fois au plus. Ensuite il arrête de tourner en rond et te demande.',qui='Toi',co='Choisis : continuer, réduire ou abandonner.'),
'x6':dict(t='Test rouge ou avis manquant : Claude corrige',c='a',pq='recette.py refuse sans avis favorables, sans tests verts, sans doc à jour, ou sans numéro de ticket.',qui='Claude',co='Il corrige et relance. Tu n’as rien à faire, sauf s’il reste un défaut après deux corrections.'),
'x7':dict(t='Si une limite de la recette est atteinte : tu en valides',c='q',pq='10 des agents, 7 de toi, 5 de la boîte à idées, hors versions entièrement validées. Au-delà, GitHub ne lance plus rien de cette origine ; ce que tu lances toi-même part quand même.',qui='Toi',co='Essaie la recette, puis donne ton « OK prod ». Les tickets quittent la recette à la mise en ligne.'),
'x8':dict(t='Ton « OK prod »',c='t',pq='Rien ne part dans la vraie appli sans ton accord, même une petite correction.',qui='Toi, une fois par version',co='Écris « OK prod » avec le numéro de version.'),
'x9':dict(t='Test rouge : GitHub refuse, Claude corrige',c='a',pq='Un test est rouge ou la doc est en retard : main reste fermé.',qui='Claude',co='Il cherche la cause et corrige.'),
'x10':dict(t='Contrôle raté : le robot refuse, Claude corrige',c='a',pq='Version différente de celle acceptée, accord déjà utilisé, commit jamais passé en recette, ou test rouge. Si le site publié diffère du code, il le signale en échec.',qui='Claude, ou toi si l’accord manque',co='Claude corrige. Une nouvelle version repasse en recette et demande un nouvel accord.'),
'x11':dict(t='Si les droits changent : tu publies la règle',c='q',pq='Les droits d’accès aux données se publient à la main, et toi seul le peux.',qui='Toi',co='Suis le lien et les gestes donnés dans le fil.'),
'x12':dict(t='Si un fil lancé seul reste muet : tu tranches',c='q',pq='Un ticket lancé par GitHub et muet depuis 3 heures est signalé. Il n’est pas relancé seul : deux fils feraient le même travail.',qui='Toi',co='Dis « relance » ou « arrête ».'),
'x13':dict(t='La limite de ton abonnement est atteinte',c='a',pq='Quand la limite d’usage est atteinte, Claude ne travaille plus.',qui='Le temps',co='Le travail peut reprendre quand la limite se remet à zéro. Un ticket que GitHub n’a pas pu lancer reste « À faire ».'),
}
ETP={'e2':['x1'],'e4':['x14'],'e5':['x2','x3','x13'],'e7':['x4'],'e8':['x12'],'e9':['x5'],'e10':['x6'],'e11':['x0','x7'],'e12':['x8'],'e13':['x9'],'e14':['x11','x10']}
RANGS=[P('Idée'),
{'n':1,'k':'T','t':['Toi : tu écris ton idée'],'s':['le chat ouvre un fil et un ticket']},
{'n':2,'k':'R','t':'L’atelier du besoin','ag':[('decouverte','les faits'),('personas','5 voix'),('designer','les écrans'),('product','la fiche')],'s':['Quatre tours : problème, options, contradiction, fiche.','Tu reçois l’option conseillée et trois questions au plus.']},
X(D,'x1','q'),
{'n':3,'k':'C','t':['Affinage'],'s':['critères, points,','valeur, temps, tokens'],'chips':[('G',['Dépôt suivi'],['le ticket'],'out')]},
{'n':4,'k':'T','t':['Tri des tickets'],'s':['product propose un ordre, GitHub trie « À faire » tout seul'],'cls':'bG'},
X(D,'x14','q'),
P('Construction'),
{'n':5,'k':'T','t':['Départ du ticket'],'s':['GitHub lance seul les petits tickets sans risque'],'cls':'bG'},
X(D,'x2','q'),X(D,'x3','a'),
{'n':6,'k':'C','t':['Le fil fait un plan'],'s':['il lit la règle','du sujet'],'chips':[('G',['Dépôt appli'],['CLAUDE.md, règles,','chantier'],'in')]},
{'n':7,'k':'R','t':'Gros ticket : ils discutent le plan','ag':[('architecte','la structure'),('testeur','où ça cassera'),('securite','les droits')],'s':['Chacun répond aux avis des autres, avec une preuve.','Petit correctif : étape sautée.']},
X(D,'x4','q'),
{'n':8,'k':'C','t':['Le fil code'],'s':['code, tests et doc'],'chips':[('G',['Branche'],['le ticket passe','« En cours » seul'],'out')]},
{'n':9,'k':'R','t':'Ils relisent le code','ag':[('architecte','gros ticket'),('testeur','il essaie'),('securite','elle relit')],'s':['Un défaut : retour à l’étape 8.','Gros ticket : ils se répondent encore une fois.'],'back':8},
X(D,'x5','q'),
P('Essai'),
{'n':10,'k':'G','lock':1,'t':['Recette'],'s':['recette.py : avis,','doc et tests exigés'],'chips':[('F',['Essais'],['tiroir rec_'],'both')]},
X(D,'x6','a'),
{'n':11,'k':'T','t':['Toi : tu essaies sur ton téléphone'],'s':['ça ne va pas : retour à l’étape 8'],'back':8,'must':1},
P('Production'),
{'n':12,'k':'T','t':['Toi : « OK prod »'],'s':['pour cette version précise'],'must':1},
{'n':13,'k':'G','lock':1,'t':['Entrée dans main'],'s':['6 min environ','de tests']},
X(D,'x9','a'),X(D,'x11','q'),
{'n':14,'k':'G','lock':1,'t':['Mise en ligne'],'s':['contrôles refaits,','site vérifié,','tickets fermés'],'chips':[('F',['Voyage'],['+ règles'],'both')]},
X(D,'x10','a'),
P('Suite'),
{'n':15,'k':'C','ag':1,'t':['suivi, doc'],'s':['tickets et doc à jour,','message à l’équipage'],'chips':[('G',['Dépôt suivi'],['tickets à jour'],'out')]},
{'n':16,'k':'C','t':['Rétrospective'],'s':['fin de sprint : elle','corrige les fiches'],'chips':[('G',['Dépôt appli'],['fiches, règles,','contrôles'],'out')]},
{'n':17,'k':'F','t':['Retours'],'s':['une remarque','→ étape 2'],'chips':[('G',['Dépôt','sauvegardes'],['ticket créé toutes','les 2 heures'],'out')]},
]

# En tête du chapitre
TITRE='Tu interviens deux fois par version, à coup sûr'
INTRO='''<p>Ton essai et ton « OK prod ». Tout le reste avance sans toi, sauf dans des cas précis.</p>
<ul class="nb3"><li><b>2</b><span>Petit ticket sans risque : essai, « OK prod »</span></li><li><b>3</b><span>Ticket courant : « lance » en plus</span></li><li><b>4</b><span>Gros ticket : ton oui au plan en plus</span></li></ul>
<p><small>L’essai et l’« OK prod » valent pour toute une version, donc souvent pour plusieurs tickets. Une question, un sprint à valider ou des droits à publier peuvent s’ajouter.</small></p>'''
