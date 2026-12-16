<script lang="ts">
	import PersonCard from '$lib/components/user/PersonCard.svelte';
	import SearchInput from '$lib/components/user/SearchInput.svelte';
	import Button from '$lib/components/ui/button/button.svelte';
	import { Card } from '$lib/components/ui/card';
	import { Users, Plus } from '@lucide/svelte/icons';
	import { goto } from '$app/navigation';
	import type { PageProps } from './$types';
	import { PageHeader } from '$lib/components/ui/page-header';
	import { PageSection } from '$lib/components/ui/page-section';
	import { EmptyState } from '$lib/components/ui/empty-state';

	const { data }: PageProps = $props();
	let personnes = $state([...data.personnes]);

	let searchText = $state('');

	const filteredPersonnel = $derived(
		personnes.filter((p) =>
			`${p.name}${p.lastname}${p.email}${p.domicile}${p.fokontany}${p.commune}${p.phone}`
				.toLowerCase()
				.includes(searchText.toLowerCase())
		)
	);

	function supprimerPersonne(id: string) {
		personnes = personnes.filter((p) => p.id !== id);
	}

	function goNew() {
		goto('/personne/new');
	}
</script>

<div class="flex min-h-0 flex-1 flex-col bg-background text-foreground">
	<div class="flex-1 overflow-y-auto">
		<PageHeader
			title="Personnels"
			description={filteredPersonnel.length === 0 ? 'Aucun membre enregistré' : `${filteredPersonnel.length} membre${filteredPersonnel.length > 1 ? 's' : ''}`}
			icon={Users}
		>
			{#snippet actions()}
				<Button class="h-9 gap-2 rounded-lg px-5 text-sm font-medium" onclick={goNew}>
					<Plus class="size-3.5" />
					Nouveau
				</Button>
			{/snippet}
		</PageHeader>

		<PageSection padded>
			<Card class="p-4">
				<SearchInput bind:value={searchText} placeholder="Rechercher une personne" />
			</Card>
		</PageSection>

		<PageSection padded>
			{#if personnes.length === 0}
				<EmptyState
					icon={Users}
					title="Aucun membre enregistré"
					description="Ajoutez un membre du personnel pour commencer."
					actionLabel="Nouveau"
					onclick={goNew}
				/>
			{:else if filteredPersonnel.length === 0}
				<EmptyState
					icon={Users}
					title="Aucun résultat"
					description="Aucune personne ne correspond à votre recherche."
				/>
			{:else}
				<div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
					{#each filteredPersonnel as p, i (p.id)}
						<div class="animate-slide-up opacity-0" style="animation-delay: {Math.min(i * 50, 400)}ms">
							<PersonCard
								personne={p}
								role={p.compte?.role || 'PERSONNEL'}
								detail={p.commune ? `Commune - ${p.commune}` : p.domicile ? `Domicile - ${p.domicile}` : ''}
								hrefProfil={`/profil/${p.compte?.id || p.id}`}
								onDelete={supprimerPersonne}
							/>
						</div>
					{/each}
				</div>
			{/if}
		</PageSection>
	</div>
</div>
