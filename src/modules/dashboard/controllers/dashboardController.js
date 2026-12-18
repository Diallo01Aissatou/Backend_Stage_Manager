import { User, Projet, Tache, Activite } from '../../../shared/models/index.js';
import { tauxAvancement } from '../../../shared/services/avancement.js';
import { asyncHandler } from '../../../core/utils/asyncHandler.js';

/**
 * GET /dashboard
 * - admin : chiffres globaux ;
 * - stagiaire : uniquement ses projets, ses tâches et ses activités.
 */
export const getDashboard = asyncHandler(async (req, res) => {
  const admin = req.user.role === 'ADMIN';

  const tacheFilter = admin ? {} : { stagiaire: req.user._id };
  const projetFilter = admin ? {} : { stagiaires: req.user._id };
  const activiteFilter = admin ? {} : { stagiaire: req.user._id };

  const [taches, totalProjets, activites, tachesRecentes] = await Promise.all([
    Tache.find(tacheFilter).select('statut'),
    Projet.countDocuments(projetFilter),
    Activite.find(activiteFilter)
    .populate("auteur", 'nom prenom')
    .populate("stagiaire","nom prenom")
    .sort({ createdAt: -1 })
    .limit(10),
    Tache.find(tacheFilter)
     .populate("projet", 'titre')
     .sort({createdAt: -1})
       .limit(5),
  ]);

  const stats = {
    totalProjets,
    tachesTerminees: taches.filter((t) => t.statut === 'TERMINE').length,
    tachesEnCours: taches.filter((t) => t.statut === 'EN_COURS').length,
   tachesAFaire: taches.filter((t) => t.statut === 'A_FAIRE').length,
    tachesEnAttente: taches.filter((t) => t.statut === 'EN_ATTENTE_VALIDATION').length,
    totalTaches: taches.length,
    tauxAvancement: tauxAvancement(taches),
  };

  if (admin) {
    stats.totalStagiaires = await User.countDocuments({ role: 'STAGIAIRE' });
    stats.stagiairesActifs = await User.countDocuments({ role: 'STAGIAIRE', statut: 'ACTIF' });
  } else {
    stats.periodeStage = {
      dateDebut: req.user.dateDebut,
      dateFin: req.user.dateFin,
      statut: req.user.statut,
    };
  }

  res.json({ data: { stats, activites, tachesRecentes } });
});
