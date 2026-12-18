// npm run seed — charge seed/data/*.json dans MongoDB si la base est vide.
import { connectDB, disconnectDB } from '../config/database.js';
import { ensureSeeded } from './seed.js';

await connectDB();
const res = await ensureSeeded();
if (res.skipped) console.log('ℹ️  Base déjà remplie : rien à faire. (`npm run clean` puis `npm run seed` pour repartir de zéro.)');
await disconnectDB();
