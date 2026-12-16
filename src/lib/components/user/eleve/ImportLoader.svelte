<script lang="ts">
	import LoadingOverlay from '$lib/components/ui/loading-overlay/loading-overlay.svelte';

	type Props = {
		ouvert: boolean;
		nomFichier?: string;
	};

	let { ouvert, nomFichier = '' }: Props = $props();

	// Étapes indicatives : le traitement est séquentiel côté serveur
	// (lecture → analyse → écriture), l'affichage suit le temps écoulé.
	const etapes = ['Lecture du fichier', 'Vérification des colonnes', 'Enregistrement des élèves'];
</script>

<LoadingOverlay {ouvert} titre="Import en cours…" {etapes} {nomFichier} />
