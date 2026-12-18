import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User, Projet, Tache } from '../../../shared/models/index.js';
import { STAGIAIRE_STATUTS } from '../../../shared/models/enums.js';
import { logActivite } from '../../../shared/services/activiteService.js';
import { ApiError } from '../../../core/errors/ApiError.js';
import { asyncHandler } from '../../../core/utils/asyncHandler.js';
import { parse, escapeRegex } from '../../../core/utils/validate.js';

const base = {
  nom: z.string().trim().min(1, 'Nom requis'),
  prenom: z.string().trim().min(1, 'Prénom requis'),
  email: z.string().trim().email('Email invalide'),
  telephone: z.string().trim().optional(),
  dateDebut: z.coerce.date().optional(),
  dateFin: z.coerce.date().optional(),
  domaineFormation: z.string().trim().optional(),
  statut: z.enum(STAGIAIRE_STATUTS).optional(),
};

const createSchema = z
  .object({ ...base, password: z.string().min(6, 'Mot de passe : 6 caractères minimum') })
  .refine((d) => !d.dateDebut || !d.dateFin || d.dateFin >= d.dateDebut, {
    message: 'La date de fin doit suivre la date de début',
    path: ['dateFin'],
  });

// Mise à jour : tout est optionnel, le mot de passe n'est changé que s'il est fourni.
const updateSchema = z
  .object({ ...base, password: z.string().min(6, 'Mot de passe : 6 caractères minimum').optional() })
  .partial()
  .refine((d) => !d.dateDebut || !d.dateFin || d.dateFin >= d.dateDebut, {
    message: 'La date de fin doit suivre la date de début',
    path: ['dateFin'],
  });

async function findStagiaire(id) {
  const user = await User.findOne({ _id: id, role: 'STAGIAIRE' });
  if (!user) throw ApiError.notFound('Stagiaire introuvable');
  return user;
}

/** GET /stagiaires?q=&statut= */
export const listStagiaires = asyncHandler(async (req, res) => {
  const filter = { role: 'STAGIAIRE' };
  if (req.query.statut) {
    if (!STAGIAIRE_STATUTS.includes(req.query.statut)) throw ApiError.badRequest('Statut invalide');
    filter.statut = req.query.statut;
  }
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q.trim()), 'i');
    filter.$or = [{ nom: rx }, { prenom: rx }, { email: rx }];
  }
  const items = await User.find(filter).sort({ nom: 1, prenom: 1 });
  res.json({ data: items });
});

/** GET /stagiaires/:id */
export const getStagiaire = asyncHandler(async (req, res) => {
  res.json({ data: await findStagiaire(req.params.id) });
});

/** POST /stagiaires */
export const createStagiaire = asyncHandler(async (req, res) => {
  const { password, ...data } = parse(createSchema, req.body);
  const user = await User.create({
    ...data,
    role: 'STAGIAIRE',
    passwordHash: await bcrypt.hash(password, 10),
  });
  await logActivite({
    message: `Stagiaire ajouté : ${user.prenom} ${user.nom}`,
    type: 'stagiaire',
    auteur: req.user._id,
    stagiaire: user._id,
  });
  res.status(201).json({ data: user });
});

/** PUT /stagiaires/:id */
export const updateStagiaire = asyncHandler(async (req, res) => {
  const user = await findStagiaire(req.params.id);
  const { password, ...data } = parse(updateSchema, req.body);

  Object.assign(user, data);
  if (password) user.passwordHash = await bcrypt.hash(password, 10);
  await user.save();

  await logActivite({
    message: `Stagiaire modifié : ${user.prenom} ${user.nom}`,
    type: 'stagiaire',
    auteur: req.user._id,
    stagiaire: user._id,
  });
  res.json({ data: user });
});

/** DELETE /stagiaires/:id — retire le stagiaire des projets et désaffecte ses tâches. */
export const deleteStagiaire = asyncHandler(async (req, res) => {
  const user = await findStagiaire(req.params.id);

  await Projet.updateMany({ stagiaires: user._id }, { $pull: { stagiaires: user._id } });
  await Tache.updateMany({ stagiaire: user._id }, { $set: { stagiaire: null } });
  await user.deleteOne();

  await logActivite({
    message: `Stagiaire supprimé : ${user.prenom} ${user.nom}`,
    type: 'stagiaire',
    auteur: req.user._id,
  });
  res.json({ ok: true });
});
