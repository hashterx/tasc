<script lang="ts" module>
	export {};
</script>

<script lang="ts">
	let { title, icon, class: className = '', padded = true, children }: { title?: string; icon?: any; class?: string; padded?: boolean; children?: any } = $props();
</script>

<section class={`space-y-6 ${padded ? 'p-4 md:p-6' : ''} ${className}`}>
	{#if title}
		<div class="flex items-center gap-2 mb-2">
			{#if icon}
				<svelte:component this={icon} class="size-4 text-primary" />
			{/if}
			<h2 class="font-semibold tracking-tight">{title}</h2>
		</div>
	{/if}
	{@render children?.()}
</section>
