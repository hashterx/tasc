<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Card } from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import * as NativeSelect from '$lib/components/ui/native-select/index.js';
	import type { PageProps } from './$types';
	import {
		ArrowLeftRight,
		Upload,
		Download,
		FileSpreadsheet,
		FileText,
		GraduationCap,
		School,
		Award,
		BookOpen,
		Library,
		NotebookPen,
		Clock,
		AlertTriangle,
		ClipboardCheck,
		UserCog,
		UserSquare2,
		Users,
		IdCard,
		Timer,
		UserMinus,
		CalendarDays,
		Building2,
		History,
		Search,
		X
	} from '@lucide/svelte/icons';
	import type { ExportId, GroupeExport } from '$lib/server/exportData';

	const { data }: PageProps = $props();

	let classeSelectionnee = $state('');
	let recherche = $state('');

	// Icône par type d'export (plus lisible qu'une liste uniforme).
	const icones: Partial<Record<ExportId, typeof FileSpreadsheet>> = {
		eleves: GraduationCap,
		classes: School,
		resultats: Award,
		notes: BookOpen,
		matieres: Library,
		cours: NotebookPen,
		absences: Clock,
		retards: Clock,
		incidents: AlertTriangle,
		rapports: FileText,
		presences: ClipboardCheck,
		enseignants: UserCog,
		surveillants: UserSquare2,
		personnels: Users,
		comptes: IdCard,
		pointages: Timer,
		absencesProf: UserMinus,
		edt: CalendarDays,
		salles: Building2,
		activites: History
	};

	const groupes = $derived.by(() => {
		const ordre: GroupeExport[] = [
			'Scolarité',
			'Vie scolaire',
			'Personnel & comptes',
			'Organisation',
			'Système'
		];
		const q = recherche.trim().toLowerCase();
		return ordre
			.map((nom) => ({
				nom,
				exports: data.exports.filter(
					(e) =>
						e.groupe === nom &&
						(!q || e.titre.toLowerCase().includes(q) || e.description.toLowerCase().includes(q))
				)
			}))
			.filter((g) => g.exports.length > 0);
	});

	const nomClasseSelectionnee = $derived(
		classeSelectionnee ? (data.classes.find((c) => c.id === classeSelectionnee)?.nom ?? null) : null
	);

	function lienExport(id: ExportId, format: 'xlsx' | 'csv', parClasse: boolean): string {
		const params = [`type=${id}`, `format=${format}`];
		if (parClasse && classeSelectionnee)
			params.push(`classe=${encodeURIComponent(classeSelectionnee)}`);
		return `/donnees/export?${params.join('&')}`;
	}

	const lienTout = $derived(
		`/donnees/export?type=tout&format=xlsx${classeSelectionnee ? `&classe=${encodeURIComponent(classeSelectionnee)}` : ''}`
	);
</script>

<main class="flex min-h-0 flex-1 flex-col bg-background text-foreground">
	<div class="flex-1 overflow-y-auto">
		<div class="mx-auto w-full max-w-6xl p-4 md:p-6">
			<!-- En-tête -->
			<div class="animate-slide-down flex flex-wrap items-center justify-between gap-3">
				<div class="flex items-center gap-3">
					<div class="flex size-10 items-center justify-center rounded-xl bg-primary/10">
						<ArrowLeftRight class="size-5 text-primary" />
					</div>
					<h1 class="text-xl font-bold tracking-tight">Import / Export</h1>
				</div>
				{#if data.annee}
					<Badge variant="outline" class="gap-1.5 text-xs">
						<CalendarDays class="size-3.5" />
						{data.annee.nom}
					</Badge>
				{/if}
			</div>

			{#if !data.annee}
				<Card class="mt-4 border-destructive/40 p-3">
					<p class="flex items-center gap-2 text-sm text-destructive">
						<AlertTriangle class="size-4" />
						Activez une année scolaire pour importer ou exporter.
					</p>
				</Card>
			{/if}

			<!-- Import -->
			<Card class="animate-slide-up stagger-1 mt-4 p-4 opacity-0">
				<div class="flex flex-wrap items-center justify-between gap-3">
					<div class="flex items-center gap-3">
						<div class="flex size-9 items-center justify-center rounded-lg bg-primary/10">
							<Upload class="size-4 text-primary" />
						</div>
						<div>
							<h2 class="text-sm font-semibold">Importer des élèves</h2>
							<p class="text-xs text-muted-foreground">Excel / CSV · toutes les feuilles lues</p>
						</div>
					</div>
					<div class="flex flex-wrap gap-2">
						<Button
							href="/eleves/modele?format=xlsx"
							variant="outline"
							size="sm"
							data-sveltekit-reload
							class="gap-1.5"
						>
							<Download class="size-3.5" /> Modèle .xlsx
						</Button>
						<Button
							href="/eleves/modele?format=csv"
							variant="outline"
							size="sm"
							data-sveltekit-reload
							class="gap-1.5"
						>
							<Download class="size-3.5" /> .csv
						</Button>
						<Button
							href="/eleves/importer"
							size="sm"
							class="gap-1.5 {data.annee ? '' : 'pointer-events-none opacity-50'}"
						>
							<Upload class="size-3.5" /> Importer
						</Button>
					</div>
				</div>
			</Card>

			<!-- Exports -->
			<div class="animate-slide-up stagger-2 mt-6 opacity-0">
				<div class="flex flex-wrap items-end justify-between gap-3">
					<div>
						<h2 class="text-base font-semibold">Exporter les données</h2>
						<p class="text-xs text-muted-foreground">
							{data.exports.length} exports · Excel ou CSV · la classe s'applique aux exports concernés
						</p>
					</div>
					<div class="flex flex-wrap items-end gap-2">
						<div class="grid gap-1">
							<label for="recherche-export" class="text-[11px] font-medium text-muted-foreground">
								Rechercher
							</label>
							<div class="relative">
								<Search
									class="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
								/>
								<input
									id="recherche-export"
									bind:value={recherche}
									placeholder="Export…"
									class="h-9 w-44 rounded-md border border-input bg-transparent pr-8 pl-8 text-sm shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
								/>
								{#if recherche}
									<button
										type="button"
										onclick={() => (recherche = '')}
										class="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
										aria-label="Effacer la recherche"
									>
										<X class="size-3.5" />
									</button>
								{/if}
							</div>
						</div>
						<div class="grid gap-1">
							<label for="classe-export" class="text-[11px] font-medium text-muted-foreground">
								Classe
							</label>
							<NativeSelect.Root id="classe-export" class="w-44" bind:value={classeSelectionnee}>
								<NativeSelect.Option value="">Toutes les classes</NativeSelect.Option>
								{#each data.classes as c (c.id)}
									<NativeSelect.Option value={c.id}>{c.nom}</NativeSelect.Option>
								{/each}
							</NativeSelect.Root>
						</div>
						<Button
							href={lienTout}
							size="sm"
							variant="outline"
							data-sveltekit-reload
							class="gap-1.5"
							title="Un classeur Excel avec une feuille par export"
						>
							<FileSpreadsheet class="size-3.5" /> Tout (Excel)
						</Button>
					</div>
				</div>

				{#if groupes.length === 0}
					<p class="mt-8 text-center text-sm text-muted-foreground">Aucun export trouvé.</p>
				{/if}

				<div class="mt-5 space-y-5">
					{#each groupes as groupe (groupe.nom)}
						<section>
							<h3
								class="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
							>
								{groupe.nom}
							</h3>
							<div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
								{#each groupe.exports as exp (exp.id)}
									{@const Icone = icones[exp.id] ?? FileSpreadsheet}
									<div
										class="flex flex-col rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/30 hover:bg-muted/20"
									>
										<div class="flex items-start gap-2.5">
											<div
												class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10"
											>
												<Icone class="size-4 text-primary" />
											</div>
											<div class="min-w-0">
												<p class="text-sm leading-tight font-medium">{exp.titre}</p>
												<p class="mt-0.5 text-[11px] text-muted-foreground">{exp.description}</p>
											</div>
										</div>
										<div class="mt-3 flex items-center gap-1.5 pt-1">
											<a
												href={lienExport(exp.id, 'xlsx', exp.parClasse)}
												data-sveltekit-reload
												class="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-1.5 text-[11px] font-medium text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:text-emerald-400"
												title={`Excel${exp.parClasse && nomClasseSelectionnee ? ` — ${nomClasseSelectionnee}` : ''}`}
											>
												<FileSpreadsheet class="size-3.5" /> Excel
											</a>
											<a
												href={lienExport(exp.id, 'csv', exp.parClasse)}
												data-sveltekit-reload
												class="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-border bg-background px-2 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
												title="CSV"
											>
												<FileText class="size-3.5" /> CSV
											</a>
										</div>
									</div>
								{/each}
							</div>
						</section>
					{/each}
				</div>
			</div>

			<p class="mt-6 pb-4 text-center text-[11px] text-muted-foreground">
				Formules de calcul :
				<a href="/aide" class="underline underline-offset-2 hover:text-foreground">Aide</a>
			</p>
		</div>
	</div>
</main>
