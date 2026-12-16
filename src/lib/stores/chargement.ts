import { derived, writable } from 'svelte/store';

const compteur = writable(0);

/** Vrai dès qu'au moins un chargement (navigation, formulaire, requête) est en cours. */
export const chargement = derived(compteur, (n) => n > 0);

export function demarrerChargement() {
	compteur.update((n) => n + 1);
}

export function terminerChargement() {
	compteur.update((n) => Math.max(0, n - 1));
}
