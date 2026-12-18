import mongoose from 'mongoose';

const projetSchema = new mongoose.Schema(
  {
    titre: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    dateDebut: { type: Date, required: true },
    dateLimite: { type: Date, required: true },
    // Stagiaires affectés au projet.
    stagiaires: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

projetSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => {
    delete ret.__v;
    delete ret.id;
    return ret;
  },
});

export const Projet = mongoose.model('Projet', projetSchema);
