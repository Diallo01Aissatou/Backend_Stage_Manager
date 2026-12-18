# StageManager — Backend

API REST Node.js / Express / MongoDB pour le cahier des charges *StageManager*.
Architecture reprise du backend VIZIOSIMANDOU-v2.

## Lancer

Prérequis : un serveur MongoDB local démarré (service Windows « MongoDB », port 27017).
Sous Windows, le démarrer depuis un PowerShell **administrateur** : `net start MongoDB`.

```bash
npm install
cp .env.example .env     # MONGO_URI=mongodb://127.0.0.1:27017/stagemanager
npm run dev              # http://localhost:4000/api
```

Au premier lancement, la base `stagemanager` et ses collections (users, projets, taches, activites) sont
**créées et remplies automatiquement** depuis `src/seed/data/*.json`. Les données sont ensuite **conservées**
entre les lancements (visibles dans MongoDB Compass). Si MongoDB est éteint, l'API l'indique au démarrage.

| Commande | Effet |
|---|---|
| `npm run seed` | charge `seed/data` si la base est vide |
| `npm run clean` | vide les collections (`npm run seed` ou un redémarrage les recrée) |
| `USE_MEMORY_DB=1` (dans .env) | base jetable en mémoire, perdue à l'arrêt |

## Comptes de démo

| Rôle | Email | Mot de passe |
|---|---|---|
| Administrateur | admin@stagemanager.com | Admin123! |
| Stagiaire | awa@stagemanager.com (aussi moussa@, fanta@) | Stage123! |
| Stagiaire suspendu | ibrahima@stagemanager.com | Stage123! (connexion refusée) |

## Architecture

```
src/
  config/        env.js, database.js
  core/          errors/ApiError, middlewares/ (authenticate, errorHandler), utils/ (asyncHandler, tokens, validate)
  modules/       auth | stagiaires | projets | taches | dashboard  → controllers/
  shared/        models/ (User, Projet, Tache, Activite, enums), services/ (avancement, activiteService)
  routes/        index.js  (toutes les routes sous /api)
  seed/          data/*.json (users, projets, taches) · seedStageManager.js · seed.js · clean.js · run.js
  app.js · server.js
```

Authentification : JWT envoyé dans `Authorization: Bearer <token>` (renvoyé par `POST /auth/login`).
Erreurs : `{ "error": { "status", "message", "details" } }`. Succès : `{ "data": ... }`.
Les droits sont contrôlés **côté serveur** (`requireAuth`, `requireRole`).

## Routes

| Méthode | Route | Accès |
|---|---|---|
| POST | /api/auth/login | public — `{ email, password }` → `{ token, user }` |
| GET | /api/auth/me | connecté |
| GET | /api/dashboard | connecté — global (admin) ou personnel (stagiaire) |
| GET | /api/stagiaires?q=&statut= | admin |
| POST / GET :id / PUT :id / DELETE :id | /api/stagiaires | admin |
| GET | /api/projets, /api/projets/:id | admin : tous · stagiaire : les siens |
| POST / PUT :id / DELETE :id | /api/projets | admin |
| GET | /api/taches?projet=&stagiaire=&statut=&du=&au= | admin : toutes · stagiaire : les siennes |
| GET | /api/taches/:id | idem |
| POST / PUT :id / DELETE :id | /api/taches | admin (PUT permet de réaffecter) |
| PATCH | /api/taches/:id/status | admin : tout statut · stagiaire : À faire / En cours seulement |
| POST | /api/taches/:id/commentaires | admin ou stagiaire concerné |
| POST | /api/taches/:id/soumission | stagiaire → *En attente de validation* |
| POST | /api/taches/:id/validation | admin → *Terminé* |
| POST | /api/taches/:id/rejet | admin, `{ motif }` → retour *En cours* |

Routes complémentaires (justifiées par le cahier des charges) : `dashboard`, `commentaires`, `soumission`, `validation`, `rejet`, `GET /stagiaires/:id`, `GET /projets/:id`, `GET /taches/:id`, `PUT /taches/:id`.

Statuts stagiaire : `ACTIF`, `TERMINE`, `SUSPENDU`. Statuts tâche : `A_FAIRE`, `EN_COURS`, `EN_ATTENTE_VALIDATION`, `TERMINE`.
