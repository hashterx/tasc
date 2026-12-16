<script lang="ts">
	import { navigating } from '$app/stores';
	import { onMount } from 'svelte';
	import LoadingOverlay from '$lib/components/ui/loading-overlay/loading-overlay.svelte';
	import { chargement, demarrerChargement, terminerChargement } from '$lib/stores/chargement';

	const DELAI_NAVIGATION = 0;

	let navigationVisible = $state(false);

	// On affiche l'overlay immédiatement à la navigation pour que
	// l'utilisateur ne se retrouve jamais devant une page vide pendant
	// le chargement des données côté serveur.
	$effect(() => {
		if (!$navigating) return;
		const timer = setTimeout(() => {
			navigationVisible = true;
		}, DELAI_NAVIGATION);
		return () => {
			clearTimeout(timer);
			navigationVisible = false;
		};
	});

	function doitAfficher(urlBrute: string, methode: string): boolean {
		if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(methode)) return false;
		try {
			const url = new URL(urlBrute, window.location.href);
			if (url.origin !== window.location.origin) return false;
			// Les actions de l'import gèrent déjà leur propre overlay détaillé.
			if (window.location.pathname === '/eleves/importer') return false;
			// Notifications en arrière-plan : pas d'overlay bloquant.
			if (url.pathname.startsWith('/api/notifications')) return false;
			return true;
		} catch {
			return false;
		}
	}

	onMount(() => {
		const fetchOriginal = window.fetch;

		// Toutes les requêtes de mutation (formulaires enhance, fetch manuels…)
		// déclenchent le chargeur global.
		const fetchEnveloppe: typeof window.fetch = async (input, init) => {
			const url =
				typeof input === 'string'
					? input
					: input instanceof URL
						? input.href
						: input instanceof Request
							? input.url
							: String(input);
			const methode = (
				init?.method ?? (input instanceof Request ? input.method : 'GET')
			).toUpperCase();
			const afficher = doitAfficher(url, methode);
			if (afficher) demarrerChargement();
			try {
				return await fetchOriginal.call(window, input, init);
			} finally {
				if (afficher) terminerChargement();
			}
		};

		window.fetch = fetchEnveloppe;

		// Formulaires envoyés nativement (sans enhance) : l'overlay reste
		// affiché pendant le chargement de la page suivante.
		const onSoumission = (event: SubmitEvent) => {
			if (event.defaultPrevented) return;
			const formulaire = event.target;
			if (!(formulaire instanceof HTMLFormElement)) return;
			const methode = (formulaire.getAttribute('method') ?? 'get').toLowerCase();
			if (methode !== 'post') return;
			if (window.location.pathname === '/eleves/importer') return;
			demarrerChargement();
			// Filet de sécurité si la réponse est un téléchargement ou ne
			// navigue pas (la page se décharge normalement avant ce délai).
			setTimeout(() => terminerChargement(), 15000);
		};

		document.addEventListener('submit', onSoumission);

		return () => {
			window.fetch = fetchOriginal;
			document.removeEventListener('submit', onSoumission);
		};
	});

	const ouvert = $derived($chargement || navigationVisible);
</script>

<LoadingOverlay {ouvert} delai={0} />
