<script lang="ts" module>
	export {};
</script>

<script lang="ts">
	import * as Separator from '$lib/components/ui/separator';

	let { title, description, icon, children }: { title: string; description?: string; icon?: any; children?: any } = $props();
</script>

<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-sidebar-border bg-background p-4 md:p-6">
	<div class="flex items-center gap-3">
		{#if icon}
			<div class="flex size-10 items-center justify-center rounded-xl bg-primary/10">
				<svelte:component this={icon} class="size-5 text-primary" />
			</div>
		{/if}
		<div>
			<h1 class="text-xl font-bold tracking-tight">{title}</h1>
			{#if description}
				<p class="text-xs text-muted-foreground">{description}</p>
			{/if}
		</div>
	</div>
	<Separator.Root class="hidden sm:block h-px w-full border-sidebar-border" />
	<div class="flex items-center gap-2">
		{@render children?.()}
	</div>
</div>
