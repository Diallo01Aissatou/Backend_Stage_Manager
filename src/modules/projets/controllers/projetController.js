import { z } from 'zod';
import { Projet, Tache, User } from '../../../shared/models/index.js';
import { resumeTaches } from '../../../shared/services/avancement.js';
import { logActivite } from '../../../shared/services/activiteService.js';
import { ApiError } from '../../../core/errors/ApiError.js';
import { asyncHandler } from '../../../core/utils/asyncHandler.js';
import { parse } from '../../../core/utils/validate.js';
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Identifiant invalide');
const baseShape = {
  titre: z.string().trim().min(1, 'Titre requis'),
  description: z.string().trim().optional(),
  dateDebut: z.coerce.date({ invalid_type_error: 'Date de début invalide' }),
  dateLimite: z.coerce.date({ invalid_type_error: 'Date limite invalide' }),
  stagiaires: z.array(objectId).optional(),
};
const datesOk = {
  fn: (d) => !d.dateDebut || !d.dateLimite || d.dateLimite >= d.dateDebut,
  opts: { message: 'La date limite doit suivre la date de début', path: ['dateLimite'] },
};

const createSchema = z.object(baseShape).refine(datesOk.fn, datesOk.opts);
const updateSchema = z.object(baseShape).partial().refine(datesOk.fn, datesOk.opts);

// Les stagiaires affectés doivent exister et avoir le rôle STAGIAIRE.
async function assertStagiaires(ids = []) {
  const unique = [...new Set(ids)];
  if (!unique.length) return unique;
  const count = await User.countDocuments({ _id: { $in: unique }, role: 'STAGIAIRE' });
  if (count !== unique.length) throw ApiError.badRequest('Un ou plusieurs stagiaires sont introuvables');
  return unique;
}

const populateStagiaires = { path: 'stagiaires', select: 'nom prenom email statut' };

/** Un stagiaire ne voit que ses projets ; l'admin voit tout. */
function scopeFilter(user) {
  return user.role === 'ADMIN' ? {} : { stagiaires: user._id };
}

/** GET /projets — avec résumé des tâches et avancement. */
export const listProjets = asyncHandler(async (req, res) => {
  const projets = await Projet.find(scopeFilter(req.user))
    .sort({ createdAt: -1 })
    .populate(populateStagiaires);

  const taches = await Tache.find({ projet: { $in: projets.map((p) => p._id) } }).select('projet statut');
  const data = projets.map((p) => ({
    ...p.toJSON(),
    ...resumeTaches(taches.filter((t) => String(t.projet) === String(p._id))),
  }));
  res.json({ data });
});

/** GET /projets/:id — détail avec ses tâches. */
export const getProjet = asyncHandler(async (req, res) => {
  const projet = await Projet.findOne({ _id: req.params.id, ...scopeFilter(req.user) }).populate(
    populateStagiaires
  );
  if (!projet) throw ApiError.notFound('Projet introuvable');

  // Le stagiaire ne voit dans le projet que ses propres tâches.
  const tacheFilter = { projet: projet._id };
  if (req.user.role !== 'ADMIN') tacheFilter.stagiaire = req.user._id;
  const taches = await Tache.find(tacheFilter)
    .sort({ echeance: 1 })
    .populate('stagiaire', 'nom prenom');

  const allTaches =
    req.user.role === 'ADMIN' ? taches : await Tache.find({ projet: projet._id }).select('statut');
  res.json({ data: { ...projet.toJSON(), ...resumeTaches(allTaches), taches } });
});

/** POST /projets */
export const createProjet = asyncHandler(async (req, res) => {
  const data = parse(createSchema, req.body);
  data.stagiaires = await assertStagiaires(data.stagiaires);

  const projet = await Projet.create(data);
  await logActivite({ message: `Projet créé : ${projet.titre}`, type: 'projet', auteur: req.user._id });
  res.status(201).json({ data: await projet.populate(populateStagiaires) });
});

/** PUT /projets/:id */
export const updateProjet = asyncHandler(async (req, res) => {
  const projet = await Projet.findById(req.params.id);
  if (!projet) throw ApiError.notFound('Projet introuvable');

  const data = parse(updateSchema, req.body);
  if (data.stagiaires) data.stagiaires = await assertStagiaires(data.stagiaires);

  // Cohérence des dates avec les valeurs déjà enregistrées.
  const debut = data.dateDebut ?? projet.dateDebut;
  const limite = data.dateLimite ?? projet.dateLimite;
  if (limite < debut) {
    throw ApiError.badRequest('Champs invalides', { dateLimite: ['La date limite doit suivre la date de début'] });
  }

  Object.assign(projet, data);
  await projet.save();

  // Un stagiaire retiré du projet n'y garde plus de tâche.
  if (data.stagiaires) {
    await Tache.updateMany(
      { projet: projet._id, stagiaire: { $nin: data.stagiaires, $ne: null } },
      { $set: { stagiaire: null } }
    );
  }

  await logActivite({ message: `Projet modifié : ${projet.titre}`, type: 'projet', auteur: req.user._id });
  res.json({ data: await projet.populate(populateStagiaires) });
});

/** DELETE /projets/:id — supprime aussi ses tâches. */
export const deleteProjet = asyncHandler(async (req, res) => {
  const projet = await Projet.findById(req.params.id);
  if (!projet) throw ApiError.notFound('Projet introuvable');

  await Tache.deleteMany({ projet: projet._id });
  await projet.deleteOne();

  await logActivite({ message: `Projet supprimé : ${projet.titre}`, type: 'projet', auteur: req.user._id });
  res.json({ ok: true });
});
