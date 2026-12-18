import mongoose from 'mongoose';

// Journal des dernières activités (alimente le tableau de bord).
const activiteSchema = new mongoose.Schema(
  {
    message: { type: String, required: true },
    type: { type: String, default: 'info' }, // stagiaire | projet | tache
    statut: { type: String,   enum: ['EN_ATTENTE_VALIDATION', 'TERMINE', 'REJETE'],
    default: null,
},
    auteur: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    // Stagiaire concerné (pour filtrer le tableau de bord personnel).
    stagiaire: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

activiteSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => {
    delete ret.__v;
    delete ret.id;
    return ret;
  },
});

export const Activite = mongoose.model('Activite', activiteSchema);
