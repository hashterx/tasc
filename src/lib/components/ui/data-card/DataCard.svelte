<script lang="ts">
	import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '$lib/components/ui/card';

	let { value, label, icon, color = 'blue', href, class: className = '', children }: { value: string | number; label: string; icon?: any; color?: 'blue' | 'emerald' | 'amber' | 'cyan' | 'violet' | 'purple' | 'red' | 'orange'; href?: string; class?: string; children?: any } = $props();

	const bgClasses = {
		blue: 'bg-blue-500/10',
		emerald: 'bg-emerald-500/10',
		amber: 'bg-amber-500/10',
		cyan: 'bg-cyan-500/10',
		violet: 'bg-violet-500/10',
		purple: 'bg-purple-500/10',
		red: 'bg-red-500/10',
		orange: 'bg-orange-500/10'
	};

	const textClasses = {
		blue: 'text-blue-500',
		emerald: 'text-emerald-500',
		amber: 'text-amber-500',
		cyan: 'text-cyan-500',
		violet: 'text-violet-500',
		purple: 'text-purple-500',
		red: 'text-red-500',
		orange: 'text-orange-500'
	};
</script>

{#if href}
	<a href={href} class={className}>
{:else}
	<article class={className}>
{/if}
		<Card class="p-5 hover:shadow-md transition-shadow border border-sidebar-border">
			<CardHeader class="flex flex-row items-center justify-between space-y-0 pb-2">
				<CardTitle class="text-sm font-medium text-muted-foreground">{label}</CardTitle>
				{#if icon}
					<div class="flex size-9 items-center justify-center rounded-lg {bgClasses[color]}>
						<svelte:component this={icon} class="size-5 {textClasses[color]}" />
					</div>
				{/if}
			</CardHeader>
			<CardContent>
				<div class="flex items-baseline gap-2">
					<span class="text-2xl font-bold">{value}</span>
				</div>
				{@render children?.()}
			</CardContent>
		</Card>
{#if href}
	</a>
{:else}
	</article>
{/if}
