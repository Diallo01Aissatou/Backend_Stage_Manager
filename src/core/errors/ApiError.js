// Erreur applicative normalisée (message + code HTTP + éventuels détails).
export class ApiError extends Error {
  constructor(status, message, details = undefined) {
    super(message);
    this.status = status;
    this.details = details;
  }

  static badRequest(msg = 'Requête invalide', details) {
    return new ApiError(400, msg, details);
  }
  static unauthorized(msg = 'Non authentifié') {
    return new ApiError(401, msg);
  }
  static forbidden(msg = 'Accès refusé') {
    return new ApiError(403, msg);
  }
  static notFound(msg = 'Introuvable') {
    return new ApiError(404, msg);
  }
}
