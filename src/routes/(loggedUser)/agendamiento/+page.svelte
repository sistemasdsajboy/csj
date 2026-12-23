<script lang="ts">
	import { enhance } from '$app/forms';
	import PageLayout from '$lib/components/custom/page-layout.svelte';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { cifraAMano } from '$lib/core/calificaciones/integral/redaccion';
	import { cn } from '$lib/utils/shadcn';
	import type { ActionData, PageData } from './$types';

	const { data, form }: { data: PageData; form: ActionData } = $props();

	const estados: Record<string, string> = { revision: 'En revisión', aprobada: 'Aprobada' };

	// Control de calidad: lo que da el control del sistema y cuáles se van a llenar (de entrada, las que no tienen calidad).
	// Solo la revisión de la sesión que se está viendo (si se cambia de fecha, se vuelve a revisar).
	const calidad = $derived(form && 'calidad' in form && form.calidad?.fecha === data.fecha ? form.calidad : null);
	let marcadas = $state<Record<string, boolean>>({});
	$effect(() => {
		marcadas = Object.fromEntries((calidad?.filas ?? []).map((f) => [f.id, f.situacion === 'nuevo']));
	});
	const conDatos = $derived(calidad?.filas.filter((f) => f.situacion !== 'sinDatos') ?? []);
	const sinDatos = $derived(calidad?.filas.filter((f) => f.situacion === 'sinDatos') ?? []);
	const seleccion = $derived(
		JSON.stringify(
			conDatos
				.filter((f) => marcadas[f.id])
				.map((f) => ({
					id: f.id,
					juzgados: f.juzgados.map((j) => ({ despachoId: j.despachoId, formularios: j.formularios, suma: j.suma })),
				}))
		)
	);
	const cuantas = $derived(conDatos.filter((f) => marcadas[f.id]).length);
	const promedio = (v: { formularios: number; suma: number }) => cifraAMano(v.suma / v.formularios);
	const situaciones = {
		nuevo: 'Sin calidad digitada',
		igual: 'Ya tiene estos datos',
		distinto: 'Ya tiene otros datos',
		sinDatos: '',
	} as const;
	let enviando = $state(false);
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
				Word tiene el mismo formato de la agenda que se hacía con la combinación de correspondencia. El cuadro de datos (Excel) trae, por
				funcionario y juzgado, los formularios y el puntaje de calidad, el puntaje de organización del trabajo y el texto de la agenda, con
				lo que esté guardado en cada calificación integral.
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
				<div class="flex flex-wrap gap-2">
					<Button href="/agendamiento/agenda?fecha={data.fecha}" data-sveltekit-reload class="h-11 text-base"
						>Descargar agenda (Word)</Button
					>
					<Button href="/agendamiento/cuadro?fecha={data.fecha}" data-sveltekit-reload variant="outline" class="h-11 text-base">
						Descargar cuadro de datos (Excel)
					</Button>
				</div>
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

		{#if data.fecha}
			<section class="space-y-4 border-t pt-6">
				<div class="space-y-2">
					<h2 class="text-2xl font-bold text-slate-800 dark:text-slate-100">Factor calidad de la sesión del {data.fechaTexto}</h2>
					<p class="text-slate-600 dark:text-slate-300">
						Sale del control de calidad que se lleva en la pestaña <a href="/control-calidad" class="text-sky-800 underline dark:text-sky-300"
							>Control de calidad</a
						>, del año de cada calificación. Se llenan solo las calificaciones de esta sesión, las mismas de la agenda de arriba. Para cada
						una se cuentan las providencias con puntaje que no están pendientes (las pendientes sí cuentan si su oficio ya dice OK) y se suman
						sus puntajes. Primero se muestra lo que se llenaría; nada se guarda hasta que oprima "Llenar".
					</p>
				</div>

				<form
					method="POST"
					action="?/revisarCalidad"
					class="flex flex-wrap items-center gap-3"
					use:enhance={() => {
						enviando = true;
						return async ({ update }) => {
							await update();
							enviando = false;
						};
					}}
				>
					<input type="hidden" name="fecha" value={data.fecha} />
					<Button type="submit" class="h-11 text-base" disabled={enviando}
						>{enviando ? 'Revisando...' : 'Revisar el factor calidad de la sesión'}</Button
					>
				</form>

				{#if form && 'errorCalidad' in form && form.errorCalidad}
					<p class="font-medium text-red-700 dark:text-red-300" role="alert">{form.errorCalidad}</p>
				{/if}
				{#if form && 'llenadas' in form}
					<p class="font-medium text-green-800 dark:text-green-300" role="status">
						Se llenó el factor calidad de {form.llenadas}
						{form.llenadas === 1 ? 'calificación' : 'calificaciones'}.
						{#if form.omitidas?.length}
							No se llenaron (ya no están en revisión o aprobadas, o cambiaron sus juzgados): {(form.omitidas ?? []).join(', ')}.
						{/if}
					</p>
				{/if}

				{#if calidad}
					<div class="space-y-1 text-slate-700 dark:text-slate-300">
						<p>
							<strong>Importante:</strong> si tiene abierta la calificación integral de alguna de estas personas, recárguela después de llenar,
							para no guardar encima los datos anteriores.
						</p>
					</div>

					{#if conDatos.length}
						<form
							method="POST"
							action="?/llenarCalidad"
							class="space-y-3"
							use:enhance={() => {
								enviando = true;
								return async ({ update }) => {
									await update();
									enviando = false;
								};
							}}
						>
							<input type="hidden" name="seleccion" value={seleccion} />
							<ul class="space-y-3">
								{#each conDatos as f (f.id)}
									<li class="space-y-2 rounded-md border p-4">
										<label class="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1">
											<input type="checkbox" class="size-5" bind:checked={marcadas[f.id]} disabled={f.situacion === 'igual'} />
											<span class="font-semibold">{f.nombre}</span>
											<Badge variant="secondary">{estados[f.estado] ?? f.estado}</Badge>
											<span class="text-slate-600 dark:text-slate-400">{situaciones[f.situacion]}</span>
											{#if f.fechaSala}<span class="text-slate-600 dark:text-slate-400">Sala del {f.fechaSala}</span>{/if}
										</label>
										{#if f.comoAparece}
											<div class="text-amber-700 dark:text-amber-300">
												En el control de calidad aparece como {f.comoAparece}. Verifique que sea la misma persona.
											</div>
										{/if}
										{#each f.juzgados as j}
											<div class="text-slate-800 dark:text-slate-200">
												<strong>{j.nombre}:</strong>
												{j.formularios}
												{j.formularios === 1 ? 'formulario' : 'formularios'}, suma {cifraAMano(j.suma)}, puntaje {promedio(j)}.
												{#if j.actual && (j.actual.formularios !== j.formularios || j.actual.suma !== j.suma)}
													<span class="text-amber-700 dark:text-amber-300">
														Hoy tiene {j.actual.formularios} formularios, suma {cifraAMano(j.actual.suma)}, puntaje {promedio(j.actual)}.
													</span>
												{/if}
											</div>
										{/each}
										{#each f.avisos as aviso}
											<div class="text-amber-700 dark:text-amber-300">{aviso}</div>
										{/each}
										<div class="flex flex-wrap gap-x-4 gap-y-1">
											<a href="/calificacion/{f.id}/integral" class="text-sky-800 underline dark:text-sky-300">Abrir calificación integral</a>
											<a href="/control-calidad/anexo/{f.id}" data-sveltekit-reload class="text-sky-800 underline dark:text-sky-300"
												>Descargar su cuadro anexo de calidad (Excel)</a
											>
										</div>
									</li>
								{/each}
							</ul>
							<Button type="submit" class="h-11 text-base" disabled={enviando || cuantas === 0}>
								Llenar el factor calidad de {cuantas}
								{cuantas === 1 ? 'calificación' : 'calificaciones'}
							</Button>
						</form>
					{/if}

					{#if sinDatos.length}
						<div class="space-y-2 rounded-md border border-amber-300 p-4 dark:border-amber-700">
							<h3 class="text-lg font-semibold">De esta sesión, sin datos en el control de calidad ({sinDatos.length})</h3>
							<ul class="space-y-2">
								{#each sinDatos as f (f.id)}
									<li>
										<a href="/calificacion/{f.id}/integral" class="font-medium text-sky-800 underline dark:text-sky-300">{f.nombre}</a>
										{#each f.avisos as aviso}
											<div class="text-amber-700 dark:text-amber-300">{aviso}</div>
										{/each}
									</li>
								{/each}
							</ul>
						</div>
					{/if}
				{/if}
			</section>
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
