import { User, Activite } from '../shared/models/index.js';
import { seedStageManager } from './seedStageManager.js';

/**
 * Sème la base si elle est vide, à partir de seed/data/*.json.
 * Idempotent : si des utilisateurs existent déjà, on ne réécrit rien.
 * Comptes : admin@stagemanager.com / Admin123!  ·  stagiaires : *@stagemanager.com / Stage123!
 */
export async function ensureSeeded() {
  if ((await User.estimatedDocumentCount()) > 0) {
    // Migration des anciennes activités (champ `statut` ajouté après coup).
    await Activite.updateMany(
      { statut: { $exists: false }, message: /^Travail soumis pour validation :/ },
      { $set: { statut: 'EN_ATTENTE_VALIDATION' } }
    );
    await Activite.updateMany({ statut: { $exists: false } }, { $set: { statut: 'TERMINE' } });
    return { skipped: true };
  }
  console.log('🌱 Base vide : chargement des données (seed/data)…');
  const stats = await seedStageManager();
  console.log('✅ Seed terminé :', stats);
  return stats;
}
