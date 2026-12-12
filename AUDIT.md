# Audit du projet Auchon

Audit réalisé avant correction. Les statuts ci-dessous seront mis à jour au fil de la phase 2.

## Constats

### A01 — Dépendances vulnérables
- **Fichier / zone :** `package.json`, arbre npm installé.
- **Problème et impact :** `npm audit --omit=dev` relève 11 vulnérabilités (5 critiques, 3 élevées, 3 modérées), dont une vulnérabilité critique Capacitor Android/iOS et des vulnérabilités transitives dans les outils du projet. Les plages actuelles permettent des versions corrigées.
- **Sévérité :** Critique.
- **Correction prévue :** mettre à jour les dépendances dans leurs plages compatibles, retirer les dépendances serveur inutilisées, puis versionner un `package-lock.json` vérifié par un nouvel audit.
- **Statut :** Non corrigé en totalité — mise à jour des dépendances Capacitor et retrait des dépendances inutilisées; `npm audit --omit=dev` ne relève plus aucune vulnérabilité. Deux avis modérés persistent dans `glob`/`minimatch`, transitifs de `@capacitor/cli` (outil de développement). Leur correctif disponible exige un changement de version majeur dans la chaîne `rimraf`/`glob`; aucun override incompatible n’a été forcé.

### A02 — Règles Firestore proposées trop permissives
- **Fichier / zone :** `FIREBASE_SECURITY.md`, règles des collections `sharedLists` et `public_recipes`.
- **Problème et impact :** les règles proposées autorisent tout utilisateur authentifié à modifier tout document de ces collections. Le texte les présente pourtant comme sûres. L’application utilise actuellement uniquement `/users/{uid}`.
- **Sévérité :** Majeure.
- **Correction prévue :** fournir une politique versionnée en refus par défaut, limitée au propriétaire pour `/users/{uid}`, et corriger la documentation pour ne pas suggérer les accès partagés non implémentés.
- **Statut :** Corrigé — règles versionnées dans `firestore.rules`, refus par défaut et documentation corrigée.

### A03 — Paramètres WebView trop permissifs et configuration journalisée
- **Fichier / zone :** `capacitor.config.json`, `firebase-config.js`, `www/firebase-config.js`, `firebase-sync.js`, `www/firebase-sync.js`.
- **Problème et impact :** le débogage WebView et le contenu mixte HTTP sont explicitement activés pour Android sans besoin constaté. Le code journalise également l’objet Firebase complet dans la console. La configuration Web Firebase est publique par conception, mais son affichage complet n’apporte rien et les protections serveur restent indispensables.
- **Sévérité :** Majeure.
- **Correction prévue :** désactiver le débogage WebView et le contenu mixte, supprimer les journaux de configuration et documenter les restrictions de clé et règles Firebase.
- **Statut :** Corrigé — contenu mixte et débogage WebView désactivés; journaux de configuration retirés.

### A04 — Les modifications de catalogue désynchronisent la liste
- **Fichier / zone :** `app.js`, `www/app.js`, méthodes `deleteProduct`, `saveProductEdit`, `saveCategoryEdit` et `deleteCategoryConfirmed`.
- **Problème et impact :** supprimer un produit laisse son entrée dans la liste de courses. Renommer une catégorie ne met pas à jour les catégories déjà enregistrées dans la liste; supprimer une catégorie laisse des entrées orphelines. Renommer un produit vers un nom existant peut écraser les quantités de cet autre produit.
- **Sévérité :** Majeure.
- **Correction prévue :** maintenir la cohérence du catalogue et de la liste à chaque suppression/renommage, préserver les quantités et réaffecter les articles d’une catégorie supprimée sans perte de données.
- **Statut :** Corrigé — suppressions/renommages répercutés dans la liste; les produits d’une catégorie supprimée sont déplacés vers « Autres » ou la première catégorie restante.

### A05 — Noms en double et clés d’objet dangereuses
- **Fichier / zone :** `app.js`, `www/app.js`, état `shoppingList`, `addProduct`, groupement des catégories.
- **Problème et impact :** la liste est indexée par nom dans un objet JavaScript ordinaire. Deux produits de même nom dans des catégories différentes sont confondus; certains noms comme `__proto__` ou `constructor` peuvent interagir avec le prototype de l’objet et produire des états incorrects.
- **Sévérité :** Majeure.
- **Correction prévue :** utiliser des dictionnaires sans prototype pour les données indexées par entrée utilisateur, normaliser les noms pour les doublons et refuser les doublons à la création/édition.
- **Statut :** Corrigé — doublons normalisés regroupés au chargement avec quantités cumulées; créations/renommages en doublon refusés; les clés de liste spéciales sont traitées comme des propriétés propres.

### A06 — Sélection globale des ingrédients de recette inopérante
- **Fichier / zone :** `app.js`, `setupEventListeners`, `showRecipeDetails` et `toggleSelectAllIngredients`.
- **Problème et impact :** le bouton « Tout sélectionner » reçoit deux gestionnaires de clic dans cette variante et les cases ne reçoivent pas l’index attendu par `toggleSelectAllIngredients`. L’action ne sélectionne donc pas les ingrédients correctement. La variante `www/app.js` renseigne l’index, ce qui révèle une divergence entre les deux applications.
- **Sévérité :** Majeure.
- **Correction prévue :** garder un seul gestionnaire et fournir les index nécessaires; ajouter un test de sélection/désélection.
- **Statut :** Corrigé — gestionnaire unique et index présent sur chaque case; sélection et désélection couvertes par les tests.

### A07 — La synchronisation peut perdre des mises à jour rapprochées
- **Fichier / zone :** `firebase-sync.js`, `www/firebase-sync.js`, `syncSaveToCloud`.
- **Problème et impact :** le délai anti-écriture ignore un événement de sauvegarde sans conserver de sauvegarde différée. Une dernière modification effectuée dans cette fenêtre peut rester uniquement sur l’appareil. Les écritures concurrentes peuvent aussi finir dans un ordre différent de celui des modifications.
- **Sévérité :** Majeure.
- **Correction prévue :** remplacer le rejet par une file/déduplication différée qui conserve le dernier état et sérialise les écritures; rendre les horodatages locaux monotones.
- **Statut :** Corrigé — sauvegardes dédupliquées après un court délai, dernier état conservé et écritures sérialisées; horodatages locaux monotones.

### A08 — Une sauvegarde locale invalide peut empêcher le démarrage
- **Fichier / zone :** `app.js`, `www/app.js`, `loadOrInitializeData`.
- **Problème et impact :** `JSON.parse` des données locales n’est pas protégé. Une valeur tronquée ou corrompue arrête l’initialisation et rend l’application inutilisable.
- **Sévérité :** Majeure.
- **Correction prévue :** valider la structure chargée, sauvegarder la valeur invalide pour récupération et afficher une erreur explicite avant de revenir à un état initial utilisable.
- **Statut :** Corrigé — sauvegarde des données invalides sous `shoppingListDataCorruptBackup`, journalisation et message explicite avant chargement des valeurs par défaut.

### A09 — Les mises à jour distantes ne rafraîchissent pas toute l’interface
- **Fichier / zone :** `app.js`, `www/app.js`, écouteur `app:remoteUpdate`.
- **Problème et impact :** après un remplacement distant des catégories, le sélecteur de catégories n’est pas reconstruit et l’index de catégorie sélectionné peut désigner une autre catégorie.
- **Sévérité :** Mineure.
- **Correction prévue :** préserver la sélection par identifiant, la réconcilier avec les catégories reçues et rafraîchir le sélecteur et les vues dépendantes.
- **Statut :** Corrigé — sélection conservée par identifiant, sélecteur et vues rafraîchis après remplacement distant.

### A10 — Le bouton d’authentification est déclenché par trois événements
- **Fichier / zone :** `firebase-sync.js`, `www/firebase-sync.js`, `initializeAuthListeners`.
- **Problème et impact :** le même traitement est attaché à `click`, `touchstart` et `pointerdown`. Un tap peut ouvrir plusieurs fois la modale ou répéter une confirmation de déconnexion.
- **Sévérité :** Majeure.
- **Correction prévue :** s’appuyer sur l’événement `click` compatible avec les entrées tactiles modernes et tester le parcours d’authentification.
- **Statut :** Corrigé — parcours d’authentification déclenché uniquement par `click`, compatible avec les entrées tactiles.

### A11 — Copier/partager ne sont pas accessibles depuis l’interface
- **Fichier / zone :** `index.html`, `www/index.html`, méthodes `exportShoppingList` / `shareShoppingList` et `README.md`.
- **Problème et impact :** les zones `.shopping-actions` sont vides et aucun gestionnaire n’appelle ces méthodes. La copie dépend en outre de `navigator.clipboard` et référence un bouton `exportBtn` absent; la documentation annonce aussi des fonctions de thème/réinitialisation absentes de l’application.
- **Sévérité :** Mineure.
- **Correction prévue :** relier des boutons de copie/partage avec retours d’erreur adaptés et retirer les affirmations documentaires qui ne correspondent pas aux fonctionnalités existantes.
- **Statut :** Corrigé — boutons Copier/Partager reliés, fallback de presse-papiers et erreurs explicites.

### A12 — Tests et lint JavaScript absents
- **Fichier / zone :** `package.json`, suite de tests.
- **Problème et impact :** `npm test` échoue avec « no test specified », aucun script lint n’existe et l’unique test Android est l’exemple trivial `2 + 2`. Les comportements de l’application Web ne sont pas couverts.
- **Sévérité :** Majeure.
- **Correction prévue :** ajouter des tests ciblés avec les outils Node intégrés et un lint JavaScript, couvrant les cas corrigés et les fonctionnalités de recherche/création/ordre.
- **Statut :** Corrigé — suite Node de 24 tests ciblant les deux variantes, tests de synchronisation et script ESLint ajoutés.

### A13 — Commande serveur morte et verrou npm exclu
- **Fichier / zone :** `package.json`, `.gitignore`.
- **Problème et impact :** `start-server` pointe vers `server/server.js`, fichier absent; `express` et `cors` ne sont utilisés par aucun serveur. `package-lock.json` est ignoré, ce qui empêche de reproduire précisément l’arbre npm.
- **Sévérité :** Mineure.
- **Correction prévue :** retirer la commande et dépendances inutilisées, conserver la commande existante `serve-www`, puis inclure le verrou npm.
- **Statut :** Corrigé — commande morte et dépendances serveur retirées; `package-lock.json` versionnable et créé.

### A14 — Contrôles sans nom accessible
- **Fichier / zone :** `index.html`, `www/index.html`, boutons/icônes générés dans les deux `app.js`.
- **Problème et impact :** plusieurs contrôles icône seule n’ont qu’un `title` ou aucun nom accessible (connexion, recherche, fermeture, édition, quantité et suppression); les champs reposent souvent uniquement sur leur placeholder.
- **Sévérité :** Mineure.
- **Correction prévue :** ajouter des noms accessibles `aria-label`/labels explicites aux contrôles et champs concernés, sans modifier leur apparence.
- **Statut :** Corrigé — champs, boutons à icône seule, commandes de liste et boutons générés dotés de noms accessibles.

### A15 — Sources Web en double et divergentes
- **Fichier / zone :** `app.js` / `www/app.js`, `index.html` / `www/index.html`, `styles.css` / `www/styles.css`, fichiers `firebase-sync.js`.
- **Problème et impact :** les sources racine et `www/` sont suivies séparément et ont déjà divergé (sommaire produits, index de recette, événements). Une correction appliquée à une seule variante peut ne pas atteindre Netlify ou Capacitor.
- **Sévérité :** Mineure.
- **Correction prévue :** limiter les corrections fonctionnelles aux deux variantes suivies et ajouter des tests comparatifs. La consolidation des deux interfaces est reportée car elles n’ont pas les mêmes fonctionnalités et une fusion automatique ferait perdre des comportements.
- **Statut :** Non corrigé — consolidation risquée hors d’une refonte dédiée.

### A16 — Règles Firebase réellement déployées non vérifiables
- **Fichier / zone :** configuration Firebase/Firestore externe au dépôt.
- **Problème et impact :** aucune règle Firestore ni configuration de déploiement n’est versionnée. Le dépôt ne permet pas de confirmer que la console Firebase applique les règles annoncées; les données peuvent être exposées si le projet distant autorise l’accès public.
- **Sévérité :** Majeure.
- **Correction prévue :** ajouter une règle locale restrictive et documenter sa publication. La publication/validation dans la console du projet reste une opération externe non vérifiable depuis ce dépôt.
- **Statut :** Non corrigé en totalité — règles locales restrictives ajoutées et consignes publiées; leur déploiement dans la console Firebase externe ne peut pas être vérifié depuis le dépôt.

### A17 — Avertissements de migration Android
- **Fichier / zone :** `android/gradle.properties`, configuration Gradle/Capacitor.
- **Problème et impact :** `test assembleDebug` réussit, mais Gradle signale plusieurs propriétés Android dépréciées et l’usage de `flatDir`. Leur comportement futur peut changer lors d’une mise à niveau du plugin Android.
- **Sévérité :** Mineure.
- **Correction prévue :** conserver les réglages de compatibilité actuels; planifier leur retrait lors d’une mise à niveau Gradle/Capacitor dédiée, puis revérifier l’APK.
- **Statut :** Non corrigé — changement non nécessaire au correctif fonctionnel, risque de modifier la configuration Android.

## Vérifications initiales

- `npm run build` : réussi (synchronisation Capacitor).
- `android/gradlew.bat test assembleDebug` : réussi; le test Android existant est un test d’exemple sans couverture applicative.
- `npm test` : échec, script placeholder.
- `npm run lint` : échec, script absent.
- `npm audit --omit=dev` : 11 vulnérabilités (5 critiques, 3 élevées, 3 modérées).
- Vérification HTML/JS : aucun ID dupliqué; `addProductBtn` et `exportBtn` manquent, les autres absences relevées dans `www` sont des éléments optionnels vérifiés.

## Ordre prioritaire des corrections

1. **A01, A02, A03, A16** — dépendances, règles Firestore, WebView et validation du déploiement distant.
2. **A04, A05, A08** — cohérence du catalogue/liste, noms spéciaux et récupération des données locales.
3. **A07, A09, A10** — synchronisation et mises à jour multi-appareils.
4. **A06** — sélection des ingrédients de recette.
5. **A11, A14** — partage/copie et accessibilité.
6. **A12, A13** — tests, lint, scripts et verrouillage des dépendances.
7. **A15, A17** — consolidation des sources et migration Gradle.

## Vérification finale et points restant

- `npm test` : réussi, 24 tests.
- `npm run lint` : réussi.
- `npm run build` : réussi (`cap sync`).
- `android/gradlew.bat test assembleDebug` : réussi avec le JDK 21 intégré à Android Studio. Gradle conserve les avertissements de dépréciation décrits en A17.
- `npm audit --omit=dev` : 0 vulnérabilité.
- `npm audit` : 2 vulnérabilités modérées, limitées aux dépendances de développement transitives de Capacitor CLI (A01).
- A01, A16, A15 et A17 sont les seuls points non entièrement corrigés; les raisons sont consignées ci-dessus.
