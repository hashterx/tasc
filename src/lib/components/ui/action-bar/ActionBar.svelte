<script lang="ts">
	import { Slot } from '$lib/components/ui/slot';
	import * as Separator from '$lib/components/ui/separator';

	let { class: className = '' }: { class?: string } = $props();
</script>

<div class={`flex flex-wrap items-center gap-2 ${className}`}>
	<Slot />
</div>
