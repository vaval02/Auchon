# Configuration Firebase sécurisée

## Important : règles Firestore

Le dépôt contient `firestore.rules`, qui correspond à l'accès utilisé par l'application : un document `users/{uid}` par compte. Les autres collections sont refusées par défaut.

---

## 📋 Accédez aux règles

1. Allez sur https://console.firebase.google.com
2. Sélectionnez votre projet `courses-b3e0e`
3. À gauche : **Firestore Database**
4. Cliquez l'onglet **"Rules"**

---

## Règles du dépôt

Déployez ces règles depuis la console Firebase ou avec la Firebase CLI après avoir vérifié le projet cible :

```firestore
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

Le dépôt ne configure pas encore de projet Firebase par défaut. Ne publiez pas ces règles avant d'avoir confirmé le projet dans la console.

---

## 📝 Ce que ça signifie

| Règle | Effet |
|-------|-------|
| `request.auth.uid == uid` | Seulement l'utilisateur propriétaire peut voir/modifier |
| `/users/{uid}` | Seul le compte propriétaire peut lire ou modifier son document |
| Toute autre collection | Refusée par défaut |

---

## Publier et vérifier

1. Vérifiez que le projet Firebase sélectionné est le bon.
2. Vérifiez que les règles correspondent au contenu de `firestore.rules`.
3. Cliquez **"Publish"**
4. Attendez confirmation

---

## 🛡️ Vérification de sécurité

### Test 1: Authentification requise
```javascript
// Ouvrez la console (F12) et testez:
db.collection('users').doc('random-uid').get()
// ❌ Erreur: Permission denied (attendu)
```

### Test 2: Accès utilisateur
```javascript
// Si vous êtes loggé comme user1:
db.collection('users').doc(user1_uid).get()
// ✅ Fonctionne!

db.collection('users').doc(autre_user_uid).get()
// ❌ Permission denied (sécurité OK)
```

---

## 🔓 Règles permissives (ATTENTION: Danger!)

⚠️ **NE PAS UTILISER EN PRODUCTION** :

```firestore
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true;  // ❌ TRÈS DANGEREUX!
    }
  }
}
```

Cela permet à **n'importe qui** de lire/modifier/supprimer toutes les données!

---

## 📱 Pour Android

Firebase gère automatiquement l'authentification. Tant que les règles sont bonnes, Android ne peut voir que **ses propres données**.

---

## 📱 Pour iPhone (PWA)

**Même règles Firebase** : L'app web utilise le même Firestore.

La sécurité est garantie par :
- ✅ Authentification email/password
- ✅ Règles Firestore (`request.auth.uid`)
- ✅ Tokens JWT automatiques

---

## 🔄 Workflow de sécurité

```
1. Utilisateur se connecte
2. Firebase Auth crée un JWT token
3. Token envoyé avec chaque requête
4. Firestore vérifie: ce user_id = ce token_id?
5. Si oui ✅ → Autorisé
6. Si non ❌ → Permission denied
```

---

## 🚨 Indices de problèmes

| Symptôme | Cause |
|----------|-------|
| **"Permission denied"** | Règles Firestore mal configurées |
| **Données de l'autre user visibles** | Règles trop permissives |
| **Pas d'erreur mais rien ne sauvegarde** | Vérifiez Firebase config |
| **App très lente** | Trop de listeners Firestore actifs |

---

## 💡 Conseils de sécurité

1. **Protégez votre projet Firebase**
   - La configuration cliente Firebase est visible dans l'application par conception.
   - Restreignez les clés API et protégez les données avec les règles Firestore et Firebase Auth.

2. **Testez les règles**
   - Utilisez Firestore Emulator localement
   - Testez chaque scénario avant prod

3. **Versionnez vos règles**
   ```
   # Dans un fichier firestore.rules
   rules_version = '2';
   service cloud.firestore {
     ...
   }
   ```

4. **Monitoring**
   - Allez dans Firebase Console → Security
   - Vérifiez les alertes de sécurité

---

## 📞 Support Firebase

Si vous avez des erreurs Firebase :

1. **Console** (F12) → Onglet **Console**
2. Cherchez les erreurs en rouge
3. Consultez https://firebase.google.com/docs

---

## Checklist avant production

- [ ] Règles Firestore restrictives publiées et vérifiées dans le projet Firebase utilisé
- [ ] Authentification testée
- [ ] Chaque user voit que ses données
- [ ] Pas d'avertissements Firebase
- [ ] HTTPS forcé (Netlify/Vercel)
- [ ] Backup enabled dans Firebase

---

La présence de ces règles dans le dépôt ne prouve pas qu'elles sont publiées sur le projet Firebase. Vérifiez leur état dans la console avant la mise en production.
