import { createApp } from './app.js';
import { connectDB, isMemoryDb } from './config/database.js';
import { env } from './config/env.js';
import { ensureSeeded } from './seed/seed.js';

async function main() {
  await connectDB();

  // Base vide (premier lancement, ou base en mémoire) : on charge seed/data/*.json.
  // Idempotent : une base déjà remplie n'est jamais réécrite.
  await ensureSeeded();

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`🚀 API StageManager sur http://localhost:${env.port}/api`);
    if (isMemoryDb()) console.log('ℹ️  Base en mémoire : données de démo régénérées à chaque démarrage.');
  });
}

main().catch((err) => {
  console.error("Échec du démarrage de l'API :", err.message || err);
  process.exit(1);
});
