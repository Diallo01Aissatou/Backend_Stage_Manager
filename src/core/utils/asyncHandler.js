// Enrobe un handler async pour router les rejets vers le middleware d'erreur.
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
