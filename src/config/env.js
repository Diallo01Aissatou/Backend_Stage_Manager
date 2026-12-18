import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Charge backend/.env (config/ -> ../../.env).
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  port: Number(process.env.API_PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  // Base MongoDB persistante par défaut ; USE_MEMORY_DB=1 pour une base jetable en mémoire.
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/stagemanager',
  useMemoryDb: process.env.USE_MEMORY_DB === '1',
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'dev_access_secret_change_me',
    accessTtl: process.env.JWT_ACCESS_TTL || '1d',
  },
  // Accepte une liste d'origines séparées par des virgules.
  clientOrigin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  isProd: (process.env.NODE_ENV || 'development') === 'production',
};
