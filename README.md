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

Le bot compare la position visible à celle du calcul juste avant le clic. Il prend une case pleine de la forme et estime la hauteur au-dessus du curseur à 3,4 cases d’après la vidéo fournie. Il vérifie visuellement l’alignement et corrige le mouvement si nécessaire. Si l’alignement reste incertain, il tente un retour au bac. Après chaque pose, trois lectures consécutives doivent confirmer la grille et les pièces attendues. À la fin du tirage, il attend trois nouvelles pièces. Une perte de focus, un trajet masqué ou une pose non confirmée dans les cinq secondes interrompt le jeu automatique.

La fenêtre choisie doit accepter la souris et les glissements Windows. Une recopie de téléphone en lecture seule permet le conseil. Une variante graphique ou une animation peut entraîner une erreur de placement. La saisie automatique est réservée au direct sous Windows x64. Les exemples et les images importées servent à l’analyse.

La case **Toujours au premier plan** maintient le panneau visible pendant que tu joues. **Mémoriser ce tirage** ajoute un tirage complet à l’historique local de cette application. Confirme seulement des tirages réels. L’historique de la version navigateur est indépendant. La version navigateur ci-dessous permet aussi de corriger les cases manuellement et de comparer les variantes.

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
- La reconnaissance est calibrée sur le cadre bleu marine, les couleurs des cases et la position relative du bac de la capture fournie. Elle estime le pas entre les cases pour des grilles de 6 à 10. Seule la grille de 9 a été vérifiée sur une image réelle. Une autre présentation, une animation, la compression, une grille masquée ou un fond différent peuvent empêcher ou fausser la lecture. Une pièce très sombre peut être confondue avec un emplacement vide. Vérifie le résultat avant de jouer.
- Le direct échantillonne environ trois images par seconde. Il attend trois lectures stables et contrôle les transitions. Les onglets en arrière-plan peuvent être ralentis. Après plusieurs coups rapides, vérifie la position proposée. Le bouton de confirmation ne modifie rien dans le jeu.
- Les images restent en mémoire dans le navigateur. L’exemple fait partie du fichier. Seuls les tirages que tu confirmes, les positions associées et les résultats que tu renseignes sont conservés localement, dans la limite de 500 entrées. Le stockage des fichiers locaux dépend du navigateur. Les modes privés ou un déplacement du fichier peuvent limiter sa persistance.

## Stratégie et apprentissage

Le moteur essaie les ordres et les coordonnées des pièces actuelles, y compris les pièces impossibles à placer au départ mais libérées par une suppression. Il compare uniquement les séquences complètes. Chaque orientation correspond à une forme distincte, y compris dans les tirages simulés.

Un premier tri privilégie les cases libres, les grands espaces, les lignes presque remplies et les suppressions multiples. Jusqu’à 80 fins de tour distinctes sont évaluées en détail selon la fragmentation, les petites poches libres et le nombre de placements sur un catalogue initial de 58 formes et orientations, enrichi des observations. Ce catalogue est hypothétique. Les sept meilleures positions au maximum sont comparées sur les mêmes scénarios pour deux tirages supplémentaires, par recherche en faisceau de largeur six. Le temps cible est de 2,5 s par recherche. Le calcul se déroule dans un Web Worker. La recherche du tirage actuel signale toute interruption par la limite de temps. La projection future est approximative et peut manquer des solutions.

Dans **Tirages observés**, confirme une fois chaque nouveau tirage réel et complet. Tu peux indiquer ensuite son résultat ou annuler une saisie. Les fréquences comptent la présence d’une forme au moins une fois par tirage. Les intervalles de Wilson à 95 % sont indicatifs si les tirages dépendent les uns des autres. Une prévision simple vérifie si la forme historiquement la plus fréquente apparaît dans le tirage suivant confirmé.

Avant 12 tirages comparables, huit scénarios fixes éprouvent les plans. Ensuite, le moteur rejoue jusqu’à 16 paires de tirages de l’historique de même taille de grille, en privilégiant les taux d’occupation proches à 12 points près si au moins 16 observations conviennent. Il conserve les trois pièces ensemble. Les tirages filtrés peuvent provenir de parties différentes. Aucun générateur uniforme ni système de sac n’est supposé. L’historique adapte les scénarios, les coefficients de stratégie restent fixes. Un blocage simulé ne constitue pas une probabilité de défaite.

## Développement

- `src/rules.js` contient les masques de lignes et le simulateur. `model.js`, `strategy.js` et `worker.js` assurent l’estimation et la recherche.
- `src/capture.js` gère les sources. `vision.js` localise le cadre, lit les cases et reconstruit les pièces.
- `src/advice.js`, `app.js`, `editor.js`, `index.html` et `style.css` forment l’interface.
- `build.py` assemble le fichier autonome avec la bibliothèque standard de Python 3. Lancer les commandes à la racine du dépôt. Les tests utilisent Node 22 ou plus récent, Python avec Pillow pour les images, Playwright pour Node et Chromium pour le navigateur. Définir la variable CHROMIUM si le navigateur est installé ailleurs que dans /usr/bin/chromium.

```sh
python3 build.py
node tests/run.cjs
node --test tests/automatic.cjs
node tests/video.cjs
node tests/ui.cjs
node tests/stream.cjs
```

Le test vidéo utilise FFmpeg pour vérifier les six glissements de `video block blast.mp4` et leurs plateaux résultants. Les tests comparent le simulateur à un modèle matriciel indépendant, examinent des parties simulées et vérifient la capture à cinq échelles. Les tests navigateur servent le fichier localement. Un flux vidéo de test remplace le sélecteur de fenêtre du système.
