# Déploiement sur Render

Ce projet est prêt à être déployé sur **Render** (avec HTTPS automatique, requis pour le mode application Android PWA, Firebase et le chat vocal micro).

## Option 1 — Blueprint automatique (Recommandé, gratuit)
1. Poussez ce dossier sur un dépôt GitHub / GitLab.
2. Sur [Render](https://dashboard.render.com), cliquez sur **New +** → **Blueprint**.
3. Sélectionnez votre dépôt : Render détectera automatiquement `render.yaml` (Site Statique Node 22, build `npm install --include=dev && npm run build`, dossier `dist`, réécriture SPA et en-têtes PWA/micro).

## Option 2 — Static Site manuel sur Render
- **Build Command** : `npm install --include=dev && npm run build`
- **Publish Directory** : `dist`
- **Redirects / Rewrites** : `/*` → `/index.html` (Rewrite)

## Option 3 — Web Service Node.js sur Render
Si vous créez un **Web Service** au lieu d'un Static Site (avec Node `22`) :
- **Build Command** : `npm install --include=dev && npm run build`
- **Start Command** : `npm start`
- **Health Check Path** : `/healthz`

## Activer le multijoueur en direct et le chat vocal (Firebase)
Dans les paramètres **Environment** de votre service Render (ou directement dans `src/config/firebase.ts` avant de pousser), ajoutez vos variables Firebase :
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_DATABASE_ID` *(optionnel si base `(default)`)*

N'oubliez pas de publier le contenu de `firestore.rules` dans votre console Firebase (Firestore → Règles) afin d'autoriser les salles de jeu et la signalisation WebRTC du chat vocal.

*(Après ajout ou modification des variables `VITE_FIREBASE_*` sur Render, lancez un **Manual Deploy → Clear build cache & deploy** pour que Vite les injecte dans le bundle.)*
