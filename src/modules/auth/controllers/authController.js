import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../../../shared/models/index.js';
import { ApiError } from '../../../core/errors/ApiError.js';
import { asyncHandler } from '../../../core/utils/asyncHandler.js';
import { parse } from '../../../core/utils/validate.js';
import { signAccessToken } from '../../../core/utils/tokens.js';

const loginSchema = z.object({
  email: z.string().email('Email invalide'),
  password: z.string().min(1, 'Mot de passe requis'),
});

/** POST /auth/login → { token, user } */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = parse(loginSchema, req.body);

  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user) throw ApiError.unauthorized('Email ou mot de passe incorrect');

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) throw ApiError.unauthorized('Email ou mot de passe incorrect');

  if (user.role === 'STAGIAIRE' && user.statut === 'SUSPENDU') {
    throw ApiError.forbidden('Votre compte est suspendu');
  }

  res.json({ token: signAccessToken(user), user: user.toJSON() });
});

/** GET /auth/me → l'utilisateur connecté (restauration de session au rechargement). */
export const me = asyncHandler(async (req, res) => {
  res.json({ user: req.user.toJSON() });
});
