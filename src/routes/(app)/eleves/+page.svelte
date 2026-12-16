<script lang="ts">
	import EleveCard from '$lib/components/user/eleve/EleveCard.svelte';
	import SearchInput from '$lib/components/user/SearchInput.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Card } from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu/index.js';
	import {
		GraduationCap,
		UserPlus,
		Upload,
		Download,
		FileSpreadsheet,
		FileText
	} from '@lucide/svelte/icons';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import type { PageProps } from './$types';
	import { PageHeader } from '$lib/components/ui/page-header';
	import { PageSection } from '$lib/components/ui/page-section';
	import { EmptyState } from '$lib/components/ui/empty-state';

	const { data }: PageProps = $props();

	const anneeSelectionnee = $derived(Boolean($page.data.anneeActiveId));

	let listEleve = $state([...data.list_eleve]);
	let searchText = $state('');
	let selectedClasse = $state('Toutes');

	const classes = $derived([...new Set(data.list_eleve.map((e) => e.classe))]);

	const classeExportId = $derived(
		selectedClasse === 'Toutes' ? null : (data.classes.find((c) => c.nom === selectedClasse)?.id ?? null)
	);
	const suffixeClasse = $derived(classeExportId ? `&classe=${classeExportId}` : '');

	const elevesFiltres = $derived(
		listEleve.filter((e) => {
			const matchSearch = `${e.nom} ${e.prenom}`.toLowerCase().includes(searchText.toLowerCase());
			const matchClasse = selectedClasse === 'Toutes' || e.classe === selectedClasse;
			return matchSearch && matchClasse;
		})
	);

	function supprimerEleve(id: string) {
		listEleve = listEleve.filter((e) => e.id !== id);
	}
</script>

<div class="flex min-h-0 flex-1 flex-col bg-background text-foreground">
	<PageHeader
		title="Élèves"
		description={elevesFiltres.length === 0 ? 'Aucun élève trouvé' : `${elevesFiltres.length} élève${elevesFiltres.length > 1 ? 's' : ''} inscrit${elevesFiltres.length > 1 ? 's' : ''}`}
		icon={GraduationCap}
	>
		{#snippet actions()}
			<div class="flex flex-wrap items-center gap-2">
				<a
					href="/eleves/importer"
					class="inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 gap-2"
					title={anneeSelectionnee ? undefined : "Aucune année scolaire n'est sélectionnée"}
				>
					<Upload class="size-3.5" />
					Importer
				</a>
				<DropdownMenu.Root>
					<DropdownMenu.Trigger
						class="inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 gap-2"
						disabled={!anneeSelectionnee}
					>
						<Download class="size-3.5" />
						Exporter
					</DropdownMenu.Trigger>
					<DropdownMenu.Content align="end">
						<DropdownMenu.Label>
							{selectedClasse === 'Toutes' ? 'Toutes les classes' : selectedClasse}
						</DropdownMenu.Label>
						<DropdownMenu.Separator />
						<DropdownMenu.Item>
							{#snippet child({ props })}
								<a
									href="/eleves/export?format=xlsx{suffixeClasse}"
									data-sveltekit-reload
									{...props}
								>
									<FileSpreadsheet class="size-4" /> Excel (.xlsx)
								</a>
							{/snippet}
						</DropdownMenu.Item>
						<DropdownMenu.Item>
							{#snippet child({ props })}
								<a
									href="/eleves/export?format=csv{suffixeClasse}"
									data-sveltekit-reload
									{...props}
								>
									<FileText class="size-4" /> CSV (.csv)
								</a>
							{/snippet}
						</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
				<Button
					size="sm"
					onclick={() => goto('/eleves/new')}
					disabled={!anneeSelectionnee}
					title={anneeSelectionnee ? undefined : "Aucune année scolaire n'est sélectionnée"}
					class="gap-2"
				>
					<UserPlus class="size-3.5" />
					Nouvel élève
				</Button>
			</div>
		{/snippet}
	</PageHeader>

	<div class="flex-1 overflow-y-auto">
		<PageSection title="Filtres" padded>
			<div class="flex flex-wrap items-center gap-3">
				<div class="flex-1 min-w-0">
					<SearchInput placeholder="Rechercher un élève..." bind:value={searchText} class="w-full" />
				</div>
				<div class="flex items-center gap-2 flex-wrap">
					<Badge
						variant={selectedClasse === 'Toutes' ? 'default' : 'outline'}
						class="cursor-pointer transition-all hover:shadow-sm whitespace-nowrap"
						onclick={() => (selectedClasse = 'Toutes')}
					>
						Toutes les classes
					</Badge>
					{#each classes as c (c)}
						<Badge
							variant={selectedClasse === c ? 'default' : 'outline'}
							class="cursor-pointer transition-all hover:shadow-sm whitespace-nowrap"
							onclick={() => (selectedClasse = c)}
						>
							{c}
						</Badge>
					{/each}
				</div>
			</div>
		</PageSection>

		<PageSection padded>
			{#if elevesFiltres.length === 0}
				<EmptyState
					icon={GraduationCap}
					title="Aucun élève trouvé"
					description="Essayez de modifier vos critères de recherche."
					actionLabel="Ajouter un élève"
					actionHref="/eleves/new"
				/>
			{:else}
				<div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
					{#each elevesFiltres as eleve, i (eleve.id)}
						<div class="animate-slide-up" style="animation-delay: {Math.min(i * 50, 400)}ms">
							<EleveCard {eleve} onDelete={supprimerEleve} />
						</div>
					{/each}
				</div>
			{/if}
		</PageSection>
	</div>
</div>
