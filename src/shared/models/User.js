 import mongoose from 'mongoose';
import { ROLES, STAGIAIRE_STATUTS } from './enums.js';

// Un seul modèle pour les comptes : ADMIN et STAGIAIRE (les champs de stage ne servent qu'aux stagiaires).
const userSchema = new mongoose.Schema(
  {
    nom: { type: String, required: true, trim: true },
    prenom: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    telephone: { type: String, trim: true, default: '' },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ROLES, default: 'STAGIAIRE', index: true },
    // Informations de stage
    dateDebut: { type: Date, default: null },
    dateFin: { type: Date, default: null },
    domaineFormation: { type: String, trim: true, default: '' },
    statut: { type: String, enum: STAGIAIRE_STATUTS, default: 'ACTIF', index: true },
  },
  { timestamps: true } 
);

// Ne jamais renvoyer le hash du mot de passe au client.
userSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => {
    delete ret.passwordHash;
    delete ret.__v;
    delete ret.id;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
