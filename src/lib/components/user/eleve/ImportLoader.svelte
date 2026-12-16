<script lang="ts">
	import { GraduationCap, FileSpreadsheet } from '@lucide/svelte/icons';
	import { fly, fade } from 'svelte/transition';

	type Props = {
		ouvert: boolean;
		nomFichier?: string;
	};

	let { ouvert, nomFichier = '' }: Props = $props();

	// Étapes indicatives : le traitement est séquentiel côté serveur
	// (lecture → analyse → écriture), l'affichage suit le temps écoulé.
	const etapes = ['Lecture du fichier', 'Vérification des colonnes', 'Enregistrement des élèves'];
	let secondes = $state(0);
	let etape = $state(0);

	$effect(() => {
		if (!ouvert) {
			secondes = 0;
			etape = 0;
			return;
		}
		const debut = Date.now();
		const timer = setInterval(() => {
			secondes = Math.floor((Date.now() - debut) / 1000);
			etape = Math.min(etapes.length - 1, Math.floor(secondes / 2));
		}, 250);
		return () => clearInterval(timer);
	});
</script>

{#if ouvert}
	<div
		class="fixed inset-0 z-[9999] flex items-center justify-center bg-background/85 p-4 backdrop-blur-md"
		transition:fade={{ duration: 150 }}
		role="status"
		aria-live="polite"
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

			<p class="mt-5 text-sm font-semibold text-foreground">Import en cours…</p>
			<p class="mt-1 text-xs text-muted-foreground">{etapes[etape]} · {secondes}s</p>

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
					style="animation: import-glisse 1.3s ease-in-out infinite"
				></div>
			</div>

			<p class="mt-4 text-[11px] leading-relaxed text-muted-foreground">
				Ne fermez pas cette page : les élèves sont ajoutés un par un et rattachés à leur classe.
			</p>
		</div>
	</div>
{/if}

<style>
	@keyframes import-glisse {
		0% {
			transform: translateX(-100%);
		}
		100% {
			transform: translateX(200%);
		}
	}
</style>
