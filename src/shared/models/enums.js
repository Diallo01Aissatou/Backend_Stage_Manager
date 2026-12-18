 // Enumérations métier (conformes au cahier des charges).

export const ROLES = ['ADMIN', 'STAGIAIRE'];

// Statuts d'un stagiaire : Actif, Terminé, Suspendu.
export const STAGIAIRE_STATUTS = ['ACTIF', 'TERMINE', 'SUSPENDU'];

// Cycle d'une tâche : À faire → En cours → En attente de validation → Terminé.
export const TACHE_STATUTS = ['A_FAIRE', 'EN_COURS', 'EN_ATTENTE_VALIDATION', 'TERMINE'];

// Statuts qu'un stagiaire a le droit de poser lui-même (la validation passe par la soumission).
export const TACHE_STATUTS_STAGIAIRE = ['A_FAIRE', 'EN_COURS'];
