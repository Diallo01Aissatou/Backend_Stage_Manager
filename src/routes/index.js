import { Router } from 'express';
import { requireAuth, requireRole, adminOnly } from '../core/middlewares/authenticate.js';
import * as auth from '../modules/auth/controllers/authController.js';
import * as stagiaires from '../modules/stagiaires/controllers/stagiaireController.js';
import * as projets from '../modules/projets/controllers/projetController.js';
import * as taches from '../modules/taches/controllers/tacheController.js';
import * as dashboard from '../modules/dashboard/controllers/dashboardController.js';

const router = Router();

// ---- Santé ----
router.get('/health', (_req, res) => res.json({ ok: true, service: 'stagemanager-api' }));

// ---- Auth ----
router.post('/auth/login', auth.login);
router.get('/auth/me', requireAuth, auth.me);

// ---- Tableau de bord (admin : global, stagiaire : personnel) ----
router.get('/dashboard', requireAuth, dashboard.getDashboard);

// ---- Stagiaires (admin) ----
router.get('/stagiaires', ...adminOnly, stagiaires.listStagiaires);
router.post('/stagiaires', ...adminOnly, stagiaires.createStagiaire);
router.get('/stagiaires/:id', ...adminOnly, stagiaires.getStagiaire);
router.put('/stagiaires/:id', ...adminOnly, stagiaires.updateStagiaire);
router.delete('/stagiaires/:id', ...adminOnly, stagiaires.deleteStagiaire);

// ---- Projets (lecture : admin = tous, stagiaire = les siens ; écriture : admin) ----
router.get('/projets', requireAuth, projets.listProjets);
router.post('/projets', ...adminOnly, projets.createProjet);
router.get('/projets/:id', requireAuth, projets.getProjet);
router.put('/projets/:id', ...adminOnly, projets.updateProjet);
router.delete('/projets/:id', ...adminOnly, projets.deleteProjet);

// ---- Tâches ----
router.get('/taches', requireAuth, taches.listTaches);
router.post('/taches', ...adminOnly, taches.createTache);
router.get('/taches/:id', requireAuth, taches.getTache);
router.put('/taches/:id', ...adminOnly, taches.updateTache);
router.patch('/taches/:id/status', requireAuth, taches.patchStatus);
router.post('/taches/:id/commentaires', requireAuth, taches.addCommentaire);
router.post('/taches/:id/soumission', requireAuth, requireRole('STAGIAIRE'), taches.soumettre);
router.post('/taches/:id/validation', ...adminOnly, taches.valider);
router.post('/taches/:id/rejet', ...adminOnly, taches.rejeter);
router.delete('/taches/:id', ...adminOnly, taches.deleteTache);

export default router;
