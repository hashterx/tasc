<script lang="ts" module>
	export {};
</script>

<script lang="ts">
	import { Button } from '$lib/components/ui/button';

	let { icon, title, description, actionLabel, actionHref, onclick }: { icon?: any; title: string; description?: string; actionLabel?: string; actionHref?: string; onclick?: () => void } = $props();
</script>

<div class="flex flex-col items-center justify-center py-16 text-muted-foreground">
	{#if icon}
		<svelte:component this={icon} class="size-12 text-muted-foreground/30 mb-4" />
	{/if}
	<h3 class="text-sm font-medium">{title}</h3>
	{#if description}
		<p class="mt-1 text-xs">{description}</p>
	{/if}
	{#if actionLabel}
		<div class="mt-4">
			{#if actionHref}
				<a href={actionHref} class="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-muted hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50">
					{actionLabel}
				</a>
			{:else if onclick}
				<Button variant="outline" onclick={onclick}>{actionLabel}</Button>
			{/if}
		</div>
	{/if}
</div>
