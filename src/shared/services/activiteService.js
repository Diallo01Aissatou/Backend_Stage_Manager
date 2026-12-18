
import { Activite } from '../models/index.js';

/** Enregistre une activité ; ne doit jamais faire échouer l'opération principale. */
export async function logActivite({
  message,
  type = 'info',
  statut = null,
  auteur = null,
  stagiaire = null,
}) {
  try {
    await Activite.create({ message, type, statut, auteur, stagiaire });
  } catch (err) {
    console.error("Journal d'activité :", err.message);
  }
}
