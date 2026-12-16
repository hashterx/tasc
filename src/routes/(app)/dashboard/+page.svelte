<script lang="ts">
	import { Card } from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import {
		Users,
		GraduationCap,
		School,
		AlertCircle,
		Bell,
		BookOpen,
		BarChart3,
		PieChart,
		TrendingUp,
		Clock,
		UserX,
		Activity,
		DoorOpen,
		IdCard,
		HelpCircle
	} from '@lucide/svelte/icons';
	import { goto } from '$app/navigation';
	import type { PageProps } from './$types';
	import { PageHeader } from '$lib/components/ui/page-header/PageHeader.svelte';
	import { PageSection } from '$lib/components/ui/page-section/PageSection.svelte';
	import { DataCard } from '$lib/components/ui/data-card/DataCard.svelte';
	import { EmptyState } from '$lib/components/ui/empty-state/EmptyState.svelte';

	const { data }: PageProps = $props();

	const stats = $derived(data.stats);
	const chartData = $derived(data.chartData);
	let startDate = $state(data.rangeStart);
	let endDate = $state(data.rangeEnd);

	function applyRange() {
		const params = new URLSearchParams({
			...(startDate ? { start: startDate } : {}),
			...(endDate ? { end: endDate } : {})
		});
		goto(`?${params.toString()}`, { invalidateAll: true, keepFocus: true, noScroll: true });
	}

	$effect(() => {
		startDate = data.rangeStart;
		endDate = data.rangeEnd;
	});

	const incidentsByType = $derived(chartData?.incidentsByType || []);
	const delaysByClass = $derived(chartData?.delaysByClass || []);
	const incidentsTrend = $derived(chartData?.incidentsTrend || []);
	const teacherAbsences = $derived(chartData?.teacherAbsences || 0);
	const classSizes = $derived(chartData?.classSizes || []);
	const additionalStats = $derived(data.additionalStats || {});
	const absenceJustification = $derived(chartData?.absenceJustification || []);
	const notesDistribution = $derived(chartData?.notesDistribution || []);
	const avgNotesByClass = $derived(chartData?.avgNotesByClass || []);
	const incidentsByClass = $derived(chartData?.incidentsByClass || []);
	const pointagesByOperateur = $derived(chartData?.pointagesByOperateur || []);
	const totalPointagesOperateur = $derived(data.totalPointagesOperateur || 0);
	const evolution = $derived(chartData?.evolution || []);

	const maxIncidentCount = $derived(Math.max(...incidentsByType.map((d) => d.count), 1));
	const maxClassSize = $derived(Math.max(...classSizes.map((d) => d.count), 1));
	const maxDelays = $derived(Math.max(...delaysByClass.map((d) => d.count), 1));
	const maxTrend = $derived(Math.max(...incidentsTrend.map((d) => d.count), 1));
	const maxNotesDist = $derived(Math.max(...notesDistribution.map((d) => d.count), 1));
	const maxIncByClass = $derived(Math.max(...incidentsByClass.map((d) => d.count), 1));
	const maxEvol = $derived(
		Math.max(
			...evolution.map((d) => Math.max(d.absences, d.retards, d.incidents)),
			1
		)
	);

	const classBarData = $derived(
		classSizes.map((item, i) => {
			const barHeight = Math.max((item.count / maxClassSize) * 115, 2);
			const gap = 460 / classSizes.length;
			const barW = Math.min(gap * 0.7, 60);
			const x = 40 + i * gap + (gap - barW) / 2;
			const y = 180 - barHeight;
			return { item, barHeight, x, y, barW, color: classColors[i] };
		})
	);

	const incidentBarData = $derived(
		incidentsByType.map((item, i) => {
			const barHeight = Math.max((item.count / maxIncidentCount) * 115, 2);
			const gap = 320 / incidentsByType.length;
			const barW = Math.min(gap * 0.7, 50);
			const x = 40 + i * gap + (gap - barW) / 2;
			const y = 180 - barHeight;
			return { item, barHeight, x, y, barW, color: incidentColors[i] };
		})
	);

	const delayBarData = $derived(
		delaysByClass.map((item, i) => {
			const barHeight = Math.max((item.count / maxDelays) * 115, 2);
			const gap = 320 / delaysByClass.length;
			const barW = Math.min(gap * 0.7, 50);
			const x = 40 + i * gap + (gap - barW) / 2;
			const y = 180 - barHeight;
			return { item, barHeight, x, y, barW, color: delayColors[i] };
		})
	);

	const maxOperateur = $derived(Math.max(...pointagesByOperateur.map((d) => d.count), 1));
	const operateurColors = ['#8b5cf6', '#a78bfa', '#c4b5fd', '#7c3aed', '#6d28d9'];
	const operateurBarData = $derived(
		pointagesByOperateur.map((item, i) => {
			const barHeight = Math.max((item.count / maxOperateur) * 115, 2);
			const gap = 460 / Math.max(pointagesByOperateur.length, 1);
			const barW = Math.min(gap * 0.7, 50);
			const x = 40 + i * gap + (gap - barW) / 2;
			const y = 180 - barHeight;
			return { item, barHeight, x, y, barW, color: operateurColors[i % operateurColors.length] };
		})
	);

	const trendPoints = $derived(
		incidentsTrend.map((d, i) => {
			const stepX = 360 / Math.max(incidentsTrend.length - 1, 1);
			const x = 30 + i * stepX;
			const y = 30 + 160 - (d.count / maxTrend) * 140;
			return { x, y, date: d.label, count: d.count, showLabel: d.showLabel };
		})
	);

	const trendPath = $derived(
		trendPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
	);

	const trendArea = $derived(
		`${trendPath} L ${trendPoints[trendPoints.length - 1]?.x ?? 0} ${190} L ${trendPoints[0]?.x ?? 0} ${190} Z`
	);
	const incidentColors = ['#10b981', '#ef4444', '#3b82f6', '#f59e0b'];
	const delayColors = ['#f59e0b', '#f97316', '#ef4444'];
	const classColors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

	const notesDistBarData = $derived(
		notesDistribution.map((item, i) => {
			const barHeight = Math.max((item.count / maxNotesDist) * 115, 2);
			const gap = 320 / notesDistribution.length;
			const barW = Math.min(gap * 0.4, 50);
			const x = 40 + i * gap + (gap - barW) / 2;
			const y = 180 - barHeight;
			return { item, barHeight, x, y, barW };
		})
	);

	const avgNotesBarData = $derived(
		avgNotesByClass.map((item, i) => {
			const barHeight = Math.max((item.avg / 20) * 115, 2);
			const gap = 460 / Math.max(avgNotesByClass.length, 1);
			const barW = Math.min(gap * 0.7, 50);
			const x = 40 + i * gap + (gap - barW) / 2;
			const y = 180 - barHeight;
			return { item, barHeight, x, y, barW, color: item.avg < 10 ? '#ef4444' : item.avg < 12 ? '#f59e0b' : '#10b981' };
		})
	);

	const incByClassBarData = $derived(
		incidentsByClass.map((item, i) => {
			const barHeight = Math.max((item.count / maxIncByClass) * 115, 2);
			const gap = 460 / Math.max(incidentsByClass.length, 1);
			const barW = Math.min(gap * 0.7, 50);
			const x = 40 + i * gap + (gap - barW) / 2;
			const y = 180 - barHeight;
			return { item, barHeight, x, y, barW, color: classColors[i % classColors.length] };
		})
	);

	function buildLine(series: 'absences' | 'retards' | 'incidents') {
		return evolution.map((d, i) => {
			const stepX = 360 / Math.max(evolution.length - 1, 1);
			const x = 30 + i * stepX;
			const y = 30 + 160 - (d[series] / maxEvol) * 140;
			return { x, y, date: d.label, count: d[series], showLabel: d.showLabel };
		});
	}

	const absLine = $derived(buildLine('absences'));
	const retLine = $derived(buildLine('retards'));
	const incLine = $derived(buildLine('incidents'));

	const absPath = $derived(absLine.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' '));
	const retPath = $derived(retLine.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' '));
	const incPath = $derived(incLine.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' '));
</script>

<div class="min-h-screen bg-background text-foreground">
	<PageHeader title="Tableau de bord" description="Vue d'ensemble de l'établissement" icon={School}>

	</PageHeader>

	<div class="p-4 md:p-6 space-y-6">
		<div class="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-sidebar-border bg-muted/30 p-4">
			<div>
				<p class="text-sm font-medium">Période d'analyse</p>
				<p class="text-xs text-muted-foreground">
					Données du {startDate} au {endDate}
				</p>
			</div>
			<div class="flex flex-wrap items-end gap-2">
				<label class="flex flex-col text-xs text-muted-foreground">
					Du
					<input
						type="date"
						bind:value={startDate}
						min={data.anneeStart}
						max={endDate || undefined}
						onchange={applyRange}
						class="mt-1 rounded-md border border-sidebar-border bg-background px-2 py-1 text-xs text-foreground"
					/>
				</label>
				<label class="flex flex-col text-xs text-muted-foreground">
					Au
					<input
						type="date"
						bind:value={endDate}
						min={startDate || undefined}
						max={data.todayISO}
						onchange={applyRange}
						class="mt-1 rounded-md border border-sidebar-border bg-background px-2 py-1 text-xs text-foreground"
					/>
				</label>
				<button
					type="button"
					onclick={() => {
						startDate = data.anneeStart;
						endDate = data.todayISO;
						applyRange();
					}}
					class="mt-1 rounded-md border border-sidebar-border bg-background px-3 py-1 text-xs text-foreground hover:bg-muted transition-colors"
				>
					Réinitialiser
				</button>
			</div>
		</div>

		<PageSection title="Indicateurs clés" padded>
			<div class="grid grid-cols-2 md:grid-cols-4 gap-4">
				<DataCard value={stats.eleves} label="Élèves" icon={Users} color="blue" />
				<DataCard value={stats.professeurs} label="Enseignants" icon={GraduationCap} color="emerald" />
				<DataCard value={stats.classes} label="Classes" icon={School} color="amber" />
				<DataCard value={stats.salles} label="Salles" icon={DoorOpen} color="cyan" />
				<DataCard value={stats.operateurs} label="Opérateurs" icon={IdCard} color="violet" href="/operateur" />
				<DataCard value={stats.incidents} label="Incidents" icon={Bell} color="purple" />
				<DataCard value={additionalStats.totalAbsences ?? 0} label="Absences (période)" icon={UserX} color="red" />
				<DataCard value={additionalStats.totalRetards ?? 0} label="Retards (période)" icon={Clock} color="amber" />
				<DataCard value={additionalStats.avgNotesGeneral ?? 0} label="Moyenne générale (/20)" icon={BookOpen} color="blue" />
				<DataCard value={additionalStats.unjustifiedAbsences ?? 0} label="Absences non justifiées" icon={AlertCircle} color="orange" />
			</div>
		</PageSection>

		<PageSection title="Élèves par classe" padded>
			{#if classSizes.length === 0}
				<EmptyState icon={GraduationCap} title="Aucune donnée" description="Aucune classe n'est configurée pour cette période." />
			{:else}
				<div class="h-[240px] w-full overflow-x-auto flex items-center justify-center">
					<svg viewBox="0 0 500 260" class="h-full max-h-[210px] min-w-[320px]">
						<text x="250" y="15" text-anchor="middle" class="fill-foreground text-sm font-semibold">
							Nombre d'élèves par classe
						</text>
						{#each classBarData as { item, barHeight, x, y, barW, color } (item.className)}
							<rect
								x={x}
								y={y}
								width={barW}
								height={barHeight}
								fill={color}
								rx="4"
								opacity="0.8"
								class="hover:opacity-100 transition-opacity"
							/>
							<text x={x + barW / 2} y={y - 8} text-anchor="middle" class="fill-foreground text-xs font-semibold">
								{item.count}
							</text>
							<text x={x + barW / 2} y="220" text-anchor="middle" class="fill-muted-foreground text-xs">
								{item.className}
							</text>
						{/each}
					</svg>
				</div>
			{/if}
		</PageSection>

		<div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
			<PageSection title="Incidents par type" padded>
				{#if incidentsByType.length === 0}
					<EmptyState icon={AlertCircle} title="Aucun incident" description="Aucun incident n'a été enregistré sur cette période." />
				{:else}
					<div class="h-[240px] w-full overflow-x-auto flex items-center justify-center">
						<svg viewBox="0 0 400 260" class="h-full max-h-[210px] min-w-[320px]">
							<text x="200" y="15" text-anchor="middle" class="fill-foreground text-sm font-semibold">
								Distribution des incidents
							</text>
							{#each incidentBarData as { item, barHeight, x, y, barW, color } (item.type)}
								<rect
									x={x}
									y={y}
									width={barW}
									height={barHeight}
									fill={color}
									rx="4"
									opacity="0.8"
									class="hover:opacity-100 transition-opacity"
								/>
								<text x={x + barW / 2} y={y - 8} text-anchor="middle" class="fill-foreground text-xs font-semibold">
									{item.count}
								</text>
								<text x={x + barW / 2} y="220" text-anchor="middle" class="fill-muted-foreground text-xs">
									{item.type}
								</text>
							{/each}
						</svg>
					</div>
				{/if}
			</PageSection>

			<PageSection title="Tendance des incidents" padded>
				{#if incidentsTrend.length === 0}
					<EmptyState icon={TrendingUp} title="Aucune donnée" description="Aucune donnée de tendance n'est disponible." />
				{:else}
					<div class="h-[240px] w-full overflow-x-auto flex items-center justify-center">
						<svg viewBox="0 0 400 260" class="h-full max-h-[210px] min-w-[320px]">
							<text x="200" y="15" text-anchor="middle" class="fill-foreground text-sm font-semibold">
								Évolution sur la période sélectionnée
							</text>
							<path d={trendArea} fill="rgb(59 130 246 / 0.1)" stroke="none" />
							<path d={trendPath} fill="none" stroke="rgb(59 130 246 / 0.8)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
							{#each trendPoints as p, i (i)}
								<circle cx={p.x} cy={p.y} r="4" fill="#3b82f6" stroke="white" stroke-width="2" />
								<text x={p.x} y={p.y - 8} text-anchor="middle" class="fill-foreground text-[10px] font-semibold">{p.count}</text>
								{#if p.showLabel}
									<text x={p.x} y="235" text-anchor="middle" class="fill-muted-foreground text-xs">
										{p.date}
									</text>
								{/if}
							{/each}
						</svg>
					</div>
				{/if}
			</PageSection>
		</div>

		<div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
			<PageSection title="Retards par classe" padded>
				{#if delaysByClass.length === 0}
					<EmptyState icon={Clock} title="Aucun retard enregistré" description="Aucun retard n'a été signalé sur cette période." />
				{:else}
					<div class="h-[240px] w-full overflow-x-auto flex items-center justify-center">
						<svg viewBox="0 0 400 260" class="h-full max-h-[210px] min-w-[320px]">
							<text x="200" y="15" text-anchor="middle" class="fill-foreground text-sm font-semibold">
								Nombre de retards
							</text>
							{#each delayBarData as { item, barHeight, x, y, barW, color } (item.className)}
								<rect
									x={x}
									y={y}
									width={barW}
									height={barHeight}
									fill={color}
									rx="4"
									opacity="0.8"
									class="hover:opacity-100 transition-opacity"
								/>
								<text x={x + barW / 2} y={y - 8} text-anchor="middle" class="fill-foreground text-xs font-semibold">
									{item.count}
								</text>
								<text x={x + barW / 2} y="220" text-anchor="middle" class="fill-muted-foreground text-xs">
									{item.className}
								</text>
							{/each}
						</svg>
					</div>
				{/if}
			</PageSection>

			<PageSection title="Absences (période)" padded>
				<div class="h-[240px] w-full flex items-center justify-center">
					<div class="text-center">
						<p class="text-5xl font-bold text-red-500">{teacherAbsences}</p>
						<p class="text-sm text-muted-foreground mt-2">
							{teacherAbsences === 1 ? 'absence enregistrée' : 'absences enregistrées'}
						</p>
						<div class="mt-4 flex items-center justify-center gap-2">
							<div class="h-2 w-2 rounded-full bg-red-500"></div>
							<span class="text-xs text-muted-foreground">du {data.rangeStart} au {data.rangeEnd}</span>
						</div>
					</div>
				</div>
			</PageSection>
		</div>

		<div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
			<PageSection title="Répartition des absences" padded>
				{#if absenceJustification.length === 0}
					<EmptyState icon={AlertCircle} title="Aucune donnée" description="Aucune absence n'est enregistrée." />
				{:else}
					{@const total = absenceJustification.reduce((sum, d) => sum + d.count, 0)}
					{@const radius = 70}
					{@const cx = 100}
					{@const cy = 100}
					{@const circumference = 2 * Math.PI * radius}
					<div class="flex flex-col items-center">
						<div class="h-[240px] w-full flex items-center justify-center">
							<svg viewBox="0 0 200 200" class="h-full max-h-[210px] min-w-[200px] max-w-[260px]">
								{#each absenceJustification as item, i (item.label)}
									{@const percent = total > 0 ? item.count / total : 0}
									{@const dashArray = `${percent * circumference} ${circumference}`}
									{@const dashOffset = -(absenceJustification.slice(0, i).reduce((sum, prev) => sum + (total > 0 ? prev.count / total : 0), 0)) * circumference}
									<circle
										cx={cx}
										cy={cy}
										r={radius}
										fill="transparent"
										stroke={item.color}
										stroke-width="35"
										stroke-dasharray={dashArray}
										stroke-dashoffset={dashOffset}
										class="hover:opacity-80 transition-opacity"
									/>
								{/each}
								<circle cx={cx} cy={cy} r={radius - 15} fill="var(--color-background)" />
								<text x={cx} y={cy - 2} text-anchor="middle" dominant-baseline="middle" class="fill-foreground text-lg font-bold">
									{total}
								</text>
								<text x={cx} y={cy + 16} text-anchor="middle" dominant-baseline="middle" class="fill-muted-foreground text-[10px]">
									total
								</text>
							</svg>
						</div>
						<div class="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
							{#each absenceJustification as item (item.label)}
								<div class="flex items-center gap-2">
									<span class="h-2.5 w-2.5 rounded-full" style="background-color: {item.color}"></span>
									<span class="text-xs text-muted-foreground">{item.label}</span>
									<span class="text-xs font-semibold text-foreground">{item.count}</span>
								</div>
							{/each}
						</div>
					</div>
				{/if}
			</PageSection>

			<PageSection title="Distribution des notes" padded>
				{#if notesDistribution.length === 0}
					<EmptyState icon={BookOpen} title="Aucune donnée" description="Aucune note n'est enregistrée." />
				{:else}
					<div class="h-[240px] w-full overflow-x-auto flex items-center justify-center">
						<svg viewBox="0 0 400 260" class="h-full max-h-[210px] min-w-[320px]">
							<text x="200" y="15" text-anchor="middle" class="fill-foreground text-sm font-semibold">
								Répartition sur 20
							</text>
							{#each notesDistBarData as { item, barHeight, x, y, barW } (item.range)}
								<rect x={x} y={y} width={barW} height={barHeight} fill="#3b82f6" rx="4" opacity="0.8" class="hover:opacity-100 transition-opacity" />
								<text x={x + barW / 2} y={y - 8} text-anchor="middle" class="fill-foreground text-xs font-semibold">{item.count}</text>
								<text x={x + barW / 2} y="220" text-anchor="middle" class="fill-muted-foreground text-xs">{item.range}</text>
							{/each}
						</svg>
					</div>
				{/if}
			</PageSection>

			<PageSection title="Notes moyennes par classe" padded>
				{#if avgNotesByClass.length === 0}
					<EmptyState icon={BookOpen} title="Aucune note" description="Aucune note n'est enregistrée par classe." />
				{:else}
					<div class="h-[240px] w-full overflow-x-auto flex items-center justify-center">
						<svg viewBox="0 0 500 260" class="h-full max-h-[210px] min-w-[320px]">
							<text x="250" y="15" text-anchor="middle" class="fill-foreground text-sm font-semibold">
								Moyenne (/20)
							</text>
							{#each avgNotesBarData as { item, barHeight, x, y, barW, color } (item.className)}
								<rect x={x} y={y} width={barW} height={barHeight} fill={color} rx="4" opacity="0.8" class="hover:opacity-100 transition-opacity" />
								<text x={x + barW / 2} y={y - 8} text-anchor="middle" class="fill-foreground text-xs font-semibold">{item.avg}</text>
								<text x={x + barW / 2} y="220" text-anchor="middle" class="fill-muted-foreground text-xs">{item.className}</text>
							{/each}
						</svg>
					</div>
				{/if}
			</PageSection>
		</div>

		<div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
			<PageSection title="Incidents par classe" padded>
				{#if incidentsByClass.length === 0}
					<EmptyState icon={AlertCircle} title="Aucun incident" description="Aucun incident n'est enregistré par classe." />
				{:else}
					<div class="h-[240px] w-full overflow-x-auto flex items-center justify-center">
						<svg viewBox="0 0 500 260" class="h-full max-h-[210px] min-w-[320px]">
							<text x="250" y="15" text-anchor="middle" class="fill-foreground text-sm font-semibold">
								Nombre d'incidents
							</text>
							{#each incByClassBarData as { item, barHeight, x, y, barW, color } (item.className)}
								<rect x={x} y={y} width={barW} height={barHeight} fill={color} rx="4" opacity="0.8" class="hover:opacity-100 transition-opacity" />
								<text x={x + barW / 2} y={y - 8} text-anchor="middle" class="fill-foreground text-xs font-semibold">{item.count}</text>
								<text x={x + barW / 2} y="220" text-anchor="middle" class="fill-muted-foreground text-xs">{item.className}</text>
							{/each}
						</svg>
					</div>
				{/if}
			</PageSection>

			<PageSection title="Évolution absences & retards" padded>
				{#if evolution.length === 0}
					<EmptyState icon={TrendingUp} title="Aucune donnée" description="Aucune donnée d'évolution n'est disponible." />
				{:else}
					<div class="h-[240px] w-full overflow-x-auto flex items-center justify-center">
						<svg viewBox="0 0 400 260" class="h-full max-h-[210px] min-w-[320px]">
							<text x="200" y="15" text-anchor="middle" class="fill-foreground text-sm font-semibold">
								Sur la période sélectionnée
							</text>
							<path d={incPath} fill="none" stroke="#3b82f6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.6" />
							<path d={absPath} fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
							<path d={retPath} fill="none" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
							{#each absLine as p, i (i)}
								<circle cx={p.x} cy={p.y} r="3" fill="#ef4444" stroke="white" stroke-width="1.5" />
								<text x={p.x} y={p.y - 8} text-anchor="middle" class="fill-red-500 text-[10px] font-semibold">{p.count}</text>
								{#if p.showLabel}
									<text x={p.x} y="235" text-anchor="middle" class="fill-muted-foreground text-xs">{p.date}</text>
								{/if}
							{/each}
							{#each retLine as p, i (i)}
								<circle cx={p.x} cy={p.y} r="3" fill="#f59e0b" stroke="white" stroke-width="1.5" />
								<text x={p.x} y={p.y - 8} text-anchor="middle" class="fill-amber-500 text-[10px] font-semibold">{p.count}</text>
							{/each}
							{#each incLine as p, i (i)}
								<circle cx={p.x} cy={p.y} r="3" fill="#3b82f6" stroke="white" stroke-width="1.5" opacity="0.6" />
								<text x={p.x} y={p.y - 8} text-anchor="middle" class="fill-blue-500 text-[10px] font-semibold opacity-0.6">{p.count}</text>
							{/each}
						</svg>
					</div>
					<div class="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
						<span class="flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-red-500"></span>Absences</span>
						<span class="flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-amber-500"></span>Retards</span>
						<span class="flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-blue-500"></span>Incidents</span>
					</div>
				{/if}
			</PageSection>
		</div>

		<div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
			<PageSection title="Pointages par opérateur" padded>
				{#if pointagesByOperateur.length === 0}
					<EmptyState icon={IdCard} title="Aucun pointage enregistré sur la période" description="Aucun pointage d'opérateur n'est disponible." />
				{:else}
					<div class="h-[240px] w-full overflow-x-auto flex items-center justify-center">
						<svg viewBox="0 0 500 260" class="h-full max-h-[210px] min-w-[320px]">
							<text x="250" y="15" text-anchor="middle" class="fill-foreground text-sm font-semibold">
								Nombre de pointages effectués
							</text>
							{#each operateurBarData as { item, barHeight, x, y, barW, color } (item.nom)}
								<rect
									x={x}
									y={y}
									width={barW}
									height={barHeight}
									fill={color}
									rx="4"
									opacity="0.8"
									class="hover:opacity-100 transition-opacity"
								/>
								<text x={x + barW / 2} y={y - 8} text-anchor="middle" class="fill-foreground text-xs font-semibold">
									{item.count}
								</text>
								<text x={x + barW / 2} y="220" text-anchor="middle" class="fill-muted-foreground text-xs">
									{item.nom}
								</text>
							{/each}
						</svg>
					</div>
				{/if}
			</PageSection>

			<PageSection title="Activité des opérateurs" padded>
				<div class="h-[240px] w-full flex items-center justify-center">
					<div class="text-center">
						<p class="text-5xl font-bold text-violet-500">{totalPointagesOperateur}</p>
						<p class="text-sm text-muted-foreground mt-2">
							{totalPointagesOperateur === 1 ? 'pointage effectué' : 'pointages effectués'}
						</p>
						<p class="text-xs text-muted-foreground mt-1">
							par {stats.operateurs} opérateur{stats.operateurs > 1 ? 's' : ''}
						</p>
						<div class="mt-4 flex items-center justify-center gap-2">
							<div class="h-2 w-2 rounded-full bg-violet-500"></div>
							<span class="text-xs text-muted-foreground">du {data.rangeStart} au {data.rangeEnd}</span>
						</div>
					</div>
				</div>
			</PageSection>
		</div>

		<div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
			<PageSection title="Incidents récents" padded>
				{#if stats.recentIncidents.length === 0}
					<EmptyState icon={Activity} title="Aucun incident récent" description="Aucun incident n'a été signalé récemment." />
				{:else}
					<div class="space-y-3 max-h-80 overflow-y-auto">
						{#each stats.recentIncidents as incident (incident.id)}
							<div class="flex items-start gap-3 p-3 rounded-lg border border-sidebar-border hover:bg-muted/50 transition-colors">
								<div class="size-8 rounded-full bg-muted/50 flex items-center justify-center">
									<Badge variant="outline" class="text-xs">
										{incident.type === 'note' ? 'N' : incident.type === 'erreur' ? 'E' : incident.type === 'info' ? 'I' : 'A'}
									</Badge>
								</div>
								<div class="flex-1 min-w-0">
									<p class="text-sm font-medium truncate">{incident.elevePrenom} {incident.eleveNom}</p>
									<p class="text-xs text-muted-foreground truncate">{incident.message}</p>
								</div>
							</div>
						{/each}
					</div>
				{/if}
			</PageSection>

			<PageSection title="Notifications" padded>
				{#if stats.recentNotifications.length === 0}
					<EmptyState icon={Bell} title="Aucune notification" description="Aucune notification récente." />
				{:else}
					<div class="space-y-3 max-h-80 overflow-y-auto">
						{#each stats.recentNotifications as notif (notif.id)}
							<div class="flex items-start gap-3 p-3 rounded-lg border border-sidebar-border hover:bg-muted/50 transition-colors">
								<div class="size-8 rounded-full bg-muted/50 flex items-center justify-center">
									<Bell class="size-4 text-muted-foreground" />
								</div>
								<div class="flex-1 min-w-0">
									<p class="text-sm font-medium">{notif.title}</p>
									<p class="text-xs text-muted-foreground">{notif.description}</p>
									<p class="text-xs text-muted-foreground mt-1">{notif.time}</p>
								</div>
							</div>
						{/each}
					</div>
				{/if}
			</PageSection>
		</div>
	</div>
</div>
