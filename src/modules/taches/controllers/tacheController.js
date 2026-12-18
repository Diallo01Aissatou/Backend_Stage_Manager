import { z } from 'zod';
import { Tache, Projet, User } from '../../../shared/models/index.js';
import { TACHE_STATUTS, TACHE_STATUTS_STAGIAIRE } from '../../../shared/models/enums.js';
import { logActivite } from '../../../shared/services/activiteService.js';
import { ApiError } from '../../../core/errors/ApiError.js';
import { asyncHandler } from '../../../core/utils/asyncHandler.js';
import { parse } from '../../../core/utils/validate.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Identifiant invalide');
const isAdmin = (user) => user.role === 'ADMIN';

const createSchema = z.object({
  titre: z.string().trim().min(1, 'Titre requis'),
  description: z.string().trim().optional(),
  echeance: z.coerce.date({ invalid_type_error: 'Échéance invalide' }).optional(),
  statut: z.enum(TACHE_STATUTS).optional(),
  projet: objectId,
  stagiaire: objectId.nullable().optional(),
});
const updateSchema = createSchema.partial();

const statusSchema = z.object({ statut: z.enum(TACHE_STATUTS, { message: 'Statut invalide' }) });
const commentSchema = z.object({ texte: z.string().trim().min(1, 'Commentaire vide') });
const submitSchema = z.object({ message: z.string().trim().optional() });
const rejectSchema = z.object({ motif: z.string().trim().min(1, 'Motif du rejet requis') });

const populateAll = [
  { path: 'projet', select: 'titre dateLimite' },
  { path: 'stagiaire', select: 'nom prenom email' },
  { path: 'commentaires.auteur', select: 'nom prenom role' },
];

/** Charge une tâche en respectant le périmètre : un stagiaire n'accède qu'à ses tâches. */
async function loadTache(id, user) {
  const filter = { _id: id };
  if (!isAdmin(user)) filter.stagiaire = user._id;
  const tache = await Tache.findOne(filter);
  if (!tache) throw ApiError.notFound('Tâche introuvable');
  return tache;
}

// Vérifie projet + stagiaire, et que le stagiaire fait bien partie du projet.
async function assertRattachement(projetId, stagiaireId) {
  const projet = await Projet.findById(projetId);
  if (!projet) throw ApiError.badRequest('Projet introuvable');
  if (stagiaireId) {
    const stagiaire = await User.findOne({ _id: stagiaireId, role: 'STAGIAIRE' });
    if (!stagiaire) throw ApiError.badRequest('Stagiaire introuvable');
    if (!projet.stagiaires.some((s) => String(s) === String(stagiaireId))) {
      throw ApiError.badRequest("Ce stagiaire n'est pas affecté à ce projet");
    }
  }
  return projet;
}

/** GET /taches?projet=&stagiaire=&statut=&du=&au= (période sur l'échéance) */
export const listTaches = asyncHandler(async (req, res) => {
  const { projet, stagiaire, statut, du, au } = req.query;
  const filter = {};

  // Périmètre : un stagiaire ne voit que ses tâches, quel que soit le filtre demandé.
  if (!isAdmin(req.user)) filter.stagiaire = req.user._id;
  else if (stagiaire) filter.stagiaire = stagiaire;

  if (projet) filter.projet = projet;
  if (statut) {
    if (!TACHE_STATUTS.includes(statut)) throw ApiError.badRequest('Statut invalide');
    filter.statut = statut;
  }
  if (du || au) {
    filter.echeance = {};
    if (du) filter.echeance.$gte = new Date(du);
    if (au) filter.echeance.$lte = new Date(au);
  }

  const items = await Tache.find(filter).sort({ echeance: 1, createdAt: -1 }).populate(populateAll);
  res.json({ data: items });
});

/** GET /taches/:id */
export const getTache = asyncHandler(async (req, res) => {
  const tache = await loadTache(req.params.id, req.user);
  res.json({ data: await tache.populate(populateAll) });
});

/** POST /taches (admin) */
export const createTache = asyncHandler(async (req, res) => {
  const data = parse(createSchema, req.body);
  await assertRattachement(data.projet, data.stagiaire);

  const tache = await Tache.create(data);
  await logActivite({
    message: `Tâche créée : ${tache.titre}`,
    type: 'tache',
    auteur: req.user._id,
    stagiaire: tache.stagiaire,
  });
  res.status(201).json({ data: await tache.populate(populateAll) });
});

/** PUT /taches/:id (admin) — permet aussi de réaffecter la tâche à un autre stagiaire. */
export const updateTache = asyncHandler(async (req, res) => {
  const tache = await Tache.findById(req.params.id);
  if (!tache) throw ApiError.notFound('Tâche introuvable');

  const data = parse(updateSchema, req.body);
  await assertRattachement(data.projet ?? tache.projet, 'stagiaire' in data ? data.stagiaire : tache.stagiaire);

  Object.assign(tache, data);
  await tache.save();

  await logActivite({
    message: `Tâche modifiée : ${tache.titre}`,
    type: 'tache',
    auteur: req.user._id,
    stagiaire: tache.stagiaire,
  });
  res.json({ data: await tache.populate(populateAll) });
});

/**
 * PATCH /taches/:id/status
 * - admin : n'importe quel statut ;
 * - stagiaire : uniquement À faire / En cours, sur ses tâches, tant qu'elles ne sont ni
 *   en attente de validation ni terminées (passer par la soumission).
 */
export const patchStatus = asyncHandler(async (req, res) => {
  const { statut } = parse(statusSchema, req.body);
  const tache = await loadTache(req.params.id, req.user);

  if (!isAdmin(req.user)) {
    if (!TACHE_STATUTS_STAGIAIRE.includes(statut)) {
      throw ApiError.forbidden('Pour terminer cette tâche, soumettez votre travail pour validation');
    }
    if (['EN_ATTENTE_VALIDATION', 'TERMINE'].includes(tache.statut)) {
      throw ApiError.forbidden('Cette tâche ne peut plus être modifiée');
    }
  }

  tache.statut = statut;
  await tache.save();

  await logActivite({
    message: `Statut de « ${tache.titre} » : ${statut}`,
    type: 'tache',
    auteur: req.user._id,
    stagiaire: tache.stagiaire,
  });
  res.json({ data: await tache.populate(populateAll) });
});

/** POST /taches/:id/commentaires (admin ou stagiaire concerné) */
export const addCommentaire = asyncHandler(async (req, res) => {
  const { texte } = parse(commentSchema, req.body);
  const tache = await loadTache(req.params.id, req.user);

  tache.commentaires.push({ auteur: req.user._id, texte });
  await tache.save();

  await logActivite({
    message: `Commentaire sur « ${tache.titre} »`,
    type: 'tache',
    auteur: req.user._id,
    stagiaire: tache.stagiaire,
  });
  res.status(201).json({ data: await tache.populate(populateAll) });
});

/** POST /taches/:id/soumission (stagiaire) → En attente de validation. */
export const soumettre = asyncHandler(async (req, res) => {
  const { message } = parse(submitSchema, req.body ?? {});
  const tache = await loadTache(req.params.id, req.user);

  if (tache.statut === 'TERMINE') throw ApiError.badRequest('Tâche déjà terminée');
  if (tache.statut === 'EN_ATTENTE_VALIDATION') throw ApiError.badRequest('Soumission déjà en attente');

  tache.statut = 'EN_ATTENTE_VALIDATION';
  tache.soumission = { message: message || '', date: new Date() };
  tache.rejet = { motif: '', date: null };
  await tache.save();

  await logActivite({
    message: `Travail soumis pour validation : ${tache.titre}`,
    type: 'tache',
    statut: 'EN_ATTENTE_VALIDATION',
    auteur: req.user._id,
    stagiaire: tache.stagiaire,
  });
  res.json({ data: await tache.populate(populateAll) });
});

async function loadEnAttente(id) {
  const tache = await Tache.findById(id);
  if (!tache) throw ApiError.notFound('Tâche introuvable');
  if (tache.statut !== 'EN_ATTENTE_VALIDATION') {
    throw ApiError.badRequest("Cette tâche n'est pas en attente de validation");
  }
  return tache;
}

/** POST /taches/:id/validation (admin) → Terminé. */
export const valider = asyncHandler(async (req, res) => {
  const tache = await loadEnAttente(req.params.id);
  tache.statut = 'TERMINE';
  await tache.save();

  await logActivite({
    message: `Tâche validée : ${tache.titre}`,
    type: 'tache',
    statut: 'TERMINE',
    auteur: req.user._id,
    stagiaire: tache.stagiaire,
  });
  res.json({ data: await tache.populate(populateAll) });
});

/** POST /taches/:id/rejet (admin) → retour En cours avec demande de correction. */
export const rejeter = asyncHandler(async (req, res) => {
  const { motif } = parse(rejectSchema, req.body);
  const tache = await loadEnAttente(req.params.id);
  tache.statut = 'EN_COURS';
  tache.rejet = { motif, date: new Date() };
  await tache.save();

  await logActivite({
    message: `Soumission rejetée : ${tache.titre}`,
    type: 'tache',
    statut: 'REJETE',
    auteur: req.user._id,
    stagiaire: tache.stagiaire,
  });
  res.json({ data: await tache.populate(populateAll) });
});

/** DELETE /taches/:id (admin) */
export const deleteTache = asyncHandler(async (req, res) => {
  const tache = await Tache.findById(req.params.id);
  if (!tache) throw ApiError.notFound('Tâche introuvable');
  await tache.deleteOne();

  await logActivite({ message: `Tâche supprimée : ${tache.titre}`, type: 'tache', auteur: req.user._id });
  res.json({ ok: true });
});
