<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Card } from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Label } from '$lib/components/ui/label';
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
		History
	} from '@lucide/svelte/icons';
	import type { ExportId, GroupeExport } from '$lib/server/exportData';

	const { data }: PageProps = $props();

	let classeSelectionnee = $state('');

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
		return ordre
			.map((nom) => ({
				nom,
				exports: data.exports.filter((e) => e.groupe === nom)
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
</script>

<main class="flex min-h-0 flex-1 flex-col bg-background text-foreground">
	<div class="flex-1 overflow-y-auto">
		<div class="mx-auto w-full max-w-5xl p-4 md:p-6">
			<!-- En-tête -->
			<div class="animate-slide-down flex flex-wrap items-center justify-between gap-3">
				<div class="flex items-center gap-3">
					<div class="flex size-10 items-center justify-center rounded-xl bg-primary/10">
						<ArrowLeftRight class="size-5 text-primary" />
					</div>
					<div>
						<h1 class="text-xl font-bold tracking-tight">Import / Export</h1>
						<p class="text-xs text-muted-foreground">
							Importer des élèves depuis Excel / CSV et exporter toutes les données du logiciel au
							format tableur.
						</p>
					</div>
				</div>
				{#if data.annee}
					<Badge variant="outline" class="gap-1.5 text-xs">
						<CalendarDays class="size-3.5" />
						Année active : {data.annee.nom}
					</Badge>
				{/if}
			</div>

			{#if !data.annee}
				<Card class="mt-6 border-destructive/40 p-4">
					<p class="flex items-center gap-2 text-sm text-destructive">
						<AlertTriangle class="size-4" />
						Aucune année scolaire n'est sélectionnée : activez-en une pour importer ou exporter des données.
					</p>
				</Card>
			{/if}

			<!-- Import -->
			<Card class="animate-slide-up stagger-1 mt-6 p-4 opacity-0 md:p-5">
				<div class="flex flex-wrap items-start justify-between gap-4">
					<div class="flex items-start gap-3">
						<div class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
							<Upload class="size-5 text-primary" />
						</div>
						<div>
							<h2 class="text-sm font-semibold">Importer des élèves</h2>
							<p class="mt-0.5 text-xs text-muted-foreground">
								Fichier Excel (.xlsx) ou CSV — toutes les feuilles sont lues. Les colonnes reconnues
								sont associées automatiquement, les valeurs vides reçoivent une valeur par défaut et
								les classes manquantes peuvent être créées. Un modèle est disponible pour partir
								d'une base propre.
							</p>
						</div>
					</div>
					<div class="flex flex-wrap gap-2">
						<Button
							href="/eleves/modele?format=xlsx"
							variant="outline"
							size="sm"
							data-sveltekit-reload
							class="gap-2"
						>
							<Download class="size-3.5" /> Modèle Excel
						</Button>
						<Button
							href="/eleves/modele?format=csv"
							variant="outline"
							size="sm"
							data-sveltekit-reload
							class="gap-2"
						>
							<Download class="size-3.5" /> Modèle CSV
						</Button>
						<Button
							href="/eleves/importer"
							size="sm"
							class="gap-2 {data.annee ? '' : 'pointer-events-none opacity-50'}"
						>
							<Upload class="size-3.5" /> Importer
						</Button>
					</div>
				</div>
			</Card>

			<!-- Exports -->
			<div class="animate-slide-up stagger-2 mt-8 opacity-0">
				<div class="flex flex-wrap items-end justify-between gap-4">
					<div>
						<h2 class="text-base font-semibold">Exporter les données</h2>
						<p class="text-xs text-muted-foreground">
							Chaque export est téléchargé au format Excel (.xlsx) ou CSV (.csv). Le filtre de
							classe s'applique aux exports marqués « par classe ».
						</p>
					</div>
					<div class="grid min-w-[220px] gap-1.5">
						<Label for="classe-export" class="text-xs font-medium text-muted-foreground">
							Classe (exports par classe)
						</Label>
						<NativeSelect.Root id="classe-export" class="w-full" bind:value={classeSelectionnee}>
							<NativeSelect.Option value="">Toutes les classes</NativeSelect.Option>
							{#each data.classes as c (c.id)}
								<NativeSelect.Option value={c.id}>{c.nom}</NativeSelect.Option>
							{/each}
						</NativeSelect.Root>
					</div>
				</div>

				<div class="mt-5 space-y-6">
					{#each groupes as groupe (groupe.nom)}
						<section>
							<div class="mb-2 flex items-center gap-2">
								<h3 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
									{groupe.nom}
								</h3>
								<span class="text-[11px] text-muted-foreground/70">
									· {groupe.exports.length} export{groupe.exports.length > 1 ? 's' : ''}
								</span>
							</div>
							<div class="overflow-hidden rounded-xl border border-border bg-card">
								{#each groupe.exports as exp, i (exp.id)}
									{@const Icone = icones[exp.id] ?? FileSpreadsheet}
									<div
										class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/30 {i >
										0
											? 'border-t border-border'
											: ''}"
									>
										<div class="flex min-w-0 items-start gap-3">
											<div
												class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10"
											>
												<Icone class="size-4 text-primary" />
											</div>
											<div class="min-w-0">
												<div class="flex flex-wrap items-center gap-2">
													<p class="text-sm font-medium">{exp.titre}</p>
													{#if exp.parClasse && nomClasseSelectionnee}
														<Badge variant="secondary" class="text-[10px]">
															{nomClasseSelectionnee}
														</Badge>
													{/if}
												</div>
												<p class="text-xs text-muted-foreground">{exp.description}</p>
											</div>
										</div>
										<div class="flex shrink-0 items-center gap-2">
											<a
												href={lienExport(exp.id, 'xlsx', exp.parClasse)}
												data-sveltekit-reload
												class="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:text-emerald-400"
												title={`Télécharger en Excel${exp.parClasse && nomClasseSelectionnee ? ` — ${nomClasseSelectionnee}` : ''}`}
											>
												<FileSpreadsheet class="size-3.5" /> Excel
											</a>
											<a
												href={lienExport(exp.id, 'csv', exp.parClasse)}
												data-sveltekit-reload
												class="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
												title="Télécharger en CSV"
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

			<p class="mt-8 pb-6 text-center text-xs text-muted-foreground">
				Besoin des formules de calcul ? Consultez la page
				<a href="/aide" class="underline underline-offset-2 hover:text-foreground">Aide</a>.
			</p>
		</div>
	</div>
</main>
