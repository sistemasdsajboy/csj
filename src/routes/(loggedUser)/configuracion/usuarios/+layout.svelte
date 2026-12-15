<script>
	import { cn } from '$lib/utils/shadcn';

	const { children, data } = $props();
</script>

<div class="flex flex-col gap-4 md:flex-row">
	<div
		class="flex max-h-48 shrink-0 flex-wrap gap-1 overflow-y-auto border-b border-slate-500 pb-2 md:block md:max-h-none md:w-48 md:border-b-0 md:border-r md:pb-0"
	>
		{#each data.users as user}
			<a
				href={`/configuracion/usuarios/${user.id}`}
				class={cn('block rounded p-2 md:w-full md:rounded-none', { 'bg-sky-300': user.isSelected })}
			>
				{user.username}
			</a>
		{/each}
	</div>

	<div class="min-w-0 grow">
		{@render children()}
	</div>
</div>
