import { ApiError } from '../errors/ApiError.js';

// 404 pour les routes inconnues.
export function notFoundHandler(req, _res, next) {
  next(new ApiError(404, `Route introuvable : ${req.method} ${req.originalUrl}`));
}

// Gestionnaire d'erreurs centralisé → réponse JSON normalisée.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  let status = err.status || 500;
  let message = err.message || 'Erreur serveur';
  let details = err.details;

  if (err.name === 'ValidationError') {
    status = 400;
    details = Object.values(err.errors).map((e) => e.message);
  } else if (err.name === 'CastError') {
    status = 400;
    message = `Identifiant invalide : ${err.value}`;
  } else if (err.code === 11000) {
    status = 409;
    message = 'Conflit : valeur déjà utilisée';
    details = err.keyValue;
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    status = 401;
    message = 'Jeton invalide ou expiré';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'JSON invalide';
  }

  if (status >= 500) console.error('💥', err);

  res.status(status).json({ error: { status, message, details } });
}
