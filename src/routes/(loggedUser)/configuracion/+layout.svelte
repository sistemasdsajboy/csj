<script lang="ts">
	import { page } from '$app/stores';
	import PageLayout from '$lib/components/custom/page-layout.svelte';
	import { cn } from '$lib/utils/shadcn';

	const { data, children } = $props();
	const { url } = $derived($page);

	const linkClass = (path: string) => cn('block rounded p-2 md:w-full md:rounded-none', { 'bg-sky-300': url.pathname.startsWith(path) });
</script>

<PageLayout username={data.user}>
	<div class="flex flex-col gap-4 md:flex-row">
		<!-- En celular el menú va arriba, en una fila que se acomoda; en pantallas grandes, a la izquierda. -->
		<nav class="flex shrink-0 flex-wrap gap-1 border-b border-slate-500 pb-2 md:block md:w-48 md:border-b-0 md:border-r md:pb-0">
			<a href="/configuracion/usuarios" class={linkClass('/configuracion/usuarios')}>Usuarios</a>
			<a href={`/configuracion/tipos-despacho`} class={linkClass(`/configuracion/tipos-despacho`)}> Tipos de despacho </a>
			<a href="/configuracion/despachos-duplicados" class={linkClass('/configuracion/despachos-duplicados')}> Juzgados duplicados </a>
			<a href="/configuracion/firmas" class={linkClass('/configuracion/firmas')}> Firmas </a>
		</nav>

		<div class="min-w-0 grow">
			{@render children()}
		</div>
	</div>
</PageLayout>
