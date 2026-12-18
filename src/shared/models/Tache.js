import mongoose from 'mongoose';
import { TACHE_STATUTS } from './enums.js';

const commentaireSchema = new mongoose.Schema(
  {
    auteur: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    texte: { type: String, required: true, trim: true },
    date: { type: Date, default: Date.now },
  },
  { _id: true }
);

const tacheSchema = new mongoose.Schema(
  {
    titre: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    echeance: { type: Date, default: null },
    statut: { type: String, enum: TACHE_STATUTS, default: 'A_FAIRE', index: true },
    projet: { type: mongoose.Schema.Types.ObjectId, ref: 'Projet', required: true, index: true },
    stagiaire: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    commentaires: { type: [commentaireSchema], default: [] },
    // Dernier travail soumis pour validation.
    soumission: {
      message: { type: String, default: '' },
      date: { type: Date, default: null },
    },
    // Dernier rejet par l'administrateur (demande de correction).
    rejet: {
      motif: { type: String, default: '' },
      date: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

tacheSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => {
    delete ret.__v;
    delete ret.id;
    return ret;
  },
});

export const Tache = mongoose.model('Tache', tacheSchema);
