<script lang="ts">
	import Button from '$lib/components/ui/button/button.svelte';
	import Badge from '$lib/components/ui/badge/badge.svelte';
	import Card from '$lib/components/ui/card/card.svelte';
	import { goto } from '$app/navigation';
	import {
		ArrowLeft,
		Calculator,
		Percent,
		TrendingUp,
		BookOpen,
		GraduationCap,
		School,
		Clock,
		Bell,
		Users,
		ClipboardCheck,
		ChartBar
	} from '@lucide/svelte/icons';

	/** Soins de mise en forme des exemples : petit tableau clé → valeur. */
	type Demo = { label: string; value: string; accent?: 'emerald' | 'amber' | 'destructive' };
</script>

<svelte:head>
	<title>Aide — Formules de calcul</title>
</svelte:head>

<main class="flex min-h-0 flex-1 flex-col overflow-y-auto bg-background text-foreground">
	<div class="mx-auto w-full max-w-4xl space-y-6 p-4 md:p-6">
		<!-- En-tête -->
		<div class="flex items-center justify-between">
			<div class="flex items-center gap-3">
				<div class="flex size-10 items-center justify-center rounded-xl bg-primary/10">
					<Calculator class="size-5 text-primary" />
				</div>
				<div>
					<h1 class="text-xl font-bold tracking-tight">Aide : comment sont faits les calculs</h1>
					<p class="text-xs text-muted-foreground">
						Formules réellement utilisées par le logiciel, chacune illustrée par un exemple chiffré.
					</p>
				</div>
			</div>
			<Button variant="outline" class="gap-2" onclick={() => history.back()}>
				<ArrowLeft class="size-4" /> Retour
			</Button>
		</div>

		<!-- Sommaire -->
		<Card class="p-4">
			<p class="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
				Sommaire
			</p>
			<ol class="grid list-decimal gap-1 pl-5 text-sm md:grid-cols-2">
				<li>
					<a class="underline-offset-2 hover:underline" href="#moyenne-eleve">Moyennes d'un élève</a
					>
				</li>
				<li>
					<a class="underline-offset-2 hover:underline" href="# appreciation">Appréciations</a>
				</li>
				<li>
					<a class="underline-offset-2 hover:underline" href="#bulletin">Bulletin & délibération</a>
				</li>
				<li><a class="underline-offset-2 hover:underline" href="#classe">Moyennes de classe</a></li>
				<li>
					<a class="underline-offset-2 hover:underline" href="#tendance">Tendance d'un élève</a>
				</li>
				<li>
					<a class="underline-offset-2 hover:underline" href="#profs"
						>Évaluation des enseignants /10</a
					>
				</li>
				<li>
					<a class="underline-offset-2 hover:underline" href="#assiduite">Absences & convocation</a>
				</li>
				<li><a class="underline-offset-2 hover:underline" href="#heures">Heures manquées</a></li>
				<li><a class="underline-offset-2 hover:underline" href="#top3">Top 3 par classe</a></li>
				<li>
					<a class="underline-offset-2 hover:underline" href="#notes-eleves"
						>Notes d'examen comptées ?</a
					>
				</li>
			</ol>
		</Card>

		<!-- 1. Moyennes élève -->
		<Card class="space-y-4 p-5" id="moyenne-eleve">
			<h2 class="flex items-center gap-2 font-semibold">
				<GraduationCap class="size-4 text-blue-500" /> 1. Moyennes d'un élève
			</h2>

			<div class="space-y-3 text-sm">
				<p>
					<strong>Moyenne d'une matière</strong> : chaque note est multipliée par son coefficient (ou,
					s'il est absent, par le coefficient du cours). C'est une moyennes pondérées :
				</p>
				<p class="rounded-lg bg-muted/30 p-3 font-mono text-xs">
					moyenne = Σ (note × coef) / Σ coef
				</p>
				<p>
					Démo : en Mathématiques (coef cours 3), l'élève a eu <strong>12</strong> (coef 1) et
					<strong>16</strong> (coef 2) :
				</p>
				<p class="rounded-lg border border-blue-500/30 bg-blue-500/5 p-3 font-mono text-xs">
					(12×1 + 16×2) / (1+2) = (12 + 32) / 3 = 44/3 = <strong>14,67/20</strong>
				</p>
				<p>
					<strong>Moyenne générale</strong> : on reprend la moyenne de chaque matière (moyenne > 0 uniquement)
					et on la pondère par le coefficient du cours ; les matières sans note sont purement ignorées
					(elles ne pénalisent pas) :
				</p>
				<p class="rounded-lg bg-muted/30 p-3 font-mono text-xs">
					moy. générale = Σ (moy. matière × coef cours) / Σ coef cours
				</p>
				<p>
					Démo : Maths 14,67 (coef 3), Français 10 (coef 2), Histoire sans note : on ignore Histoire
					→
				</p>
				<p class="rounded-lg border border-blue-500/30 bg-blue-500/5 p-3 font-mono text-xs">
					(14,67×3 + 10×2) / (3+2) = (44 + 20) / 5 = <strong class="text-blue-600">12,8/20</strong>
				</p>
			</div>
		</Card>

		<!-- 2. Appréciations -->
		<Card class="space-y-4 p-5">
			<h2 class="flex items-center gap-2 font-semibold">
				<Percent class="size-4 text-emerald-500" /> 2. Mentions (barème malgache)
			</h2>
			<p class="text-sm">La mention est lue dans la moyenne générale avec le barème suivant :</p>
			<div class="overflow-hidden rounded-lg border border-sidebar-border">
				<table class="w-full text-sm">
					<thead class="bg-muted/40 text-left text-xs">
						<tr><th class="px-3 py-2">Moyenne</th><th class="px-3 py-2">Mention</th></tr>
					</thead>
					<tbody>
						{#each [{ m: '18 → 20', a: 'Excellent', c: 'text-emerald-600' }, { m: '16 → 17,99', a: 'Très-Bien', c: 'text-emerald-600' }, { m: '14 → 15,99', a: 'Bien', c: 'text-blue-600' }, { m: '12 → 13,99', a: 'Assez-Bien', c: 'text-blue-600' }, { m: '10 → 11,99', a: 'Passable', c: 'text-amber-600' }, { m: '6 → 9,99', a: 'Faible', c: 'text-amber-600' }, { m: '< 6', a: 'Blâme', c: 'text-red-600' }] as r (r.a)}
							<tr class="border-t border-sidebar-border">
								<td class="px-3 py-1.5 font-mono">{r.m}</td>
								<td class="px-3 py-1.5 font-medium {r.c}">{r.a}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<p class="text-sm">
				Démo : une moyenne générale de <strong>12,8</strong> ⇒ « Assez-Bien ». Décision : ≥ 10/20 ⇒
				<strong>ADMIS(E)</strong>, sinon <strong>AJOURNÉ(E)</strong>.
			</p>
		</Card>

		<!-- 3. Bulletin -->
		<Card class="space-y-4 p-5">
			<h2 class="flex items-center gap-2 font-semibold">
				<BookOpen class="size-4 text-violet-500" /> 3. Bulletin de notes
			</h2>
			<div class="space-y-3 text-sm">
				<p>
					Le bulletin accepte 1 ou plusieurs examens. Lorsque plusieurs examens sont choisis, la
					moyenne d'une matière est la <strong>moyenne des moyennes de chaque examen</strong> (un examen
					sans note est ignoré) :
				</p>
				<p class="rounded-lg bg-muted/30 p-3 font-mono text-xs">
					moy. matière (bulletin) = (moy. 1er examen + moy. 2e examen + …) / nb d'examens notés
				</p>
				<p>Démo : Maths = 14 au 1er trimestre et 16 au 2e ⇒ (14 + 16)/2 = <strong>15</strong>.</p>
				<p>
					La colonne <strong>NDef</strong> est la note définitive pesée, utile pour le total :
				</p>
				<p class="rounded-lg bg-muted/30 p-3 font-mono text-xs">NDef = moy. matière × coef</p>
				<p>Démo : Maths 15 × coef 3 = <strong class="text-violet-600">45</strong>.</p>
				<p>
					Le <strong>rang</strong> trie tous les élèves par moyenne générale décroissante ; les ex
					æquo partagent le même rang. La <strong>moyenne de la classe</strong> imprimée dans le bulletin
					est la moyenne des moyennes générales (élèves notés uniquement).
				</p>
			</div>
		</Card>

		<!-- 4. Classe -->
		<Card class="space-y-4 p-5">
			<h2 class="flex items-center gap-2 font-semibold">
				<School class="size-4 text-cyan-500" /> 4. Moyennes de classe (analyse)
			</h2>
			<div class="space-y-3 text-sm">
				<p>
					Moyenne d'une matière pour la classe = moyenne des moyennes des
					<strong>élèves qui ont une note</strong> dans le cours (les autres élèves n'affaiblissent pas
					la moyenne).
				</p>
				<p class="rounded-lg bg-muted/30 p-3 font-mono text-xs">
					moy. classe matière = Σ moy. des élèves notés / nb élèves notés
				</p>
				<p>Taux de réussite d'une classe :</p>
				<p class="rounded-lg bg-muted/30 p-3 font-mono text-xs">
					taux = (nb élèves avec moyenne générale ≥ 10) / nb d'élèves × 100
				</p>
				<p>
					Démo : 15 élèves, 9 avec ≥ 10 ⇒ 9/15 × 100 = <strong class="text-cyan-600">60 %</strong>.
				</p>
			</div>
		</Card>

		<!-- 5. Tendance -->
		<Card class="space-y-4 p-5">
			<h2 class="flex items-center gap-2 font-semibold">
				<TrendingUp class="size-4 text-orange-500" /> 5. Tendance d'un élève (fiche analyse)
			</h2>
			<div class="space-y-3 text-sm">
				<p>
					Le logiciel calcule une <strong>pente</strong> (régression linéaire) sur la suite des notes
					d'une matière, ordonnées par date. Elle se lit « points de note gagnés ou perdus par évaluation
					» :
				</p>
				<ul class="ml-5 list-disc space-y-1">
					<li>
						pente ≥ +0,5 → <Badge variant="outline" class="text-emerald-600">progression</Badge>
					</li>
					<li>pente ≤ −0,5 → <Badge variant="outline" class="text-red-600">régression</Badge></li>
					<li>entre les deux → <Badge variant="outline">stagnation</Badge></li>
				</ul>
				<p>
					Démo : notes 8, 10, 12, 14 ⇒ +2 points par évaluation ⇒ <strong class="text-orange-600"
						>progression nette</strong
					>. La fiche compare la pente de l'élève à celle de la classe pour la même matière : une
					baisse qui touche tout le monde est marquée « pédagogique » (problème commun), une baisse
					que les camarades n'ont pas est « individuelle ».
				</p>
			</div>
		</Card>

		<!-- 6. Profs -->
		<Card class="space-y-4 p-5">
			<h2 class="flex items-center gap-2 font-semibold">
				<ClipboardCheck class="size-4 text-purple-500" /> 6. Évaluation des enseignants /10
			</h2>
			<div class="space-y-3 text-sm">
				<p>
					Chaque enseignant reçoit une note de 0 à 10, recalculée à la demande et repartant de zéro
					chaque année scolaire. Deux composantes 50/50 :
				</p>
				<p class="rounded-lg bg-muted/30 p-3 font-mono text-xs">
					assiduité = 10 × (1 − heures manquées / heures prévues), plafonnée à 10<br />
					réussite = (moyenne des élèves / 20) × 10<br />
					note finale = moyenne des composantes disponibles
				</p>
				<p>Démo 1 (note complète) :</p>
				<p class="rounded-lg border border-purple-500/30 bg-purple-500/5 p-3 font-mono text-xs">
					Prévu 120 h, manqué 12 h ⇒ assiduité = 10 × (1 − 12/120) = <strong>9</strong><br />
					Élèves à 13,6/20 ⇒ réussite = 13,6/2 = <strong>6,8</strong><br />
					Note finale = (9 + 6,8)/2 = <strong class="text-purple-600">7,9/10</strong>
				</p>
				<p>
					Démo 2 (pas de notes, année neuve) : seules les heures comptent → note = assiduité seule.
				</p>
				<p class="text-xs text-muted-foreground">
					Repères d'affichage : vert ≥ 8 · orange ≥ 5 · rouge &lt; 5.
				</p>
			</div>
		</Card>

		<!-- 7. Assiduité -->
		<Card class="space-y-4 p-5">
			<h2 class="flex items-center gap-2 font-semibold">
				<Bell class="size-4 text-amber-500" /> 7. Absences, retards & convocation des parents
			</h2>
			<div class="space-y-3 text-sm">
				<p>
					À chaque pointage de cours, les absents et retardataires sont enregistrés. Une absence est <strong
						>justifiée</strong
					>
					uniquement si un rapport la couvre. L'alerte de convocation des parents se déclenche à
					chaque <strong>multiple du seuil</strong>
					(configurable, 3 par défaut) :
				</p>
				<p class="rounded-lg bg-muted/30 p-3 font-mono text-xs">
					alerte quand nb d'absences = 3, 6, 9, …
				</p>
				<p>Démo : un élève passe à 3 absences ⇒ notification « convocation des parents ».</p>
			</div>
		</Card>

		<!-- 8. Heures -->
		<Card class="space-y-4 p-5">
			<h2 class="flex items-center gap-2 font-semibold">
				<Clock class="size-4 text-red-500" /> 8. Heures manquées d'un cours
			</h2>
			<div class="space-y-3 text-sm">
				<p>
					Les heures prévues viennent de l'emploi du temps (durée de la séance). Les heures manquées
					d'un pointage :
				</p>
				<p class="rounded-lg bg-muted/30 p-3 font-mono text-xs">
					manquées = max(0, prévues − effectuées)
				</p>
				<p>
					Démo : séance de 2 h, pointée 1 h 30 ⇒ manquées = 2 − 1,5 = <strong class="text-red-600"
						>0,5 h</strong
					>. Un cours manqué (professeur absent) est compté 0 h effectuée et crée une absence
					d'enseignant.
				</p>
			</div>
		</Card>

		<!-- 9. Top 3 -->
		<Card class="space-y-4 p-5">
			<h2 class="flex items-center gap-2 font-semibold">
				<ChartBar class="size-4 text-teal-500" /> 9. « Top 3 de chaque classe » (analyse générale)
			</h2>
			<p class="text-sm">
				Les élèves sont classés <strong>classe par classe</strong> (jamais une 2nde contre un terminale)
				: les 3 premières moyennes générales de chaque classe s'affichent, la 1re portant une médaille.
			</p>
		</Card>

		<!-- 10. Notes comptées -->
		<Card class="space-y-4 p-5">
			<h2 class="flex items-center gap-2 font-semibold">
				<Users class="size-4 text-blue-500" /> 10. Quelles notes sont prises en compte ?
			</h2>
			<ul class="ml-5 list-disc space-y-2 text-sm">
				<li>
					Seules les notes rattachées à un <strong>examen</strong> (et un sous-examen pour le bulletin)
					comptent.
				</li>
				<li>
					Sur l'<strong>analyse</strong>, les moyennes se calculent sur les examens sélectionnés
					(sélecteur d'examens).
				</li>
				<li>
					Un <strong>coefficient de note</strong> vide retombe sur le coefficient du cours ; un
					<strong>cours</strong> avec « participants » se limite à ses participants.
				</li>
				<li>
					Tous les calculs annuels (évaluations, assiduité, moyennes d'analyse) sont scopés à
					l'année scolaire active : à la nouvelle année, tout repart de zéro.
				</li>
			</ul>
		</Card>

		<p class="pb-6 text-center text-xs text-muted-foreground">
			Besoin du détail technique ? La documentation développeur est disponible dans
			<code>docs/formules-calcul.md</code>.
		</p>
	</div>
</main>
