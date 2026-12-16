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
	import type { ResumeImportEnseignant } from '$lib/server/enseignantImport';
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
		UserCog,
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
		nomFichier: string;
		resume: ResumeImportEnseignant;
	} | null>(null);
	let fileInput = $state<HTMLInputElement | null>(null);
	let formElement = $state<HTMLFormElement | null>(null);

	const fichierTropGros = $derived(fichier ? fichier.size > 8 * 1024 * 1024 : false);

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
		const lignes: string[] = [['Type', 'Ligne', 'Nom', 'Message'].join(';')];
		for (const e of r.erreurs) {
			lignes.push(
				['Rejet', String(e.ligne), e.nom, e.messages.join(' ; ')].map(echapper).join(';')
			);
		}
		const blob = new Blob(['\uFEFF' + lignes.join('\r\n')], { type: 'text/csv;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		const lien = document.createElement('a');
		lien.href = url;
		lien.download = `rapport-import-enseignants-${resultat.nomFichier.replace(/\.[^.]+$/, '')}.csv`;
		lien.click();
		URL.revokeObjectURL(url);
	}
</script>

<div class="flex min-h-0 flex-1 flex-col bg-background text-foreground">
	<div class="flex-1 overflow-y-auto">
		<div class="mx-auto w-full max-w-4xl p-4 md:p-6">
			<PageHeader
				title="Importer des enseignants"
				description={data.annee ? `Année ${data.annee.nom} · Excel / CSV` : 'Excel / CSV'}
				icon={UserCog}
			>
				{#snippet children()}
					<Button
						variant="outline"
						size="sm"
						href="/enseignant"
						data-sveltekit-reload
						class="gap-1.5"
					>
						<ArrowLeft class="size-3.5" /> Retour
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
										nomFichier?: string;
										resume?: ResumeImportEnseignant;
									};
									if (d?.ok && d.resume) {
										resultat = {
											nomFichier: d.nomFichier || fichier?.name || '',
											resume: d.resume
										};
										if (d.resume.crees > 0) {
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
									{data.extensions.join(' · ')} · max 8 Mo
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
							<p class="-mt-2 text-xs text-destructive">Fichier trop lourd (max 8 Mo).</p>
						{/if}

						<p class="flex items-center gap-1.5 text-[11px] text-muted-foreground">
							<Info class="size-3.5 shrink-0 text-primary" />
							Obligatoires : nom, prénom, email
						</p>

						<div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
							<div class="grid gap-1">
								<span class="text-[11px] font-medium text-muted-foreground"
									>Doublons (même email)</span
								>
								<NativeSelect.Root id="doublons" name="doublons" class="w-full" value="ignorer">
									<NativeSelect.Option value="ignorer">Ignorer</NativeSelect.Option>
									<NativeSelect.Option value="mettre-a-jour">Mettre à jour</NativeSelect.Option>
								</NativeSelect.Root>
							</div>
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
							class="flex items-center justify-between gap-2 border-b border-border bg-emerald-500/5 px-4 py-3"
						>
							<div class="flex items-center gap-2">
								<CheckCircle2 class="size-4 text-emerald-600" />
								<h2 class="text-sm font-semibold">Import terminé</h2>
								<span class="truncate text-xs text-muted-foreground">
									· {resultat.nomFichier} · {r.dureeMs} ms
								</span>
							</div>
							<div class="flex gap-2">
								{#if r.erreurs.length > 0}
									<Button size="sm" variant="outline" class="gap-1.5" onclick={telechargerRapport}>
										<FileText class="size-3.5" /> Rapport
									</Button>
								{/if}
								{#if r.crees > 0}
									<Button
										size="sm"
										variant="outline"
										class="gap-1.5"
										onclick={() => goto('/enseignant')}
									>
										<UserCog class="size-3.5" /> Enseignants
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
									Créés
								</p>
								<p class="text-xl font-bold text-emerald-600">{r.crees}</p>
							</div>
							<div class="rounded-lg border border-sky-500/30 bg-sky-500/5 p-2.5">
								<p class="flex items-center gap-1 text-[11px] text-muted-foreground">
									<RefreshCw class="size-3 text-sky-600" />
									Mis à jour
								</p>
								<p class="text-xl font-bold text-sky-600">{r.misAJour}</p>
							</div>
							<div class="rounded-lg border border-border bg-muted/30 p-2.5">
								<p class="flex items-center gap-1 text-[11px] text-muted-foreground">
									<SkipForward class="size-3" /> Ignorés
								</p>
								<p class="text-xl font-bold">{r.total - r.crees - r.misAJour - r.rejetes}</p>
							</div>
							<div class="rounded-lg border border-destructive/30 bg-destructive/5 p-2.5">
								<p class="flex items-center gap-1 text-[11px] text-muted-foreground">
									<XCircle class="size-3 text-destructive" /> Rejetés
								</p>
								<p class="text-xl font-bold text-destructive">{r.rejetes}</p>
							</div>
						</div>

						<div class="space-y-3 border-t border-border p-3">
							{#if r.erreurs.length > 0}
								<div class="rounded-lg border border-destructive/30 bg-destructive/5 p-2.5">
									<p class="flex items-center gap-1.5 text-xs font-semibold text-destructive">
										<XCircle class="size-3.5" /> Rejets ({r.erreurs.length})
									</p>
									<ul class="mt-1.5 max-h-40 space-y-0.5 overflow-y-auto text-[11px]">
										{#each r.erreurs as e, i (i)}
											<li class="text-muted-foreground">
												<span class="font-medium text-foreground">L.{e.ligne}</span>
												{e.nom ? ` ${e.nom}` : ''} — {e.messages.join(', ')}
											</li>
										{/each}
									</ul>
								</div>
							{/if}
						</div>
					</Card>
				</PageSection>
			{/if}
		</div>
	</div>

	<ImportLoader ouvert={chargement} nomFichier={fichier?.name ?? ''} />
</div>
