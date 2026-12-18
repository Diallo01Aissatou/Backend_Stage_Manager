import { verifyAccessToken } from '../utils/tokens.js';
import { ApiError } from '../errors/ApiError.js';
import { User } from '../../shared/models/index.js';

/**
 * requireAuth : lit le JWT (en-tête Bearer), charge l'utilisateur et le pose sur req.user.
 */
export async function requireAuth(req, _res, next) {
  try {
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw ApiError.unauthorized();

    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub);
    if (!user) throw ApiError.unauthorized('Compte introuvable');
    if (user.role === 'STAGIAIRE' && user.statut === 'SUSPENDU') {
      throw ApiError.forbidden('Compte suspendu');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err.status ? err : ApiError.unauthorized('Jeton invalide ou expiré'));
  }
}

/** requireRole('ADMIN') : autorise seulement les rôles listés (contrôle côté serveur). */
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) return next(ApiError.forbidden());
    next();
  };
}

/** Raccourci : [requireAuth, requireRole('ADMIN')]. */
export const adminOnly = [requireAuth, requireRole('ADMIN')];
