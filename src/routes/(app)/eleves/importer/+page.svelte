<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { Button } from '$lib/components/ui/button';
	import { Card } from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Label } from '$lib/components/ui/label';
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
		Users
	} from '@lucide/svelte/icons';

	const { data }: PageProps = $props();

	let fichier = $state<File | null>(null);
	let erreur = $state('');
	let chargement = $state(false);
	let resultat = $state<{
		simulation: boolean;
		nomFichier: string;
		resume: ResumeImport;
	} | null>(null);

	const fichierTropGros = $derived(fichier ? fichier.size > data.tailleMax : false);

	function choisirFichier(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const choisi = input.files?.[0] ?? null;
		erreur = '';
		resultat = null;
		if (choisi) {
			const extension = choisi.name.match(/\.[^.]+$/)?.[0]?.toLowerCase() ?? '';
			if (!data.extensions.includes(extension)) {
				erreur = `Format non pris en charge (${extension || 'inconnu'}). Utilisez : ${data.extensions.join(', ')}`;
				fichier = null;
				input.value = '';
				return;
			}
		}
		fichier = choisi;
	}

	let formElement = $state<HTMLFormElement | null>(null);
</script>

<main class="flex min-h-0 flex-1 flex-col bg-background text-foreground">
	<div class="flex-1 overflow-y-auto">
		<div class="mx-auto w-full max-w-5xl p-4 md:p-6">
			<!-- En-tête -->
			<div class="animate-slide-down flex flex-wrap items-center justify-between gap-3">
				<div class="flex items-center gap-3">
					<Button variant="outline" size="icon" href="/eleves" title="Retour aux élèves">
						<ArrowLeft class="size-4" />
					</Button>
					<div class="flex size-10 items-center justify-center rounded-xl bg-primary/10">
						<FileSpreadsheet class="size-5 text-primary" />
					</div>
					<div>
						<h1 class="text-xl font-bold tracking-tight">Importer des élèves</h1>
						<p class="text-xs text-muted-foreground">
							Depuis un fichier Excel (.xlsx) ou CSV — toutes les feuilles du classeur sont lues,
							les colonnes non reconnues sont ignorées et les valeurs manquantes reçoivent une
							valeur par défaut.
						</p>
					</div>
				</div>
				<div class="flex flex-wrap gap-2">
					<Button
						variant="outline"
						size="sm"
						href="/eleves/modele?format=xlsx"
						data-sveltekit-reload
						class="gap-2"
					>
						<Download class="size-3.5" /> Modèle Excel
					</Button>
					<Button
						variant="outline"
						size="sm"
						href="/eleves/modele?format=csv"
						data-sveltekit-reload
						class="gap-2"
					>
						<Download class="size-3.5" /> Modèle CSV
					</Button>
				</div>
			</div>

			{#if !data.annee}
				<Card class="mt-6 border-destructive/40 p-4">
					<p class="flex items-center gap-2 text-sm text-destructive">
						<AlertTriangle class="size-4" />
						Aucune année scolaire n'est sélectionnée : activez-en une avant d'importer des élèves.
					</p>
				</Card>
			{/if}

			<!-- Formulaire d'import -->
			<Card class="animate-slide-up stagger-1 mt-6 p-4 opacity-0 md:p-5">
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
								erreur = d?.error || 'Le fichier n’a pas pu être importé.';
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
								erreur = result.error?.message || 'Erreur serveur pendant l’import.';
							}
							await update({ reset: false });
						};
					}}
					class="space-y-5"
				>
					<!-- Zone de dépôt -->
					<div>
						<Label for="fichier" class="text-sm font-semibold">Fichier à importer</Label>
						<label
							for="fichier"
							class="mt-2 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/30 p-8 text-center transition-colors hover:border-primary/50 hover:bg-primary/5 {fichierTropGros
								? 'border-destructive/60'
								: ''}"
						>
							<Upload class="size-8 text-muted-foreground/60" />
							<span class="text-sm font-medium">
								{#if fichier}
									{fichier.name}
								{:else}
									Cliquez pour choisir un fichier
								{/if}
							</span>
							<span class="text-xs text-muted-foreground">
								{data.extensions.join(', ')} · max {data.tailleMax / 1024 / 1024} Mo
							</span>
							<input
								id="fichier"
								name="fichier"
								type="file"
								accept=".csv,.xlsx,.xlsm,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
								class="sr-only"
								onchange={choisirFichier}
							/>
						</label>
						{#if fichierTropGros}
							<p class="mt-1 text-xs text-destructive">
								Ce fichier dépasse la limite de {data.tailleMax / 1024 / 1024} Mo.
							</p>
						{/if}
					</div>

					<!-- Options -->
					<div class="grid gap-4 md:grid-cols-2">
						<div class="grid gap-2">
							<Label for="classe" class="text-sm font-semibold">Classe d'affectation</Label>
							<NativeSelect.Root id="classe" name="classe" class="w-full" value="auto">
								<NativeSelect.Option value="auto">
									Lire la colonne « Classe » du fichier
								</NativeSelect.Option>
								{#each data.classes as c (c.id)}
									<NativeSelect.Option value={c.id}>{c.nom}</NativeSelect.Option>
								{/each}
							</NativeSelect.Root>
							<p class="text-[11px] text-muted-foreground">
								En imposant une classe, la colonne « Classe » du fichier est ignorée.
							</p>
						</div>
						<div class="grid gap-2">
							<Label for="doublons" class="text-sm font-semibold">En cas de doublon (même IM)</Label
							>
							<NativeSelect.Root id="doublons" name="doublons" class="w-full" value="ignorer">
								<NativeSelect.Option value="ignorer">Ignorer la ligne</NativeSelect.Option>
								<NativeSelect.Option value="mettre-a-jour">
									Mettre à jour l'élève existant
								</NativeSelect.Option>
							</NativeSelect.Root>
							<p class="text-[11px] text-muted-foreground">
								Un même IM présent plusieurs fois dans le fichier : seule la première ligne est
								retenue. Les élèves sans IM reçoivent un numéro attribué automatiquement.
							</p>
						</div>
					</div>

					<label
						class="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-muted/30"
					>
						<input type="hidden" name="creerClasses" value="0" />
						<input
							type="checkbox"
							name="creerClasses"
							value="1"
							checked
							class="mt-0.5 size-4 accent-primary"
						/>
						<span class="space-y-0.5">
							<span class="block text-sm font-medium">
								Créer automatiquement les classes introuvables
							</span>
							<span class="block text-[11px] text-muted-foreground">
								Une colonne « CLASSE » contenant « SECONDE 2 », « PREMIERE OSE 1 », « TERMINAL S »…
								crée la classe manquante (niveau 2nde / 1ère / Tle) avant y d'affecter les élèves.
								Décochez pour laisser ces élèves sans classe.
							</span>
						</span>
					</label>

					{#if erreur}
						<div
							class="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
						>
							<XCircle class="mt-0.5 size-4 shrink-0" />
							<span>{erreur}</span>
						</div>
					{/if}

					<div class="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
						<Button variant="outline" type="button" href="/eleves">Annuler</Button>
						<Button
							variant="outline"
							type="submit"
							name="simulation"
							value="1"
							disabled={!fichier || !data.annee || fichierTropGros || chargement}
							class="gap-2"
						>
							<Info class="size-3.5" /> Analyser sans enregistrer
						</Button>
						<Button
							type="submit"
							disabled={!fichier || !data.annee || fichierTropGros || chargement}
							class="gap-2"
						>
							<Upload class="size-3.5" /> Importer les élèves
						</Button>
					</div>
				</form>
			</Card>

			<!-- Résultat -->
			{#if resultat}
				{@const r = resultat.resume}
				<Card class="animate-slide-up mt-6 overflow-hidden p-0 opacity-0">
					<div
						class="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 {resultat.simulation
							? 'bg-amber-500/5'
							: 'bg-emerald-500/5'}"
					>
						<div class="flex items-center gap-2">
							{#if resultat.simulation}
								<Info class="size-5 text-amber-600" />
							{:else}
								<CheckCircle2 class="size-5 text-emerald-600" />
							{/if}
							<div>
								<h2 class="text-sm font-semibold">
									{resultat.simulation
										? 'Analyse terminée (aucune modification enregistrée)'
										: 'Import terminé'}
								</h2>
								<p class="text-xs text-muted-foreground">
									{resultat.nomFichier} · {r.dureeMs} ms
									{#if r.feuilles?.length}
										· {r.feuilles.map((f) => `${f.nom} (${f.lignes})`).join(', ')}
									{/if}
								</p>
							</div>
						</div>
						{#if !resultat.simulation && r.crees > 0}
							<Button size="sm" variant="outline" class="gap-2" onclick={() => goto('/eleves')}>
								<Users class="size-3.5" /> Voir les élèves
							</Button>
						{/if}
					</div>

					<!-- Compteurs -->
					<div class="grid grid-cols-2 gap-3 p-4 md:grid-cols-5">
						<div class="rounded-lg border border-border bg-card p-3">
							<p class="text-[11px] text-muted-foreground">Lignes lues</p>
							<p class="text-2xl font-bold">{r.total}</p>
						</div>
						<div class="rounded-lg border border-border bg-emerald-500/5 p-3">
							<p class="flex items-center gap-1 text-[11px] text-muted-foreground">
								<CheckCircle2 class="size-3 text-emerald-600" />
								{resultat.simulation ? 'À créer' : 'Créés'}
							</p>
							<p class="text-2xl font-bold text-emerald-600">{r.crees}</p>
						</div>
						<div class="rounded-lg border border-border bg-sky-500/5 p-3">
							<p class="flex items-center gap-1 text-[11px] text-muted-foreground">
								<RefreshCw class="size-3 text-sky-600" />
								{resultat.simulation ? 'À mettre à jour' : 'Mis à jour'}
							</p>
							<p class="text-2xl font-bold text-sky-600">{r.misAJour}</p>
						</div>
						<div class="rounded-lg border border-border bg-muted/40 p-3">
							<p class="flex items-center gap-1 text-[11px] text-muted-foreground">
								<SkipForward class="size-3" /> Ignorés (doublons)
							</p>
							<p class="text-2xl font-bold">{r.ignores}</p>
						</div>
						<div class="rounded-lg border border-border bg-destructive/5 p-3">
							<p class="flex items-center gap-1 text-[11px] text-muted-foreground">
								<XCircle class="size-3 text-destructive" /> Rejetés
							</p>
							<p class="text-2xl font-bold text-destructive">{r.rejetes}</p>
						</div>
					</div>

					<div class="space-y-4 border-t border-border p-4">
						<!-- Classes créées -->
						{#if (r.classesCreees?.length ?? 0) > 0}
							<div class="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
								<p
									class="text-xs font-semibold tracking-wide text-emerald-700 uppercase dark:text-emerald-500"
								>
									{resultat.simulation
										? 'Classes qui seront créées'
										: 'Classes créées automatiquement'}
									({r.classesCreees.length})
								</p>
								<div class="mt-2 flex flex-wrap gap-2">
									{#each r.classesCreees as c (c.nom)}
										<Badge variant="secondary" class="gap-1">
											{c.nom} <span class="font-bold">· {c.eleves}</span>
										</Badge>
									{/each}
								</div>
							</div>
						{/if}

						<!-- Classes utilisées -->
						{#if r.classesUtilisees.length > 0}
							<div>
								<p class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
									Élèves par classe
								</p>
								<div class="mt-2 flex flex-wrap gap-2">
									{#each r.classesUtilisees as c (c.nom)}
										<Badge variant="secondary" class="gap-1">
											{c.nom} <span class="font-bold">· {c.eleves}</span>
										</Badge>
									{/each}
								</div>
							</div>
						{/if}

						<!-- Colonnes -->
						<div class="grid gap-3 md:grid-cols-4">
							<div>
								<p class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
									Colonnes reconnues
								</p>
								<p class="mt-1 text-xs text-muted-foreground">
									{r.colonnes.reconnues.length > 0 ? r.colonnes.reconnues.join(', ') : 'Aucune'}
								</p>
							</div>
							<div>
								<p class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
									Sans équivalent (ignorées)
								</p>
								<p class="mt-1 text-xs text-muted-foreground">
									{r.colonnes.ignorees?.length > 0 ? r.colonnes.ignorees.join(', ') : 'Aucune'}
								</p>
							</div>
							<div>
								<p class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
									Colonnes inconnues
								</p>
								<p class="mt-1 text-xs text-muted-foreground">
									{r.colonnes.inconnues.length > 0 ? r.colonnes.inconnues.join(', ') : 'Aucune'}
								</p>
							</div>
							<div>
								<p class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
									Colonnes absentes
								</p>
								<p class="mt-1 text-xs text-muted-foreground">
									{r.colonnes.manquantes.length > 0 ? r.colonnes.manquantes.join(', ') : 'Aucune'}
								</p>
							</div>
						</div>

						<!-- Erreurs -->
						{#if r.erreurs.length > 0}
							<div class="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
								<p class="flex items-center gap-1.5 text-xs font-semibold text-destructive">
									<XCircle class="size-3.5" /> Lignes rejetées ({r.erreurs.length})
								</p>
								<ul class="mt-2 max-h-56 space-y-1 overflow-y-auto text-xs">
									{#each r.erreurs as e, i (i)}
										<li class="text-muted-foreground">
											<span class="font-medium text-foreground">
												{e.feuille ? `${e.feuille} · ` : ''}Ligne {e.ligne}
											</span>
											{e.nom ? ` — ${e.nom}` : ''} : {e.messages.join(', ')}
										</li>
									{/each}
								</ul>
							</div>
						{/if}

						<!-- Avertissements -->
						{#if r.avertissements.length > 0}
							<details class="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
								<summary
									class="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-500"
								>
									<AlertTriangle class="size-3.5" /> Valeurs corrigées / par défaut ({r
										.avertissements.length} ligne{r.avertissements.length > 1 ? 's' : ''})
								</summary>
								<ul class="mt-2 max-h-64 space-y-1 overflow-y-auto text-xs">
									{#each r.avertissements as a, i (i)}
										<li class="text-muted-foreground">
											<span class="font-medium text-foreground">
												{a.feuille ? `${a.feuille} · ` : ''}Ligne {a.ligne}
											</span>
											{a.nom ? ` — ${a.nom}` : ''} : {a.messages.join(' ; ')}
										</li>
									{/each}
								</ul>
							</details>
						{/if}
					</div>
				</Card>
			{/if}

			<!-- Guide des colonnes -->
			<Card class="animate-slide-up stagger-2 mt-6 p-4 opacity-0 md:p-5">
				<div class="flex items-start gap-2">
					<Info class="mt-0.5 size-4 text-primary" />
					<div>
						<h2 class="text-sm font-semibold">Colonnes reconnues</h2>
						<p class="text-xs text-muted-foreground">
							Les en-têtes sont reconnus sans tenir compte des accents ni des majuscules. Un fichier
							exporté depuis l'application se réimporte tel quel. Seuls le nom et le prénom sont
							obligatoires.
						</p>
					</div>
				</div>
				<div class="mt-3 overflow-x-auto rounded-lg border border-border">
					<table class="w-full text-left text-xs">
						<thead class="bg-muted/50 text-muted-foreground">
							<tr>
								<th class="px-3 py-2 font-medium">Colonne</th>
								<th class="px-3 py-2 font-medium">Exemple</th>
								<th class="px-3 py-2 font-medium">Autres noms acceptés</th>
								<th class="px-3 py-2 font-medium">Si vide</th>
							</tr>
						</thead>
						<tbody>
							{#each data.colonnes as c (c.entete)}
								<tr class="border-t border-border">
									<td class="px-3 py-2 font-medium">
										{c.entete}
										{#if c.obligatoire}
											<span class="text-destructive">*</span>
										{/if}
									</td>
									<td class="px-3 py-2 text-muted-foreground">{c.exemple || '—'}</td>
									<td class="px-3 py-2 text-muted-foreground">{c.synonymes.join(', ')}</td>
									<td class="px-3 py-2 text-muted-foreground">
										{#if c.entete === 'IM'}
											attribué automatiquement
										{:else if c.entete === 'Date de naissance'}
											{data.defauts.dateNaissance}
										{:else if c.entete === 'Email'}
											{data.defauts.email}
										{:else if c.entete === 'Situation'}
											{data.defauts.situation}
										{:else if c.entete === 'Sexe'}
											{data.defauts.sexe}
										{:else if c.obligatoire}
											{data.defauts.domicile}
										{:else}
											vide
										{/if}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</Card>
		</div>
	</div>
</main>

<ImportLoader ouvert={chargement} nomFichier={fichier?.name ?? ''} />
