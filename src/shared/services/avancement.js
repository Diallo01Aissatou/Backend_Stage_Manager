// Calcul de l'avancement : % de tâches terminées.
export function tauxAvancement(taches) {
  if (!taches.length) return 0;
  const terminees = taches.filter((t) => t.statut === 'TERMINE').length;
  return Math.round((terminees / taches.length) * 100);
}

export function resumeTaches(taches) {
  return {
    total: taches.length,
    terminees: taches.filter((t) => t.statut === 'TERMINE').length,
    enCours: taches.filter((t) => t.statut === 'EN_COURS').length,
    enAttente: taches.filter((t) => t.statut === 'EN_ATTENTE_VALIDATION').length,
    avancement: tauxAvancement(taches),
  };
}
