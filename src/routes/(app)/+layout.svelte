<script lang="ts">
	import { page } from '$app/stores';
	import { browser } from '$app/environment';
	import { initRealtime } from '$lib/realtime';
	import Button from '$lib/components/ui/button/button.svelte';
	import * as Sidebar from '$lib/components/ui/sidebar';
	import Profil from '$lib/components/user/Profil.svelte';
	import LoadingBar from '$lib/components/ui/loading-bar/loading-bar.svelte';
	import PageLoader from '$lib/components/ui/page-loader/page-loader.svelte';
	import YearSwitcher from '$lib/components/YearSwitcher.svelte';
	import { loadingForm } from '$lib/actions/loadingForm';
	import { onMount } from 'svelte';
	import { captureGeo } from '$lib/geo';
	import {
		LayoutDashboard,
		UserSquare2,
		UserCog,
		IdCard,
		Users,
		GraduationCap,
		ClipboardList,
		AlertTriangle,
		Building2,
		UserRoundSearch,
		Settings,
		LogOut,
		FileText,
		BarChart3,
		HelpCircle,
		ArrowLeftRight
	} from '@lucide/svelte/icons';

	let { children, data } = $props();

	// Connexion temps réel : synchronise les données sur tous les
	// utilisateurs connectés (création / mise à jour / suppression).
	if (browser) {
		initRealtime();
	}

	// Capture la position géographique du navigateur pour l'associer à
	// l'historique d'activité (mesure de sécurité).
	onMount(() => {
		captureGeo();
	});

	const allPaths = [
		{
			path: '/dashboard',
			label: 'Tableau de bord',
			icon: LayoutDashboard,
			roles: ['ADMINISTRATEUR', 'ENSEIGNANT', 'SURVEILLANT', 'PERSONNEL']
		},
		{ path: '/surveillant', label: 'Surveillants', icon: UserSquare2, roles: ['ADMINISTRATEUR'] },
		{ path: '/enseignant', label: 'Enseignants', icon: UserCog, roles: ['ADMINISTRATEUR'] },
		{ path: '/operateur', label: 'Operateurs', icon: IdCard, roles: ['ADMINISTRATEUR'] },
		{ path: '/personne', label: 'Personnels', icon: Users, roles: ['ADMINISTRATEUR', 'OPERATEUR'] },
		{
			path: '/eleves',
			label: 'Élèves',
			icon: GraduationCap,
			roles: ['ADMINISTRATEUR', 'ENSEIGNANT', 'SURVEILLANT', 'PERSONNEL', 'OPERATEUR']
		},
		{
			path: '/donnees',
			label: 'Import / Export',
			icon: ArrowLeftRight,
			roles: ['ADMINISTRATEUR', 'ENSEIGNANT', 'SURVEILLANT', 'PERSONNEL', 'OPERATEUR']
		},
		{
			path: '/classe',
			label: 'Classes',
			icon: ClipboardList,
			roles: ['ADMINISTRATEUR', 'ENSEIGNANT', 'SURVEILLANT', 'PERSONNEL', 'OPERATEUR']
		},
		{
			path: '/incidents',
			label: 'Incidents',
			icon: AlertTriangle,
			roles: ['ADMINISTRATEUR', 'ENSEIGNANT', 'SURVEILLANT', 'PERSONNEL', 'OPERATEUR']
		},
		{
			path: '/rapport',
			label: 'Rapports',
			icon: FileText,
			roles: ['ADMINISTRATEUR', 'SURVEILLANT', 'ENSEIGNANT', 'OPERATEUR']
		},
		{
			path: '/analyse',
			label: 'Analyses',
			icon: BarChart3,
			roles: ['ADMINISTRATEUR', 'ENSEIGNAUT', 'SURVEILLANT', 'PERSONNEL', 'OPERATEUR']
		},
		{ path: '/parametre', label: 'Paramètres', icon: Settings, roles: ['ADMINISTRATEUR'] },
		{
			path: '/salle',
			label: 'Salles',
			icon: Building2,
			roles: ['ADMINISTRATEUR', 'ENSEIGNANT', 'SURVEILLANT', 'PERSONNEL']
		},
		{
			path: '/profil',
			label: 'Mon profil',
			icon: UserRoundSearch,
			roles: ['ADMINISTRATEUR', 'ENSEIGNANT', 'SURVEILLANT', 'PERSONNEL', 'OPERATEUR']
		}
	];

	import { hasAdminPower } from '$lib/permissions';

	const isAdmin = hasAdminPower(data.user);
	const userRole = data.user?.role;
	const path = allPaths.filter((p) => {
		if (p.roles.includes('ADMINISTRATEUR') && isAdmin) return true;
		return userRole ? p.roles.includes(userRole) : false;
	});

	const isActive = (linkPath: string) => $page.url.pathname.startsWith(linkPath);
</script>

<Sidebar.Provider>
	<LoadingBar />
	<PageLoader />
	<div class="app-shell flex h-screen w-full overflow-hidden">
		<Sidebar.Root collapsible="offcanvas">
			<Sidebar.Header class="p-5">
				<div class="flex items-center gap-2.5">
					<img
						src="/logos/logo-right.png"
						alt="Logo Tasc"
						class="size-9 rounded-lg object-contain"
					/>
					<div>
						<span class="text-lg font-bold tracking-tight">Tasc</span>
						<p class="text-xs text-sidebar-foreground/60">Gestion scolaire</p>
					</div>
				</div>
			</Sidebar.Header>
			<Sidebar.Content>
				<Sidebar.Group>
					<Sidebar.GroupLabel
						class="text-xs font-medium tracking-wider text-muted-foreground uppercase"
						>Navigation</Sidebar.GroupLabel
					>
					<Sidebar.Menu>
						{#each path as p (p.path)}
							<Sidebar.MenuItem>
								<Sidebar.MenuButton isActive={isActive(p.path)} class="gap-3">
									{#snippet child({ props })}
										<a href={p.path} {...props}>
											<span class="inline-flex items-center gap-3">
												<p.icon
													class="size-4 transition-all duration-200 {isActive(p.path)
														? 'text-primary'
														: ''}"
												/>
												<span
													class="transition-all duration-200 {isActive(p.path)
														? 'font-semibold text-primary'
														: ''}">{p.label}</span
												>
											</span>
										</a>
									{/snippet}
								</Sidebar.MenuButton>
							</Sidebar.MenuItem>
						{/each}
					</Sidebar.Menu>
				</Sidebar.Group>
			</Sidebar.Content>
			<Sidebar.Footer class="border-t border-sidebar-border p-4">
				<form method="POST" action="/signout?/logout" use:loadingForm>
					<Button
						type="submit"
						variant="outline"
						class="w-full gap-2 text-muted-foreground transition-colors hover:text-destructive"
					>
						<LogOut class="size-4" />
						Déconnexion
					</Button>
				</form>
			</Sidebar.Footer>
		</Sidebar.Root>

		<div class="app-main flex min-h-0 min-w-0 flex-1 flex-col bg-background text-foreground">
			<header
				class="relative z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-sidebar-border bg-card/80 px-4 text-sidebar-foreground backdrop-blur-sm print:hidden"
			>
				<div class="flex items-center gap-3">
					<Sidebar.Trigger />
					{#if data.annees?.length}
						<YearSwitcher annees={data.annees} activeId={data.anneeActiveId} />
					{/if}
				</div>
				<div class="flex items-center justify-center">
					<a
						href="/aide"
						class="mr-1 rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
						title="Aide — formules de calcul"
					>
						<HelpCircle class="size-5" />
					</a>
					<Profil
						imageUrl={data.user?.imageUrl}
						nom={data.user?.nom}
						prenom={data.user?.prenom}
						notifications={data.notifications ?? []}
					/>
				</div>
			</header>
			<div class="app-content flex flex-1 flex-col overflow-y-auto">
				{@render children()}
			</div>
		</div>
	</div>
</Sidebar.Provider>

<style>
	@media print {
		:global([data-slot='sidebar']),
		:global([data-slot='sidebar-container']) {
			display: none !important;
		}
		/* Libère les conteneurs de l'application pour l'impression :
		   sinon h-screen + overflow-hidden/auto découpent le contenu
		   (un seul écran visible) et font apparaître la scrollbar dans le PDF. */
		:global(.app-shell),
		:global(.app-main),
		:global(.app-content) {
			display: block !important;
			height: auto !important;
			min-height: 0 !important;
			max-height: none !important;
			overflow: visible !important;
			flex: none !important;
		}
		:global(body),
		:global(html) {
			height: auto !important;
			overflow: visible !important;
		}
	}
</style>
