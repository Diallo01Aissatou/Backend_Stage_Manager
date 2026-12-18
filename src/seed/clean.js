// npm run clean — vide les collections StageManager (puis `npm run seed` ou un redémarrage les recrée).
import { connectDB, disconnectDB } from '../config/database.js';
import { User, Projet, Tache, Activite } from '../shared/models/index.js';

await connectDB();
const res = await Promise.all([User, Projet, Tache, Activite].map((M) => M.deleteMany({})));
console.log('🧹 Collections vidées :', res.map((r) => r.deletedCount).join(' / '), '(users / projets / taches / activites)');
await disconnectDB();
