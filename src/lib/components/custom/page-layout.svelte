<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { base } from '$app/paths';
	import { page } from '$app/state';
	import { Button } from '$lib/components/ui/button';
	import { cn } from '$lib/utils/shadcn';
	import ArrowLeft from 'lucide-svelte/icons/arrow-left';
	import type { Snippet } from 'svelte';

	let previousPage = $state<string>(base);
	afterNavigate(({ from }) => {
		previousPage = from?.url.pathname || previousPage;
	});

	type PageLayoutProps = {
		children: Snippet;
		header?: Snippet;
		sidebar?: Snippet;
		username: string;
		backHref?: string;
	};
	const { header, sidebar, children, username, backHref }: PageLayoutProps = $props();
	const { url } = page;
</script>

{#snippet userInfo()}
	<div class="flex gap-2">
		<span class="break-all">{username}</span>
		<a href="/logout" class="text-sky-800 underline">Salir</a>
	</div>
{/snippet}

<div
	class="container flex flex-col items-start justify-between space-y-2 border border-b-slate-300 py-4 sm:flex-row sm:items-center sm:space-y-0 md:h-16 print:hidden"
>
	<div class="flex min-w-0 grow items-center gap-2 text-lg font-bold uppercase">
		{#if url.pathname !== '/' && username}
			<Button variant="link" href={backHref || previousPage} class="shrink-0 px-2 sm:px-4" aria-label="Volver">
				<ArrowLeft class="h-6 w-6" />
			</Button>
		{/if}
		{#if header}
			{@render header()}
		{/if}
	</div>

	{#if username}
		<div class="flex grow flex-wrap gap-x-3 gap-y-1 sm:justify-end">
			<a href="/calificaciones" class={cn({ 'text-sky-800 underline': !url.pathname.startsWith('/calificaciones') })}> Calificaciones </a>
			<a href="/agendamiento" class={cn({ 'text-sky-800 underline': !url.pathname.startsWith('/agendamiento') })}> Agendamiento </a>
			<a href="/control-calidad" class={cn({ 'text-sky-800 underline': !url.pathname.startsWith('/control-calidad') })}>
				Control de calidad
			</a>
			<a
				href="/turnos"
				class={cn({ 'text-sky-800 underline': !url.pathname.startsWith('/turnos') })}
				target="_blank"
				rel="noreferrer noopener"
			>
				Turnos
			</a>
			<a href="/configuracion" class={cn({ 'text-sky-800 underline': !url.pathname.startsWith('/configuracion') })}> Configuración </a>
			{@render userInfo()}
		</div>
	{/if}
</div>

<div class="container h-full py-6">
	<div class="grid h-full items-stretch gap-6 md:grid-cols-[1fr_320px]">
		{#if sidebar}
			<!-- En celular va arriba del contenido: antes se ocultaba y no había cómo filtrar ni cargar. -->
			<div class="flex min-w-0 flex-col space-y-4 md:order-2">
				{@render sidebar()}
			</div>
		{/if}

		<div class={cn('min-w-0 md:order-1', { 'md:col-span-2': !sidebar })}>
			{@render children()}
		</div>
	</div>
</div>
