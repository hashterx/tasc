<script lang="ts">
	let { children }: { children?: (props: Record<string, unknown>) => any } = $props();
</script>

{@render children?.({})}
