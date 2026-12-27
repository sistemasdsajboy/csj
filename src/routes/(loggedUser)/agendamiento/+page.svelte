<script lang="ts">
	import { enhance } from '$app/forms';
	import PageLayout from '$lib/components/custom/page-layout.svelte';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { cifraAMano } from '$lib/core/calificaciones/integral/redaccion';
	import { cn } from '$lib/utils/shadcn';
	import DownloadIcon from 'lucide-svelte/icons/download';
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
		nuevo: { texto: 'Sin calidad', clase: 'border-sky-200 bg-sky-50 text-sky-800' },
		igual: { texto: 'Ya tiene estos datos', clase: 'border-slate-200 bg-slate-50 text-slate-600' },
		distinto: { texto: 'Tiene otros datos', clase: 'border-amber-200 bg-amber-50 text-amber-800' },
		sinDatos: { texto: '', clase: '' },
	} as const;
	let enviando = $state(false);
	const conEspera = () => {
		enviando = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			enviando = false;
		};
	};
	const enlace = 'text-sky-800 underline hover:text-sky-950';
</script>

{#snippet header()}
	<h1 class="grow text-lg font-bold uppercase">Agendamiento</h1>
{/snippet}

<PageLayout {header} username={data.user}>
	<div class="w-full max-w-5xl space-y-8">
		<section class="space-y-4">
			<div>
				<h2 class="text-xl font-semibold">Agenda de la sesión de Sala</h2>
				<p class="text-sm text-slate-500">Calificaciones en revisión o aprobadas con esa fecha de la sala en su calificación integral.</p>
			</div>

			{#if data.fechas.length}
				<div class="inline-flex flex-wrap items-center rounded-md bg-muted p-1 text-muted-foreground">
					{#each data.fechas as f}
						<a
							href="?fecha={f.clave}"
							class={cn(
								'rounded-sm px-3 py-1.5 text-sm font-medium transition-colors hover:text-foreground',
								f.clave === data.fecha && 'bg-background text-foreground shadow-sm'
							)}
							aria-current={f.clave === data.fecha ? 'page' : undefined}>{f.texto} ({f.cantidad})</a
						>
					{/each}
				</div>

				<div class="flex flex-wrap items-center justify-between gap-3">
					<h3 class="font-semibold">
						{data.filas.length}
						{data.filas.length === 1 ? 'calificación' : 'calificaciones'} el {data.fechaTexto}
					</h3>
					<div class="flex flex-wrap gap-2">
						<Button href="/agendamiento/agenda?fecha={data.fecha}" data-sveltekit-reload>
							<DownloadIcon class="mr-2 h-4 w-4" />Agenda (Word)
						</Button>
						<Button href="/agendamiento/cuadro?fecha={data.fecha}" data-sveltekit-reload variant="outline">
							<DownloadIcon class="mr-2 h-4 w-4" />Cuadro de datos (Excel)
						</Button>
					</div>
				</div>

				<ol class="divide-y rounded-md border">
					{#each data.filas as f, n}
						<li class="space-y-1 px-4 py-3">
							<div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
								<div class="flex flex-wrap items-center gap-2">
									<span class="w-6 text-sm tabular-nums text-slate-500">{n + 1}.</span>
									<span class="font-medium">{f.nombre}</span>
									<Badge variant="secondary">{estados[f.estado] ?? f.estado}</Badge>
								</div>
								<a href="/calificacion/{f.id}/integral" class="text-sm {enlace}">Abrir calificación</a>
							</div>
							<div class="pl-8 text-sm text-slate-600">{f.cargo}, período comprendido {f.periodo}</div>
							{#each f.avisos as aviso}
								<div class="pl-8 text-sm text-amber-700">{aviso}</div>
							{/each}
							<details class="pl-8">
								<summary class="cursor-pointer text-sm text-slate-500 hover:text-slate-800">Ver el texto de la agenda</summary>
								<div class="mt-2 grid gap-3 rounded-md bg-slate-50 p-3 text-sm md:grid-cols-2">
									<p class="text-justify">{f.izquierda}</p>
									<p class="text-justify">{f.derecha}</p>
								</div>
							</details>
						</li>
					{/each}
				</ol>
			{:else}
				<div class="rounded-md border border-dashed p-8 text-center text-slate-600">
					Todavía no hay calificaciones con fecha de la sala. La fecha se digita en la calificación integral de cada funcionario.
				</div>
			{/if}
		</section>

		{#if data.fecha}
			<section class="space-y-4 border-t pt-6">
				<div class="flex flex-wrap items-end justify-between gap-3">
					<div>
						<h2 class="text-xl font-semibold">Factor calidad de la sesión</h2>
						<p class="text-sm text-slate-500">
							Sale de la pestaña <a href="/control-calidad" class={enlace}>Control de calidad</a>. Primero se revisa; nada se guarda hasta
							oprimir Llenar.
						</p>
					</div>
					<form method="POST" action="?/revisarCalidad" use:enhance={conEspera}>
						<input type="hidden" name="fecha" value={data.fecha} />
						<Button type="submit" variant={calidad ? 'outline' : 'default'} disabled={enviando}>
							{enviando ? 'Revisando...' : calidad ? 'Revisar de nuevo' : 'Revisar el factor calidad'}
						</Button>
					</form>
				</div>

				{#if form && 'errorCalidad' in form && form.errorCalidad}
					<p class="text-sm font-medium text-red-700" role="alert">{form.errorCalidad}</p>
				{/if}
				{#if form && 'llenadas' in form}
					<p class="text-sm font-medium text-green-800" role="status">
						Se llenó el factor calidad de {form.llenadas}
						{form.llenadas === 1 ? 'calificación' : 'calificaciones'}.
						{#if form.omitidas?.length}
							No se llenaron (ya no están en revisión o aprobadas, o cambiaron sus juzgados): {(form.omitidas ?? []).join(', ')}.
						{/if}
					</p>
				{/if}

				{#if calidad}
					{#if conDatos.length}
						<form method="POST" action="?/llenarCalidad" class="space-y-3" use:enhance={conEspera}>
							<input type="hidden" name="seleccion" value={seleccion} />
							<div class="overflow-x-auto rounded-md border">
								<table class="w-full text-left text-sm">
									<thead class="border-b bg-slate-50 text-slate-600">
										<tr>
											<th class="w-10 px-3 py-2"><span class="sr-only">Llenar</span></th>
											<th class="min-w-44 px-3 py-2 font-medium">Funcionario</th>
											<th class="px-3 py-2 font-medium">Juzgado</th>
											<th class="px-3 py-2 text-right font-medium">Formularios</th>
											<th class="px-3 py-2 text-right font-medium">Suma</th>
											<th class="px-3 py-2 text-right font-medium">Puntaje</th>
											<th class="px-3 py-2 font-medium">Hoy en la calificación</th>
										</tr>
									</thead>
									{#each conDatos as f (f.id)}
										{@const filas = Math.max(f.juzgados.length, 1)}
										<tbody class="border-b last:border-0">
											{#each f.juzgados as j, k}
												<tr class="align-top">
													{#if k === 0}
														<td class="px-3 py-2" rowspan={filas}>
															<input
																type="checkbox"
																class="mt-0.5 size-4"
																aria-label="Llenar la calidad de {f.nombre}"
																bind:checked={marcadas[f.id]}
																disabled={f.situacion === 'igual'}
															/>
														</td>
														<td class="px-3 py-2" rowspan={filas}>
															<div class="font-medium">{f.nombre}</div>
															<div class="mt-1 flex flex-wrap gap-x-3 text-sm">
																<a href="/calificacion/{f.id}/integral" class={enlace}>Abrir</a>
																<a href="/control-calidad/anexo/{f.id}" data-sveltekit-reload class={enlace}>Cuadro anexo</a>
															</div>
														</td>
													{/if}
													<td class="px-3 py-2 text-slate-600">{j.nombre}</td>
													<td class="px-3 py-2 text-right tabular-nums">{j.formularios}</td>
													<td class="px-3 py-2 text-right tabular-nums">{cifraAMano(j.suma)}</td>
													<td class="px-3 py-2 text-right font-semibold tabular-nums">{promedio(j)}</td>
													<td class="px-3 py-2">
														{#if k === 0}
															<span
																class={cn(
																	'inline-block whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium',
																	situaciones[f.situacion].clase
																)}>{situaciones[f.situacion].texto}</span
															>
														{/if}
														{#if j.actual && (j.actual.formularios !== j.formularios || j.actual.suma !== j.suma)}
															<div class="mt-1 text-amber-700">
																{j.actual.formularios}
																{j.actual.formularios === 1 ? 'formulario' : 'formularios'}, puntaje {promedio(j.actual)}
															</div>
														{/if}
													</td>
												</tr>
											{/each}
											{#if f.comoAparece || f.avisos.length}
												<tr>
													<td></td>
													<td colspan="6" class="space-y-1 px-3 pb-3 text-amber-700">
														{#if f.comoAparece}
															<div>En el control de calidad aparece como {f.comoAparece}. Verifique que sea la misma persona.</div>
														{/if}
														{#each f.avisos as aviso}<div>{aviso}</div>{/each}
													</td>
												</tr>
											{/if}
										</tbody>
									{/each}
								</table>
							</div>
							<div class="flex flex-wrap items-center gap-x-4 gap-y-2">
								<Button type="submit" disabled={enviando || cuantas === 0}>
									Llenar {cuantas}
									{cuantas === 1 ? 'calificación' : 'calificaciones'}
								</Button>
								<p class="text-sm text-slate-500">
									Si tiene abierta alguna de estas calificaciones en otra pestaña, recárguela después de llenar.
								</p>
							</div>
						</form>
					{/if}

					{#if sinDatos.length}
						<div class="space-y-2 rounded-md border p-4">
							<h3 class="text-sm font-semibold">Sin datos en el control de calidad ({sinDatos.length})</h3>
							<ul class="space-y-2 text-sm">
								{#each sinDatos as f (f.id)}
									<li>
										<a href="/calificacion/{f.id}/integral" class="font-medium {enlace}">{f.nombre}</a>
										{#each f.avisos as aviso}<div class="text-slate-500">{aviso}</div>{/each}
									</li>
								{/each}
							</ul>
						</div>
					{/if}
				{/if}
			</section>
		{/if}

		{#if data.sinFecha.length}
			<details class="rounded-md border px-4 py-3">
				<summary class="cursor-pointer text-sm font-medium">
					{data.sinFecha.length}
					{data.sinFecha.length === 1 ? 'calificación' : 'calificaciones'} de {data.periodoSinFecha} en revisión sin fecha de la sala
				</summary>
				<p class="mt-2 text-sm text-slate-500">No salen en ninguna agenda hasta que se digite la fecha de la sala en su calificación integral.</p>
				<ul class="mt-2 space-y-1 text-sm">
					{#each data.sinFecha as c}
						<li><a href="/calificacion/{c.id}/integral" class={enlace}>{c.nombre}</a></li>
					{/each}
				</ul>
			</details>
		{/if}
	</div>
</PageLayout>
