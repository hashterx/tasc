<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { Button } from '$lib/components/ui/button';
	import { Card } from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import * as NativeSelect from '$lib/components/ui/native-select/index.js';
	import ImportLoader from '$lib/components/user/eleve/ImportLoader.svelte';
	import type { PageProps } from './$types';
	import type { ActionResult } from '@sveltejs/kit';
	import type { ResumeImport } from '$lib/server/eleveImport';
	import {
		ArrowLeft,
		CheckCircle2,
		AlertTriangle,
		XCircle,
		FileSpreadsheet,
		Download,
		Upload,
		Info,
		SkipForward,
		RefreshCw,
		Users,
		X,
		FileSearch,
		FileText,
		ChevronDown
	} from '@lucide/svelte/icons';
	import { PageHeader } from '$lib/components/ui/page-header';
	import { PageSection } from '$lib/components/ui/page-section';

	const { data }: PageProps = $props();

	let fichier = $state<File | null>(null);
	let survol = $state(false);
	let erreur = $state('');
	let chargement = $state(false);
	let resultat = $state<{
		simulation: boolean;
		nomFichier: string;
		resume: ResumeImport;
	} | null>(null);
	let fileInput = $state<HTMLInputElement | null>(null);
	let formElement = $state<HTMLFormElement | null>(null);

	const fichierTropGros = $derived(fichier ? fichier.size > data.tailleMax : false);

	function tailleLisible(octets: number): string {
		if (octets < 1024) return `${octets} o`;
		if (octets < 1024 * 1024) return `${Math.round(octets / 1024)} Ko`;
		return `${(octets / 1024 / 1024).toFixed(1)} Mo`;
	}

	function accepterFichier(choisi: File | null) {
		erreur = '';
		resultat = null;
		if (!choisi) {
			fichier = null;
			return;
		}
		const extension = choisi.name.match(/\.[^.]+$/)?.[0]?.toLowerCase() ?? '';
		if (!data.extensions.includes(extension)) {
			erreur = `Format non pris en charge (${extension || 'inconnu'}). Utilisez : ${data.extensions.join(', ')}`;
			fichier = null;
			if (fileInput) fileInput.value = '';
			return;
		}
		fichier = choisi;
	}

	function choisirFichier(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		accepterFichier(input.files?.[0] ?? null);
	}

	function deposer(e: DragEvent) {
		e.preventDefault();
		survol = false;
		const choisi = e.dataTransfer?.files?.[0] ?? null;
		if (!choisi) return;
		if (fileInput && typeof DataTransfer !== 'undefined') {
			const dt = new DataTransfer();
			dt.items.add(choisi);
			fileInput.files = dt.files;
		}
		accepterFichier(choisi);
	}

	function effacerFichier() {
		fichier = null;
		if (fileInput) fileInput.value = '';
	}

	function telechargerRapport() {
		if (!resultat) return;
		const r = resultat.resume;
		const echapper = (v: string) => `"${v.replace(/"/g, '""')}"`;
		const lignes: string[] = [['Type', 'Feuille', 'Ligne', 'Élève', 'Message'].join(';')];
		for (const e of r.erreurs) {
			lignes.push(
				['Rejet', e.feuille ?? '', String(e.ligne), e.nom ?? '', e.messages.join(' ; ')]
					.map(echapper)
					.join(';')
			);
		}
		for (const a of r.avertissements) {
			lignes.push(
				['Avertissement', a.feuille ?? '', String(a.ligne), a.nom ?? '', a.messages.join(' ; ')]
					.map(echapper)
					.join(';')
			);
		}
		const blob = new Blob(['\uFEFF' + lignes.join('\r\n')], { type: 'text/csv;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		const lien = document.createElement('a');
		lien.href = url;
		lien.download = `rapport-import-${resultat.nomFichier.replace(/\.[^.]+$/, '')}.csv`;
		lien.click();
		URL.revokeObjectURL(url);
	}
</script>

<div class="flex min-h-0 flex-1 flex-col bg-background text-foreground">
	<div class="flex-1 overflow-y-auto">
		<div class="mx-auto w-full max-w-4xl p-4 md:p-6">
			<PageHeader
				title="Importer des élèves"
				description={data.annee ? `Année ${data.annee.nom} · Excel / CSV` : 'Excel / CSV'}
				icon={FileSpreadsheet}
			>
				{#snippet actions()}
					<Button
						variant="outline"
						size="sm"
						href="/eleves/modele?format=xlsx"
						data-sveltekit-reload
						class="gap-1.5"
					>
						<Download class="size-3.5" /> Modèle .xlsx
					</Button>
					<Button
						variant="outline"
						size="sm"
						href="/eleves/modele?format=csv"
						data-sveltekit-reload
						class="gap-1.5"
					>
						<Download class="size-3.5" /> .csv
					</Button>
				{/snippet}
			</PageHeader>

			{#if !data.annee}
				<PageSection padded>
					<Card class="border-destructive/40 p-3">
						<p class="flex items-center gap-2 text-sm text-destructive">
							<AlertTriangle class="size-4" />
							Activez une année scolaire avant d'importer.
						</p>
					</Card>
				</PageSection>
			{/if}

			<PageSection padded>
				<Card class="animate-slide-up stagger-1 mt-4 p-4 opacity-0 md:p-5">
					<form
						method="POST"
						action="?/importer"
						enctype="multipart/form-data"
						bind:this={formElement}
						use:enhance={() => {
							erreur = '';
							chargement = true;
							return async ({
								result,
								update
							}: {
								result: ActionResult;
								update: (opts?: { reset?: boolean }) => Promise<void>;
							}) => {
								chargement = false;
								if (result.type === 'failure') {
									const d = result.data as { error?: string } | undefined;
									erreur = d?.error || 'Import impossible.';
								} else if (result.type === 'success') {
									const d = result.data as {
										ok?: boolean;
										simulation?: boolean;
										nomFichier?: string;
										resume?: ResumeImport;
									};
									if (d?.ok && d.resume) {
										resultat = {
											simulation: Boolean(d.simulation),
											nomFichier: d.nomFichier || fichier?.name || '',
											resume: d.resume
										};
										if (!d.simulation && d.resume.crees > 0) {
											formElement?.reset();
											fichier = null;
										}
									}
								} else if (result.type === 'error') {
									erreur = result.error?.message || 'Erreur serveur.';
								}
								await update({ reset: false });
							};
						}}
						class="space-y-4"
					>
						<label
							for="fichier"
							class="relative flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-7 text-center transition-all {survol
								? 'scale-[1.01] border-primary bg-primary/10'
								: fichier
									? 'border-primary/40 bg-primary/5'
									: 'border-border bg-muted/20 hover:border-primary/40 hover:bg-primary/5'} {fichierTropGros
								? 'border-destructive/60'
								: ''}"
							ondragover={(e) => {
								e.preventDefault();
								survol = true;
							}}
							ondragleave={() => (survol = false)}
							ondrop={deposer}
						>
							{#if fichier}
								<div class="flex size-11 items-center justify-center rounded-xl bg-primary/10">
									<FileSpreadsheet class="size-6 text-primary" />
								</div>
								<p class="mt-1 max-w-full truncate text-sm font-semibold">{fichier.name}</p>
								<p class="text-xs text-muted-foreground">
									{tailleLisible(fichier.size)} · cliquer pour remplacer
								</p>
								<button
									type="button"
									onclick={(e) => {
										e.preventDefault();
										e.stopPropagation();
										effacerFichier();
									}}
									class="absolute top-2 right-2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
									title="Retirer le fichier"
									aria-label="Retirer le fichier"
								>
									<X class="size-4" />
								</button>
							{:else}
								<div class="flex size-11 items-center justify-center rounded-xl bg-muted">
									<Upload class="size-5 text-muted-foreground" />
								</div>
								<p class="mt-1 text-sm font-medium">Déposez un fichier ou cliquez</p>
								<p class="text-xs text-muted-foreground">
									{data.extensions.join(' · ')} · max {data.tailleMax / 1024 / 1024} Mo
								</p>
							{/if}
							<input
								id="fichier"
								name="fichier"
								type="file"
								accept=".csv,.xlsx,.xlsm,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
								class="sr-only"
								bind:this={fileInput}
								onchange={choisirFichier}
							/>
						</label>
						{#if fichierTropGros}
							<p class="-mt-2 text-xs text-destructive">
								Fichier trop lourd (max {data.tailleMax / 1024 / 1024} Mo).
							</p>
						{/if}

						<p class="flex items-center gap-1.5 text-[11px] text-muted-foreground">
							<Info class="size-3.5 shrink-0 text-primary" />
							Obligatoires : nom, sexe, date et lieu de naissance, adresse, responsable
						</p>

						<div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
							<div class="grid gap-1">
								<span class="text-[11px] font-medium text-muted-foreground">Classe</span>
								<NativeSelect.Root
									id="classe"
									name="classe"
									class="w-full"
									value="auto"
									title="Colonne Classe du fichier ou classe imposée"
								>
									<NativeSelect.Option value="auto">Depuis le fichier</NativeSelect.Option>
									{#each data.classes as c (c.id)}
										<NativeSelect.Option value={c.id}>{c.nom}</NativeSelect.Option>
									{/each}
								</NativeSelect.Root>
							</div>
							<div class="grid gap-1">
								<span class="text-[11px] font-medium text-muted-foreground">Doublons (même IM)</span>
								<NativeSelect.Root id="doublons" name="doublons" class="w-full" value="ignorer">
									<NativeSelect.Option value="ignorer">Ignorer</NativeSelect.Option>
									<NativeSelect.Option value="mettre-a-jour">Mettre à jour</NativeSelect.Option>
								</NativeSelect.Root>
							</div>
							<label
								class="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border px-3 transition-colors hover:bg-muted/30 sm:col-span-2 lg:col-span-1"
								title="Crée les classes du fichier absentes de l'année (ex. SECONDE 2, TERMINAL S)"
							>
								<input type="hidden" name="creerClasses" value="0" />
								<input
									type="checkbox"
									name="creerClasses"
									value="1"
									checked
									class="size-4 accent-primary"
								/>
								<span class="py-2 text-sm">Créer les classes manquantes</span>
							</label>
						</div>

						{#if erreur}
							<div
								class="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-2.5 text-sm text-destructive"
							>
								<XCircle class="mt-0.5 size-4 shrink-0" />
								<span>{erreur}</span>
							</div>
						{/if}

						<div class="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
							<Button
								variant="outline"
								type="submit"
								name="simulation"
								value="1"
								disabled={!fichier || !data.annee || fichierTropGros || chargement}
								class="gap-1.5"
							>
								<FileSearch class="size-3.5" /> Analyser
							</Button>
							<Button
								type="submit"
								disabled={!fichier || !data.annee || fichierTropGros || chargement}
								class="gap-1.5"
							>
								<Upload class="size-3.5" /> Importer
							</Button>
						</div>
					</form>
				</Card>
			</PageSection>

			{#if resultat}
				{@const r = resultat.resume}
				<PageSection padded>
					<Card class="animate-slide-up mt-5 overflow-hidden p-0 opacity-0">
						<div
							class="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 {resultat.simulation
								? 'bg-amber-500/5'
								: 'bg-emerald-500/5'}"
						>
							<div class="flex items-center gap-2">
								{#if resultat.simulation}
									<Info class="size-4 text-amber-600" />
								{:else}
									<CheckCircle2 class="size-4 text-emerald-600" />
								{/if}
								<h2 class="text-sm font-semibold">
									{resultat.simulation ? 'Analyse' : 'Import terminé'}
								</h2>
								<span class="truncate text-xs text-muted-foreground">
									· {resultat.nomFichier} · {r.dureeMs} ms
								</span>
							</div>
							<div class="flex gap-2">
								{#if r.erreurs.length > 0 || r.avertissements.length > 0}
									<Button size="sm" variant="outline" class="gap-1.5" onclick={telechargerRapport}>
										<FileText class="size-3.5" /> Rapport
									</Button>
								{/if}
								{#if !resultat.simulation && r.crees > 0}
									<Button size="sm" variant="outline" class="gap-1.5" onclick={() => goto('/eleves')}>
										<Users class="size-3.5" /> Élèves
									</Button>
								{/if}
							</div>
						</div>

						<div class="grid grid-cols-2 gap-2 p-3 sm:grid-cols-5">
							<div class="rounded-lg border border-border p-2.5">
								<p class="text-[11px] text-muted-foreground">Lignes</p>
								<p class="text-xl font-bold">{r.total}</p>
							</div>
							<div class="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-2.5">
								<p class="flex items-center gap-1 text-[11px] text-muted-foreground">
									<CheckCircle2 class="size-3 text-emerald-600" />
									{resultat.simulation ? 'À créer' : 'Créés'}
								</p>
								<p class="text-xl font-bold text-emerald-600">{r.crees}</p>
							</div>
							<div class="rounded-lg border border-sky-500/30 bg-sky-500/5 p-2.5">
								<p class="flex items-center gap-1 text-[11px] text-muted-foreground">
									<RefreshCw class="size-3 text-sky-600" />
									{resultat.simulation ? 'À mettre à jour' : 'Mis à jour'}
								</p>
								<p class="text-xl font-bold text-sky-600">{r.misAJour}</p>
							</div>
							<div class="rounded-lg border border-border bg-muted/30 p-2.5">
								<p class="flex items-center gap-1 text-[11px] text-muted-foreground">
									<SkipForward class="size-3" /> Ignorés
								</p>
								<p class="text-xl font-bold">{r.ignores}</p>
							</div>
							<div class="rounded-lg border border-destructive/30 bg-destructive/5 p-2.5">
								<p class="flex items-center gap-1 text-[11px] text-muted-foreground">
									<XCircle class="size-3 text-destructive" /> Rejetés
								</p>
								<p class="text-xl font-bold text-destructive">{r.rejetes}</p>
							</div>
						</div>

						<div class="space-y-3 border-t border-border p-3">
							{#if (r.classesCreees?.length ?? 0) > 0 || r.classesUtilisees.length > 0}
								<div class="flex flex-col gap-2">
									{#if (r.classesCreees?.length ?? 0) > 0}
										<div class="flex flex-wrap items-center gap-1.5">
											<span class="text-[11px] font-medium text-emerald-700 dark:text-emerald-500">
												{resultat.simulation ? 'À créer' : 'Créées'} :
											</span>
											{#each r.classesCreees as c (c.nom)}
												<Badge variant="secondary" class="gap-1 text-[11px]">
													{c.nom} <span class="font-bold">· {c.eleves}</span>
												</Badge>
											{/each}
										</div>
									{/if}
									{#if r.classesUtilisees.length > 0}
										<div class="flex flex-wrap items-center gap-1.5">
											<span class="text-[11px] font-medium text-muted-foreground">Élèves :</span>
											{#each r.classesUtilisees as c (c.nom)}
												<Badge variant="secondary" class="gap-1 text-[11px]">
													{c.nom} <span class="font-bold">· {c.eleves}</span>
												</Badge>
											{/each}
										</div>
									{/if}
								</div>
							{/if}

							{#if r.erreurs.length > 0}
								<div class="rounded-lg border border-destructive/30 bg-destructive/5 p-2.5">
									<p class="flex items-center gap-1.5 text-xs font-semibold text-destructive">
										<XCircle class="size-3.5" /> Rejets ({r.erreurs.length})
									</p>
									<ul class="mt-1.5 max-h-40 space-y-0.5 overflow-y-auto text-[11px]">
										{#each r.erreurs as e, i (i)}
											<li class="text-muted-foreground">
												<span class="font-medium text-foreground">
													{e.feuille ? `${e.feuille} · ` : ''}L.{e.ligne}
												</span>
												{e.nom ? ` ${e.nom}` : ''} — {e.messages.join(', ')}
											</li>
										{/each}
									</ul>
								</div>
							{/if}

							{#if r.avertissements.length > 0}
								<details class="group rounded-lg border border-amber-500/30 bg-amber-500/5 p-2.5">
									<summary
										class="flex cursor-pointer list-none items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-500"
									>
										<AlertTriangle class="size-3.5" /> Avertissements ({r.avertissements.length})
										<ChevronDown
											class="ml-auto size-3.5 transition-transform group-open:rotate-180"
										/>
									</summary>
									<ul class="mt-1.5 max-h-44 space-y-0.5 overflow-y-auto text-[11px]">
										{#each r.avertissements as a, i (i)}
											<li class="text-muted-foreground">
												<span class="font-medium text-foreground">
													{a.feuille ? `${a.feuille} · ` : ''}L.{a.ligne}
												</span>
												{a.nom ? ` ${a.nom}` : ''} — {a.messages.join(' ; ')}
											</li>
										{/each}
									</ul>
								</details>
							{/if}

							<details class="group rounded-lg border border-border p-2.5">
								<summary
									class="flex cursor-pointer list-none items-center gap-1.5 text-xs font-medium text-muted-foreground"
								>
									<Info class="size-3.5" /> Colonnes ({r.colonnes.reconnues.length} reconnues
									{#if r.colonnes.ignorees?.length}, {r.colonnes.ignorees.length} ignorées{/if}
									{#if r.colonnes.inconnues.length}, {r.colonnes.inconnues.length} inconnues{/if})
									<ChevronDown class="ml-auto size-3.5 transition-transform group-open:rotate-180" />
								</summary>
								<div class="mt-2 space-y-1 text-[11px] text-muted-foreground">
									{#if r.colonnes.reconnues.length > 0}
										<p>
											<span class="text-foreground">Reconnues :</span>
											{r.colonnes.reconnues.join(', ')}
										</p>
									{/if}
									{#if r.colonnes.ignorees?.length}
										<p>
											<span class="text-foreground">Ignorées :</span>
											{r.colonnes.ignorees.join(', ')}
										</p>
									{/if}
									{#if r.colonnes.manquantes?.length}
										<p>
											<span class="text-foreground">Absentes :</span>
											{r.colonnes.manquantes.join(', ')}
										</p>
									{/if}
									{#if r.colonnes.inconnues.length > 0}
										<p>
											<span class="text-foreground">Inconnues :</span>
											{r.colonnes.inconnues.join(', ')}
										</p>
									{/if}
								</div>
							</details>
						</div>
					</Card>
				</PageSection>

				<PageSection padded>
					<details class="group mt-5 rounded-xl border border-border bg-card">
						<summary
							class="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium"
						>
							<Info class="size-4 text-primary" /> Colonnes reconnues
							<span class="ml-auto text-xs font-normal text-muted-foreground">
								<span class="text-destructive">*</span> obligatoire · prénom facultatif
							</span>
							<ChevronDown
								class="size-4 text-muted-foreground transition-transform group-open:rotate-180"
							/>
						</summary>
						<div class="overflow-x-auto border-t border-border">
							<table class="w-full text-left text-xs">
								<thead class="bg-muted/50 text-muted-foreground">
									<tr>
										<th class="px-3 py-2 font-medium">Colonne</th>
										<th class="px-3 py-2 font-medium">Exemple</th>
										<th class="px-3 py-2 font-medium">Synonymes</th>
									</tr>
								</thead>
								<tbody>
									{#each data.colonnes as c (c.entete)}
										<tr class="border-t border-border">
											<td class="px-3 py-1.5 font-medium">
												{c.entete}
												{#if c.obligatoire}
													<span class="text-destructive">*</span>
												{/if}
											</td>
											<td class="px-3 py-1.5 text-muted-foreground">{c.exemple || '—'}</td>
											<td class="px-3 py-1.5 text-muted-foreground">{c.synonymes.join(', ')}</td>
										</tr>
									{/each}
								</tbody>
							</table>
							<p class="border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
								Champ obligatoire vide : ligne rejetée · colonne absente : tolérée · prénom ou IM absent
								: complété
							</p>
						</div>
					</details>
				</PageSection>
			{/if}
		</div>
	</div>

	<ImportLoader ouvert={chargement} nomFichier={fichier?.name ?? ''} />
</div>
