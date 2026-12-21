# BlocPilot

BlocPilot analyse la grille et les pièces de ton jeu. Le mode conseil est actif au démarrage. Sur Windows x64, tu peux aussi activer le jeu automatique en direct.

## Application Windows 10 et 11 x64

1. Extrais le ZIP entièrement. Dans l’archive portable, double-clique sur **BlocPilot.exe**. Dans le ZIP du dépôt GitHub, double-clique sur **Lancer BlocPilot.cmd**. Le lanceur du dépôt télécharge Electron 42.11.18 depuis GitHub la première fois, vérifie son empreinte SHA-256 puis le conserve dans ton dossier local d’applications.
2. La fenêtre affiche d’abord un exemple. Clique sur **Choisir la fenêtre du jeu**, sélectionne le jeu et vérifie que le voyant **Direct** apparaît. Garde le plateau et les pièces visibles dans cette fenêtre. Si tu joues dans un navigateur, laisse l’onglet du jeu actif dans la fenêtre choisie.
3. La pièce à prendre est encadrée en jaune. En mode conseil, pose-la toi-même sur les cases vertes marquées d’un point. La colonne de gauche indique aussi la ligne L et la colonne C, comptées à partir de 1 en haut à gauche. Chaque pièce garde exactement l’orientation affichée dans le bac.
4. Le conseil se met à jour dès que la nouvelle position est stable. Si la lecture semble incorrecte, attends la fin de l’animation. Clique sur **Confirmer la position** seulement si la capture correspond au jeu. **Arrêter** coupe la capture et le calcul. **Reprendre** permet de choisir à nouveau la fenêtre en mode direct.

### Jeu automatique

Choisis la fenêtre du jeu et place BlocPilot à côté de la grille. Garde le plateau et les pièces visibles. Quand le panneau propose un coup, coche **Jeu automatique**. Le jeu passe au premier plan. Après deux secondes, BlocPilot utilise la souris pour saisir une pièce, la glisser et la déposer. Laisse la souris libre pendant la partie.

**F8** arrête le jeu automatique, la capture et le calcul, même lorsque le jeu est actif. Le bouton **Arrêter** fait de même. Un arrêt pendant un glissement relâche le bouton de la souris à sa position actuelle. Pour revenir au conseil seul, décoche **Jeu automatique**. Après une pause, sélectionne à nouveau le jeu pour reprendre.

Le bot compare la position visible à celle du calcul juste avant le clic. Il prend une case pleine de la forme. Au premier essai, il utilise une hauteur de 3,4 cases pour **block decor 1**. Dans **block travel**, il mesure le décalage en maintenant la pièce au-dessus de la grille. Pour **block decor 3**, la grille en bois de 10 × 10, il part de 2,8 cases et recherche la silhouette agrandie observée dans la vidéo. Il vérifie visuellement l’alignement et corrige le mouvement si nécessaire. Si l’alignement reste incertain, il tente un retour au bac.

Une image floue, un effacement en cours ou une différence entre la capture et la fenêtre avant le clic suspend les gestes. **Jeu automatique** reste coché. Si la vidéo reste stable mais que le contrôle Windows échoue, le panneau conserve le coup et indique la raison. Le bot vérifie à nouveau l’écran après 0,8 s, puis 1,6 s et ensuite toutes les 2,4 s. Il ne clique que si la grille et les trois emplacements correspondent au calcul. En cas de désaccord persistant, place BlocPilot à côté du jeu, dégage le bac et agrandis la fenêtre du jeu. Si la vidéo change, le bot attend trois lectures stables avant de recalculer. Après une pose, il exige trois lectures consécutives du plateau attendu avec les mêmes pièces restantes ou le même nouveau trio. Après cinq secondes, un message signale l’attente. Le bot ne répète jamais une pose dont il ignore le résultat.

Si le jeu a refusé la pose ou que la grille diffère durablement du résultat prévu, appuie sur **F8** puis sélectionne à nouveau la fenêtre. Une perte de focus détectée avant ou pendant un geste, un trajet masqué ou un échec d’alignement arrêtent toujours le jeu automatique. La confirmation manuelle reste disponible en mode conseil.

La fenêtre choisie doit accepter la souris et les glissements Windows. Une recopie de téléphone en lecture seule permet le conseil. Une variante graphique ou une animation peut entraîner une erreur de placement. La saisie automatique est réservée au direct sous Windows x64. Les exemples et les images importées servent à l’analyse.

La case **Toujours au premier plan** maintient le panneau visible pendant que tu joues.

### Mémoire de chaque décor

Choisis **block decor 1**, **block travel** ou **block decor 3** en bas du panneau avant d’activer le jeu automatique. Chaque décor a son propre historique, ses probabilités de tirage et ses réglages de souris. Le compteur affiche les tirages mémorisés et le niveau de vitesse du décor sélectionné.

En direct, BlocPilot enregistre automatiquement les trios stables, les positions de départ et d’arrivée et les placements confirmés. En mode conseil, il peut retrouver un geste manuel quand une seule pose explique la transition. Il distingue les trios terminés et les blocages prouvés par la recherche. Si le jeu affiche une victoire ou une défaite, utilise **Fin de partie**, puis **Gagnée** ou **Perdue**. L’historique reste sur le PC dans `%APPDATA%\BlocPilot\parties.sqlite` entre les lancements. Les captures d’écran restent en mémoire vive.

Le moteur consulte jusqu’à 500 tirages récents du décor pour anticiper les pièces. Il tient compte des formes fréquentes dès les premiers tirages. À partir de huit résultats pour des grilles comparables, il ajuste aussi son évaluation selon les trios réussis ou bloqués. Les fins de partie signalées ont un poids plus faible. Les anciens tirages du bureau dont le décor est identifiable sont importés une seule fois. L’ancien historique 8 × 8 sans indication de décor reste dans son stockage d’origine.

Après plusieurs poses confirmées d’une même forme dans le même emplacement, l’application réutilise le décalage mesuré. Les déplacements accélèrent par paliers après des poses précises. Une correction importante ou un geste manqué ralentit ce réglage. Le bot prépare la recherche suivante pendant le glissement et la réutilise quand la capture confirme le résultat prévu. Les plans déjà calculés pour une grille et un bac identiques peuvent aussi être réutilisés après redémarrage. Cette mémoire de calcul se renouvelle à mesure que le décor est observé.

Pour reconstruire le ZIP portable, utilise Python 3.11 ou supérieur et la commande `python3 desktop/package_windows.py`. La version Windows embarque le module natif Koffi 3.5.1 sous licence MIT pour les appels à Windows. Les détails figurent dans `desktop/vendor`. Le test de bureau utilise Playwright et une session graphique. Définis la variable ELECTRON avec le chemin de l’exécutable Electron puis lance `node tests/desktop.cjs`.

## Version navigateur

1. Télécharge **BlocPilot.html**, puis ouvre-le dans Chrome ou Edge récent sur ordinateur. Ce fichier contient l’application et l’exemple. Aucune installation ni connexion à un serveur externe n’est nécessaire.
2. Choisis **Observer l’écran** puis partage uniquement la fenêtre où le jeu apparaît en entier. Si tu joues sur téléphone, tu peux partager la fenêtre de recopie du téléphone sur l’ordinateur. Sinon, utilise **Importer** ou colle une capture avec Ctrl+V. Le partage d’écran est souvent indisponible sur mobile.
3. Vérifie la grille et les trois formes avec **Aperçu**. En cas d’erreur, **Modifier** arrête le direct et permet de redessiner chaque forme dans un carré 5 × 5. Laisse vide le carré d’une pièce déjà posée. Clique sur **Analyser la position**. Relance le partage pour revenir au direct.
4. Pose toi-même la pièce indiquée sur les cases vertes. Les contours jaunes signalent les lignes et colonnes qui vont disparaître. Les coordonnées commencent à 1 en haut à gauche et indiquent le coin du rectangle contenant la forme. Un clic sur une étape affiche la position simulée avant le coup correspondant. Le menu de projection compare les variantes.
5. **Fenêtre flottante** ouvre une vue compacte au premier plan quand le navigateur le permet. **ARRÊTER L'ANALYSE** termine le calcul et la capture. Reprendre le direct nécessite une nouvelle autorisation du navigateur.

Si l’ouverture locale est bloquée, place le fichier seul dans un dossier et lance depuis ce dossier avec Python 3 installé

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Ouvre ensuite `http://127.0.0.1:8765/BlocPilot.html`. Sur Windows, la commande Python peut être `py`. Ctrl+C ferme le serveur.

## Exemple fourni

Sur la capture 9 × 9 fournie, la barre horizontale de cinq cases reste bloquée dans tous les ordres. Les deux autres pièces peuvent être posées ensemble, mais aucune de leurs positions ne libère cinq cases consécutives sur une ligne. Le panneau affiche donc **Tirage bloqué** dès le lancement sur cet exemple. Choisis la fenêtre de ta partie pour passer en direct.

## Hypothèses et limites

- Le simulateur considère les cases avec gemmes comme occupées. Il suppose que les lignes et colonnes pleines disparaissent simultanément, sans gravité, sans effacement de région et sans autre effet. Les objectifs de niveau, la valeur des gemmes, les points, le coût des bonus et les séries ne sont pas déductibles d’une seule capture. Les poids stratégiques ne représentent pas des points du jeu.
- La reconnaissance utilise en priorité le décor bleu de la capture fournie. Si le cadre ou le bac ne sont pas reconnus, elle essaie de mesurer leurs couleurs sur l’image. Ce mode suppose un cadre uni, des cases vides plates, des pièces en relief et la même disposition du bac. Les essais sur d’autres couleurs utilisent des variantes simulées. Elle estime le pas entre les cases pour des grilles de 6 à 10. La grille de 9 a été vérifiée sur la capture du décor initial. Le bureau propose aussi les profils dédiés Block Travel en 8 × 8 et bois en 10 × 10. Une autre présentation, une animation, la compression, une grille masquée ou un fond différent peuvent empêcher ou fausser la lecture. Une pièce très sombre peut être confondue avec un emplacement vide. Vérifie le résultat avant de jouer.
- Le direct échantillonne environ trois images par seconde dans le navigateur et jusqu’à six à sept sur le bureau. Il attend trois lectures stables et contrôle les transitions. Les onglets en arrière-plan peuvent être ralentis. Après plusieurs coups rapides, vérifie la position proposée. Le bouton de confirmation ne modifie rien dans le jeu.
- Les images restent en mémoire dans le navigateur. L’exemple fait partie du fichier. Seuls les tirages que tu confirmes, les positions associées et les résultats que tu renseignes sont conservés localement, dans la limite de 500 entrées. Le stockage des fichiers locaux dépend du navigateur. Les modes privés ou un déplacement du fichier peuvent limiter sa persistance.

## Stratégie et apprentissage

Le moteur essaie les ordres et les coordonnées des pièces actuelles, y compris les pièces impossibles à placer au départ mais libérées par une suppression. Il compare uniquement les séquences complètes. Chaque orientation correspond à une forme distincte, y compris dans les tirages simulés.

Le moteur privilégie les cases libres, les espaces pour les carrés 3 × 3 et les barres horizontales ou verticales de cinq cases, les contours réguliers et les suppressions multiples. Il tient aussi compte du nombre de rangées et de colonnes vides ou presque pleines. Il vérifie jusqu’à 144 positions distinctes en fin de tour en tenant compte des petites poches libres et des placements possibles pour 58 formes et orientations, complétées par les formes observées.

Il compare les dix meilleures positions sur les mêmes scénarios, jusqu’à quatre tirages supplémentaires, soit jusqu’à 15 poses en comptant les trois pièces actuelles. La simulation garde les sept meilleures suites à chaque étape et réessaie avec 28 en cas de blocage. Elle pénalise plus fortement les blocages proches. Le calcul se déroule dans un Web Worker avec une cible de 2,5 s. Seuls les scénarios évalués pour tous les candidats comptent. Le compteur du panneau indique combien de premiers tirages simulés ont pu être entièrement placés après le plan proposé. La recherche peut manquer une solution et les pièces futures restent inconnues.

Dans **Tirages observés**, confirme une fois chaque nouveau tirage réel et complet. Tu peux indiquer ensuite son résultat ou annuler une saisie. Les fréquences comptent la présence d’une forme au moins une fois par tirage. Les intervalles de Wilson à 95 % sont indicatifs si les tirages dépendent les uns des autres. Une prévision simple vérifie si la forme historiquement la plus fréquente apparaît dans le tirage suivant confirmé.

Sans historique, les scénarios de test couvrent les 58 formes du catalogue dès le prochain tirage. Dès quatre observations comparables, le moteur rejoue aussi jusqu’à 20 séries de quatre tirages de l’historique, en gardant au moins huit scénarios de test. Il filtre par taille de grille et privilégie les taux d’occupation proches à 12 points près si au moins 16 observations conviennent. Il conserve les trois pièces ensemble. Les tirages filtrés peuvent provenir de parties différentes. Aucun générateur uniforme ni système de sac n’est supposé. Un blocage simulé ne constitue pas une probabilité de défaite.

## Entraîner BlocPilot

**Le profil entraîné est déjà actif dans la version 2.3.** Pour jouer, ouvre simplement **Lancer BlocPilot.cmd**. Le calcul du prochain coup reste local.

Pour lancer une nouvelle expérience sous Windows, extrais le ZIP du dépôt et double-clique sur **Entrainer BlocPilot.cmd**. Le premier lancement utilise le même téléchargement vérifié que le bot. La simulation peut occuper plusieurs cœurs du processeur pendant plusieurs minutes. Elle ne lit aucune capture, ne déplace jamais la souris et n’utilise aucun historique personnel. Elle fonctionne sans ouvrir le jeu.

1. À la fin, ouvre le nouveau sous-dossier de **resultats** et lis **bilan.txt**.
2. Si le nouveau profil passe les contrôles, le dossier contient aussi une copie **BlocPilot**. Ouvre son **Lancer BlocPilot.cmd** pour essayer cette version. L’ancienne copie reste intacte.
3. Sinon, le dossier contient seulement le bilan et le rapport détaillé. Tu peux continuer à jouer avec ta version actuelle.

Tu peux aussi lancer l’entraînement sur **[GitHub Actions](https://github.com/milaujan052-glitch/bot-block-blast/actions/workflows/entrainement.yml)** sans utiliser ton PC. Clique sur **Run workflow**, laisse la graine vide pour de nouvelles parties puis valide. Ouvre l’exécution terminée et télécharge son archive **BlocPilot-entrainement** dans **Artifacts**. Elle contient le même bilan et, si le candidat a été retenu, le nouveau bot. GitHub conserve cette archive 14 jours. Chaque exécution démarre avec le profil de la branche choisie. Le workflow se lance à la demande et ne modifie jamais le dépôt.

Avec Node 24, la même commande est `node training/train.cjs`. Un entier en argument fixe la graine des tirages pour reproduire une expérience avec les mêmes coefficients de départ. Le rapport donne les coefficients et les scores par partie. La commande refuse de réécrire un dossier de résultats existant.

### Comment les réglages sont choisis

Le programme fait varier huit coefficients, dont le coût des angles et des frontières entre cases pleines et vides. Sur une grille 9 × 9, dix variantes jouent les mêmes 64 parties à chaque génération, pendant six générations. Les trois meilleures servent de base aux variantes suivantes. Cette première phase utilise une recherche accélérée. Le moteur complet départage ensuite les trois finalistes sur 12 parties de la phase d’entraînement.

Le gagnant affronte le profil de départ sur 80 parties inédites, avec les mêmes pièces dans le même ordre. Dans 40 parties, les pièces sont échantillonnées parmi les 58 formes et orientations du catalogue. Dans les 40 autres, une grande pièce est imposée tous les trois tirages. Ce sont deux scénarios de test. La distribution réelle du jeu reste inconnue.

Chaque partie s’arrête au blocage ou après 36 tirages complets. Le test applique le plan d’un tirage entier, sans historique ni limite de temps. En direct, le bot refait un calcul après chaque pose et dispose d’un temps limité. Le profil passe le contrôle s’il gagne plus de 3 % sur le total, sans recul dans aucun des deux groupes, avec une borne basse positive pour l’intervalle approximatif à 95 % sur la différence moyenne par partie.

### Comparaison avec la version 2.2

Avec la graine 23001, le profil retenu a posé **1 972 tirages complets contre 1 703** sur ces 80 parties, soit 15,8 % de plus. Il a fait mieux 46 fois, moins bien 24 fois et égalité 10 fois. Il a atteint la limite de 36 tirages dans 31 parties contre 16. Ces résultats mesurent la survie en simulation et ne garantissent pas une hausse du score dans le jeu. Le [rapport détaillé](benchmarks/2.3.0.json) donne pour chaque partie le résultat de la version 2.2 puis celui de la version 2.3.

### Vérification du moteur 2.5

Sur 16 parties synthétiques 9 × 9 avec les mêmes tirages et un plafond de 24 trios par partie (graine 241025), la recherche complète a posé 374 trios, contre 331 avec la version précédente. Ces parties utilisent le catalogue de test et ne mesurent pas le score sur le jeu Windows. La vidéo du décor en bois sert à vérifier sept poses, deux renouvellements du bac et quatre largeurs d’image.

## Développement

- `src/rules.js` contient les masques de lignes et le simulateur. `model.js`, `strategy.js` et `worker.js` assurent l’estimation et la recherche.
- `src/capture.js` gère les sources. `vision.js` localise le cadre, lit les cases et reconstruit les pièces.
- `src/advice.js`, `app.js`, `editor.js`, `index.html` et `style.css` forment l’interface.
- `build.py` assemble le fichier autonome avec la bibliothèque standard de Python 3. Lancer les commandes à la racine du dépôt. Les tests utilisent Node 24, Python avec Pillow pour les images, Playwright pour Node et Chromium pour le navigateur. Définir la variable CHROMIUM si le navigateur est installé ailleurs que dans /usr/bin/chromium.

```sh
python3 build.py
node tests/run.cjs
node --test tests/automatic.cjs tests/training.cjs tests/memory.cjs
node tests/video.cjs
node tests/wood-video.cjs
node tests/ui.cjs
node tests/stream.cjs
```

Le test vidéo utilise FFmpeg pour vérifier les six glissements de `video block blast.mp4` et leurs plateaux résultants, y compris les lectures à 400, 320 et 256 pixels de large. Les tests comparent le simulateur à un modèle matriciel indépendant, examinent des parties simulées et vérifient la capture à cinq échelles. Les tests navigateur servent le fichier localement. Un flux vidéo de test remplace le sélecteur de fenêtre du système.
