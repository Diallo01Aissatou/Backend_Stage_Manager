import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { User, Projet, Tache, Activite } from '../shared/models/index.js';

const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(dataDir, file), 'utf8'));

// Les dates des fichiers data sont relatives à aujourd'hui (en jours), pour que la démo reste actuelle.
const day = (n) => new Date(Date.now() + n * 86_400_000);

/**
 * Charge les données de seed/data/*.json dans MongoDB (users, projets, taches, activités).
 * N'efface rien : à appeler sur une base vide (voir ensureSeeded) ou après `npm run clean`.
 */
export async function seedStageManager() {
  const usersData = readJson('users.json');
  const projetsData = readJson('projets.json');
  const tachesData = readJson('taches.json');

  // Utilisateurs
  const users = await User.create(
    await Promise.all(
      usersData.map(async ({ password, debutJours, finJours, ...u }) => ({
        ...u,
        passwordHash: await bcrypt.hash(password, 10),
        dateDebut: debutJours != null ? day(debutJours) : null,
        dateFin: finJours != null ? day(finJours) : null,
      }))
    )
  );
  const byEmail = Object.fromEntries(users.map((u) => [u.email, u]));
  const admin = users.find((u) => u.role === 'ADMIN');

  // Projets
  const projets = await Projet.create(
    projetsData.map((p) => ({
      titre: p.titre,
      description: p.description,
      dateDebut: day(p.debutJours),
      dateLimite: day(p.limiteJours),
      stagiaires: p.stagiaires.map((e) => byEmail[e]._id),
    }))
  );
  const byRef = Object.fromEntries(projetsData.map((p, i) => [p.ref, projets[i]]));

  // Tâches
  const taches = await Tache.create(
    tachesData.map((t) => ({
      titre: t.titre,
      projet: byRef[t.projet]._id,
      stagiaire: byEmail[t.stagiaire]._id,
      statut: t.statut,
      echeance: day(t.echeanceJours),
      ...(t.soumissionMessage ? { soumission: { message: t.soumissionMessage, date: new Date() } } : {}),
    }))
  );

  // Journal d'activités (alimente le tableau de bord)
  const activites = [
    ...projets.map((p, i) => ({
      message: `Projet créé : ${p.titre}`, type: 'projet', statut: 'TERMINE',
      auteur: admin._id, createdAt: day(-3 + i),
    })),
    ...taches.map((t, i) => ({
      message: `Tâche créée : ${t.titre}`, type: 'tache', statut: 'TERMINE',
      auteur: admin._id, stagiaire: t.stagiaire, createdAt: day(-2 + Math.min(i, 2)),
    })),
    ...taches
      .filter((t) => t.statut === 'EN_ATTENTE_VALIDATION')
      .map((t) => ({
        message: `Travail soumis pour validation : ${t.titre}`, type: 'tache',
        statut: 'EN_ATTENTE_VALIDATION', auteur: t.stagiaire, stagiaire: t.stagiaire,
      })),
    ...taches
      .filter((t) => t.statut === 'TERMINE')
      .map((t) => ({
        message: `Tâche validée : ${t.titre}`, type: 'tache', statut: 'TERMINE',
        auteur: admin._id, stagiaire: t.stagiaire,
      })),
  ];
  await Activite.create(activites);

  return {
    users: users.length,
    projets: projets.length,
    taches: taches.length,
    activites: activites.length,
    admin: admin.email,
  };
}
