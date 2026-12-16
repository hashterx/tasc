<script lang="ts">
	import { GraduationCap, FileSpreadsheet } from '@lucide/svelte/icons';
	import { fly, fade } from 'svelte/transition';

	type Props = {
		ouvert: boolean;
		/** Titre affiché dans la carte. */
		titre?: string;
		/** Étapes indicatives affichées avec le temps écoulé. */
		etapes?: string[];
		/** Nom de fichier affiché sous le titre (import). */
		nomFichier?: string;
		/** Délai avant apparition (ms) pour éviter un flash sur les actions très rapides. */
		delai?: number;
	};

	let {
		ouvert,
		titre = 'Chargement en cours…',
		etapes = [],
		nomFichier = '',
		delai = 0
	}: Props = $props();

	let visible = $state(false);
	let secondes = $state(0);
	let etape = $state(0);

	$effect(() => {
		if (!ouvert) {
			visible = false;
			secondes = 0;
			etape = 0;
			return;
		}

		visible = delai <= 0;
		secondes = 0;
		etape = 0;
		const debut = Date.now();

		const timerDelai =
			delai > 0
				? setTimeout(() => {
						visible = true;
					}, delai)
				: null;

		const timer = setInterval(() => {
			secondes = Math.floor((Date.now() - debut) / 1000);
			if (etapes.length > 0) {
				etape = Math.min(etapes.length - 1, Math.floor(secondes / 2));
			}
		}, 250);

		return () => {
			if (timerDelai) clearTimeout(timerDelai);
			clearInterval(timer);
		};
	});

	const sousTitre = $derived(
		etapes.length > 0 ? `${etapes[etape]} · ${secondes}s` : `Veuillez patienter · ${secondes}s`
	);
</script>

{#if visible}
	<div
		class="fixed inset-0 z-[9999] flex items-center justify-center bg-background/85 p-4 backdrop-blur-md"
		transition:fade={{ duration: 150 }}
		role="status"
		aria-live="polite"
		aria-busy="true"
	>
		<div
			class="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-2xl"
			transition:fly={{ y: 12, duration: 200 }}
		>
			<!-- Anneau animé autour de la toque : rappelle le monde scolaire sans surcharge -->
			<div class="relative mx-auto flex size-20 items-center justify-center">
				<span class="absolute inset-0 rounded-full border border-primary/15"></span>
				<span
					class="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-primary border-r-primary/40"
					style="animation-duration: 1.1s"
				></span>
				<span class="absolute inset-2 rounded-full bg-primary/5"></span>
				<GraduationCap class="relative size-8 text-primary" />
			</div>

			<p class="mt-5 text-sm font-semibold text-foreground">{titre}</p>
			<p class="mt-1 text-xs text-muted-foreground">{sousTitre}</p>

			{#if nomFichier}
				<p
					class="mx-auto mt-3 flex max-w-full items-center justify-center gap-1.5 truncate rounded-md bg-muted px-2.5 py-1 text-[11px] text-muted-foreground"
					title={nomFichier}
				>
					<FileSpreadsheet class="size-3 shrink-0" />
					<span class="truncate">{nomFichier}</span>
				</p>
			{/if}

			<!-- Barre indéterminée (shimmer) -->
			<div class="mt-5 h-1.5 overflow-hidden rounded-full bg-muted">
				<div
					class="h-full w-1/2 rounded-full bg-primary/70"
					style="animation: chargement-glisse 1.3s ease-in-out infinite"
				></div>
			</div>
		</div>
	</div>
{/if}

<style>
	@keyframes chargement-glisse {
		0% {
			transform: translateX(-100%);
		}
		100% {
			transform: translateX(200%);
		}
	}
</style>
