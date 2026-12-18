import mongoose from 'mongoose';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { env } from './env.js';

let memoryServer = null;
let memoryDbPath = null;

async function cleanupMemoryDatabase() {
  const server = memoryServer;
  const dbPath = memoryDbPath;
  memoryServer = null;
  memoryDbPath = null;

  try {
    if (server) await server.stop();
  } finally {
    if (dbPath) await rm(dbPath, { recursive: true, force: true });
  }
}

/**
 * Connexion MongoDB.
 * - Par défaut : MONGO_URI (mongodb://127.0.0.1:27017/stagemanager). La base et ses collections
 *   sont créées automatiquement au premier remplissage (seed) et SONT CONSERVÉES entre les lancements.
 * - USE_MEMORY_DB=1 : base jetable en mémoire (mongodb-memory-server), perdue à l'arrêt.
 */
export async function connectDB() {
  let uri = env.mongoUri;

  if (env.useMemoryDb) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    // Dossier temporaire du système (et non le dossier du projet), nettoyé à l'arrêt.
    memoryDbPath = await mkdtemp(path.join(os.tmpdir(), 'stagemanager-mongo-'));
    try {
      memoryServer = await MongoMemoryServer.create({
        instance: { dbName: 'stagemanager', dbPath: memoryDbPath },
      });
    } catch (error) {
      await cleanupMemoryDatabase();
      throw error;
    }
    uri = memoryServer.getUri();
    console.log('🧠 MongoDB en mémoire démarré (USE_MEMORY_DB=1) : données perdues à l’arrêt.');
  }

  mongoose.set('strictQuery', true);
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  } catch (error) {
    if (memoryServer) await cleanupMemoryDatabase();
    if (!env.useMemoryDb) {
      throw new Error(
        `Impossible de joindre MongoDB (${uri}). Démarrez le service MongoDB ou renseignez MONGO_URI dans .env. (${error.message})`
      );
    }
    throw error;
  }
  console.log(`🗄️  MongoDB connecté : ${env.useMemoryDb ? 'mémoire' : `${mongoose.connection.host}/${mongoose.connection.name}`}`);
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  await cleanupMemoryDatabase();
}

export function isMemoryDb() {
  return env.useMemoryDb;
}
