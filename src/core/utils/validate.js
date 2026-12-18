import { z } from 'zod';
import { ApiError } from '../errors/ApiError.js';

// Messages zod en français pour les champs absents (« Required » par défaut).
z.setErrorMap((issue, ctx) => {
  if (issue.code === 'invalid_type' && issue.received === 'undefined') return { message: 'Champ requis' };
  return { message: ctx.defaultError };
});

/** Valide `data` avec un schéma zod ; lève une 400 normalisée sinon. */
export function parse(schema, data) {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw ApiError.badRequest('Champs invalides', parsed.error.flatten().fieldErrors);
  }
  return parsed.data;
}

/** Échappe une saisie utilisateur avant de l'utiliser dans une RegExp. */
export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
