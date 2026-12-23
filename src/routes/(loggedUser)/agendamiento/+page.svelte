<script lang="ts">
	import PageLayout from '$lib/components/custom/page-layout.svelte';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { cn } from '$lib/utils/shadcn';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();

	const estados: Record<string, string> = { revision: 'En revisión', aprobada: 'Aprobada' };
</script>

{#snippet header()}
	<h1 class="grow text-lg font-bold uppercase">Agendamiento</h1>
{/snippet}

<PageLayout {header} username={data.user}>
	<div class="w-full max-w-5xl space-y-6 text-base">
		<div class="space-y-2">
			<h2 class="text-2xl font-bold text-slate-800 dark:text-slate-100">Agenda de la sesión de Sala del despacho 1</h2>
			<p class="text-slate-600 dark:text-slate-300">
				Salen las calificaciones en revisión o aprobadas que tienen esa fecha en el campo "Fecha de la sala" de la calificación integral. El
				Word tiene el mismo formato de la agenda que se hacía con la combinación de correspondencia.
			</p>
		</div>

		{#if data.fechas.length}
			<div class="space-y-2">
				<div class="font-medium">Fecha de la sesión</div>
				<div class="flex flex-wrap gap-2">
					{#each data.fechas as f}
						<a
							href="?fecha={f.clave}"
							class={cn(
								'rounded-md border px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800',
								f.clave === data.fecha &&
									'border-slate-800 bg-slate-800 text-white hover:bg-slate-700 dark:border-slate-200 dark:bg-slate-200 dark:text-slate-900'
							)}
							aria-current={f.clave === data.fecha ? 'page' : undefined}
						>
							{f.texto} ({f.cantidad})
						</a>
					{/each}
				</div>
			</div>

			<div class="flex flex-wrap items-center justify-between gap-3">
				<h3 class="text-xl font-semibold">
					Sesión del {data.fechaTexto}: {data.filas.length}
					{data.filas.length === 1 ? 'calificación' : 'calificaciones'}
				</h3>
				<Button href="/agendamiento/agenda?fecha={data.fecha}" data-sveltekit-reload class="h-11 text-base">Descargar agenda (Word)</Button>
			</div>

			<ol class="space-y-4">
				{#each data.filas as f, n}
					<li class="space-y-2 rounded-md border p-4">
						<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
							<span class="font-semibold">{n + 1}. {f.nombre}</span>
							<Badge variant="secondary">{estados[f.estado] ?? f.estado}</Badge>
							<a href="/calificacion/{f.id}/integral" class="text-sky-800 underline dark:text-sky-300">Abrir calificación integral</a>
						</div>
						<div class="text-slate-700 dark:text-slate-300">{f.cargo}, período comprendido {f.periodo}</div>
						{#each f.avisos as aviso}
							<div class="text-amber-700 dark:text-amber-300">{aviso}</div>
						{/each}
						<details>
							<summary class="cursor-pointer text-sm text-slate-600 dark:text-slate-400">Ver el texto de la agenda</summary>
							<div class="mt-2 grid gap-3 text-sm md:grid-cols-2">
								<p class="text-justify">{f.izquierda}</p>
								<p class="text-justify">{f.derecha}</p>
							</div>
						</details>
					</li>
				{/each}
			</ol>
		{:else}
			<p class="text-slate-600 dark:text-slate-300">
				Todavía no hay calificaciones con fecha de la sala. La fecha se digita en la calificación integral de cada funcionario.
			</p>
		{/if}

		{#if data.sinFecha.length}
			<details class="rounded-md border p-4">
				<summary class="cursor-pointer text-lg font-semibold">
					Periodo {data.periodoSinFecha} en revisión sin fecha de la sala ({data.sinFecha.length})
				</summary>
				<p class="mt-2 text-slate-600 dark:text-slate-300">
					No salen en ninguna agenda hasta que se digite la fecha de la sala en su calificación integral.
				</p>
				<ul class="mt-2 space-y-1">
					{#each data.sinFecha as c}
						<li><a href="/calificacion/{c.id}/integral" class="text-sky-800 underline dark:text-sky-300">{c.nombre}</a></li>
					{/each}
				</ul>
			</details>
		{/if}
	</div>
</PageLayout>
