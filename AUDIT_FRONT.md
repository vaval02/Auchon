# Audit front / design mobile Auchon

Audit initial effectué avant les changements de présentation. L’application est évaluée pour un usage mobile de 360 à 430 px, à une main.

## Constats

### AF01 — Les deux feuilles de style n’offrent pas la même interface
- **Fichier concerné :** `styles.css`, `www/styles.css`.
- **Problème :** les tokens, espacements, tailles de titres et règles de responsive diffèrent. Par exemple, le rayon de bordure principal vaut 8 px dans la feuille racine et 14 px dans `www/`; la feuille `www/` impose en plus une taille de police uniforme à tous les descendants. L’apparence dépend donc du point d’entrée utilisé.
- **Sévérité :** Majeure.
- **Correction prévue :** unifier les tokens et les règles mobiles importantes dans les deux feuilles sans supprimer les variantes de structure HTML.
- **Statut :** Corrigé — tokens et règles mobiles alignés dans les deux feuilles, sans supprimer leurs différences structurelles.

### AF02 — Plusieurs cibles tactiles sont trop petites
- **Fichier concerné :** `styles.css`, `www/styles.css`, boutons générés dans `app.js`, `www/app.js`.
- **Problème :** à 390 px, les boutons de recherche font 36×36 px; le bouton de connexion fait 38×38 px. Les cases à cocher font 20×20 px, des boutons d’édition environ 29×29 px et des actions de catégorie environ 27×34 px. Ils sont difficiles à toucher en magasin.
- **Sévérité :** Majeure.
- **Correction prévue :** atteindre au moins 44×44 px sur les contrôles interactifs, en agrandissant les zones cliquables sans alourdir les icônes.
- **Statut :** Corrigé — commandes et cases à cocher agrandies; mesures finales confirmées à 360, 390 et 430 px.

### AF03 — La navigation principale est hors de portée du pouce
- **Fichier concerné :** `www/styles.css`, `styles.css`, `index.html`, `www/index.html`.
- **Problème :** les onglets Produits/Recettes/Liste sont en haut de l’écran. Sur un téléphone utilisé à une main, changer de section oblige à remonter le pouce; les onglets sont aussi séparés du contenu par la barre de catégorie et la recherche.
- **Sévérité :** Majeure.
- **Correction prévue :** placer la navigation principale dans une barre fixe en bas, avec zone sûre pour l’indicateur d’accueil, et réserver l’espace correspondant au contenu défilant.
- **Statut :** Corrigé — navigation fixe en bas, avec états ARIA synchronisés et marge réservée au contenu.

### AF04 — Le contenu utile est trop étroit sur les petits écrans
- **Fichier concerné :** `www/styles.css`, `styles.css`.
- **Problème :** les marges de `.main-content` et de `.tab-content` s’additionnent. La recherche ne fait que 302 px de large à 390 px (champ de 214 px) et 272 px à 360 px (champ de 183 px). Les cartes et libellés perdent de l’espace sans bénéfice ergonomique.
- **Sévérité :** Majeure.
- **Correction prévue :** réduire et harmoniser les marges mobiles, conserver une gouttière confortable et laisser la recherche exploiter presque toute la largeur.
- **Statut :** Corrigé — marges mobiles harmonisées; recherche mesurée à 323 px sur 360 px et 352 px sur 390 px.

### AF05 — L’occupation de l’écran et les zones sûres ne sont pas adaptées aux téléphones
- **Fichier concerné :** `index.html`, `www/index.html`, `www/styles.css`, `styles.css`.
- **Problème :** le viewport ne déclare pas `viewport-fit=cover`; l’application dimensionne son conteneur avec `100vh` et ne réserve pas les zones d’encoche et de barre système. Les modales centrées peuvent aussi devenir difficiles à parcourir quand le clavier virtuel réduit la hauteur disponible.
- **Sévérité :** Majeure.
- **Correction prévue :** adopter les unités dynamiques de viewport, les insets `safe-area` et une disposition de modale défilante qui conserve les champs et actions visibles.
- **Statut :** Corrigé — viewport dynamique, insets de zones sûres et modales défilantes; le redimensionnement avec clavier virtuel reste à confirmer sur appareil réel.

### AF06 — Le contraste du vert principal est insuffisant pour les textes blancs
- **Fichier concerné :** `www/styles.css`, `styles.css`.
- **Problème :** le vert `#4CAF50` et surtout le vert clair `#81C784` sont employés comme fonds de contrôles avec du texte ou des icônes blancs. Leur contraste n’atteint pas le seuil WCAG AA de 4,5:1 pour du texte normal.
- **Sévérité :** Majeure.
- **Correction prévue :** choisir un vert principal plus sombre pour les actions et réserver le vert clair aux fonds accompagnés d’un texte sombre; vérifier les contrastes des états actifs et secondaires.
- **Statut :** Corrigé — palette assombrie pour les actions; textes foncés sur les fonds verts clairs.

### AF07 — Le focus clavier et les préférences d’affichage ne sont pas cohérents
- **Fichier concerné :** `www/styles.css`, `styles.css`.
- **Problème :** les champs ont un style de focus, mais aucun style `:focus-visible` cohérent ne signale le focus des boutons, onglets et contrôles générés. Un thème sombre existe seulement via la classe `body.dark-mode`, sans commande visible ni adaptation au thème du téléphone.
- **Sévérité :** Mineure.
- **Correction prévue :** ajouter un indicateur de focus visible et suivre automatiquement la préférence système sombre, tout en respectant une classe de thème explicite existante.
- **Statut :** Corrigé — focus visible, thème système automatique et surcharge explicite `body.light-mode`.

### AF08 — Les barres de défilement sont masquées globalement
- **Fichier concerné :** `www/styles.css`, `styles.css`.
- **Problème :** les règles globales suppriment la visibilité des barres de défilement, y compris pour les listes et onglets horizontaux. Le geste de défilement reste possible, mais l’utilisateur ne voit pas qu’une zone continue hors écran.
- **Sévérité :** Mineure.
- **Correction prévue :** conserver le défilement tactile natif, mais ne pas masquer systématiquement les indicateurs utiles; éviter d’ajouter des gestes personnalisés qui entreraient en conflit avec le scroll vertical.
- **Statut :** Corrigé — barres de défilement fines et visibles, défilement tactile natif conservé.

### AF09 — Les animations de liste se rejouent à chaque rendu
- **Fichier concerné :** `www/styles.css`, `styles.css`, `app.js`, `www/app.js`.
- **Problème :** chaque produit, recette et article de liste reçoit une animation d’entrée. La recherche reconstruit toute la liste à chaque frappe; ces animations répétées ajoutent du mouvement et du travail de rendu, surtout sur une liste longue.
- **Sévérité :** Mineure.
- **Correction prévue :** retirer l’animation systématique des lignes, garder des retours tactiles/transitions courts et respecter `prefers-reduced-motion`.
- **Statut :** Corrigé — animations d’entrée des lignes supprimées et préférence de mouvement réduit prise en charge.

### AF10 — Certains contrôles sont petits ou ambigus malgré des retours existants
- **Fichier concerné :** `www/styles.css`, `styles.css`, `index.html`, `www/index.html`.
- **Problème :** les retours d’erreur et confirmations existent mais utilisent des alertes bloquantes; les titres et actions iconographiques restent visuellement discrets. Les états vides et la confirmation des actions destructives sont déjà présents, et la sauvegarde locale est synchrone.
- **Sévérité :** Mineure.
- **Correction prévue :** clarifier la hiérarchie visuelle, rendre les états actifs/pressés évidents et remplacer les alertes d’information/validation par des retours non bloquants; garder les confirmations des actions destructives et les états vides existants.
- **Statut :** Corrigé — notifications accessibles et non bloquantes ajoutées pour validations, erreurs et succès; `confirm()` reste réservé aux actions destructives.

## Priorité des corrections

1. **AF03, AF05** — navigation à portée du pouce, zones sûres et viewport/clavier.
2. **AF02, AF04, AF06** — cibles tactiles, largeur du contenu et contraste.
3. **AF01, AF07** — cohérence du design system et accessibilité du focus/thème.
4. **AF08, AF09, AF10** — défilement, fluidité et retours visuels.

## Vérification finale

- Émulation navigateur à 360×800, 390×844 et 430×932 : aucun débordement horizontal; navigation fixe au bas du viewport.
- Recherche mesurée à 323 px sur 360 px et 352 px sur 390 px; les boutons de recherche atteignent 44×44 px après correction.
- Vérification de l’état ARIA et de l’affichage du panneau lors d’un changement d’onglet; aucune simulation clavier matériel ou mobile réel n’est disponible.
- `npm test` : 24 tests réussis; `npm run lint` et `npm run build` réussis.
- Le clavier virtuel et les insets de zones sûres dépendent du WebView/appareil; les styles sont en place, mais une validation matérielle reste conseillée.
