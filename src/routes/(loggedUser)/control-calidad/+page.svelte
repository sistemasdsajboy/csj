<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import PageLayout from '$lib/components/custom/page-layout.svelte';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import { cifraAMano } from '$lib/core/calificaciones/integral/redaccion';
	import { cn } from '$lib/utils/shadcn';
	import ArrowLeftIcon from 'lucide-svelte/icons/arrow-left';
	import DownloadIcon from 'lucide-svelte/icons/download';
	import PencilIcon from 'lucide-svelte/icons/pencil';
	import PlusIcon from 'lucide-svelte/icons/plus';
	import SearchIcon from 'lucide-svelte/icons/search';
	import UploadIcon from 'lucide-svelte/icons/upload';
	import type { ActionData, PageData } from './$types';

	const { data, form }: { data: PageData; form: ActionData } = $props();

	type Fila = NonNullable<PageData['detalle']>[number];

	const enlace = (cambios: Record<string, string | number | null>) => {
		const p = new URLSearchParams({ anio: String(data.anio), tipo: data.tipo });
		if (data.buscar) p.set('buscar', data.buscar);
		if (data.elegido) p.set('funcionario', data.elegido);
		for (const [k, v] of Object.entries(cambios)) {
			if (v === null || v === '') p.delete(k);
			else p.set(k, String(v));
		}
		return `?${p}`;
	};

	const estados = {
		cuenta: { texto: 'Cuenta', clase: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
		pendiente: { texto: 'Pendiente', clase: 'border-amber-200 bg-amber-50 text-amber-800' },
		sinPuntaje: { texto: 'Sin puntaje', clase: 'border-slate-200 bg-slate-50 text-slate-600' },
		fueraDeRango: { texto: 'Puntaje no válido', clase: 'border-rose-200 bg-rose-50 text-rose-800' },
	} as const;

	const cifra = (n: number) => cifraAMano(Math.round(n * 100) / 100);
	const promedio = (suma: number, n: number) => (n ? cifra(suma / n) : '');
	const puntajeDe = (f: Fila) => (f.puntaje != null ? String(f.puntaje).replace('.', ',') : (f.puntajeTexto ?? ''));
	const fechaDe = (f: Fila) => (f.fechaProvidencia ? f.fechaProvidencia.split('-').reverse().join('/') : (f.fechaTexto ?? ''));

	const cuentan = $derived((data.detalle ?? []).filter((f) => f.estado === 'cuenta'));
	const sumaDetalle = $derived(cuentan.reduce((s, f) => s + (f.puntaje ?? 0), 0));
	const juzgadosDetalle = $derived([...new Set((data.detalle ?? []).map((f) => f.juzgado).filter(Boolean))]);

	// Ventana para agregar o modificar una providencia.
	let editorAbierto = $state(false);
	let editando = $state<Fila | null>(null);
	let confirmarBorrado = $state(false);
	const abrirEditor = (f: Fila | null) => {
		editando = f;
		confirmarBorrado = false;
		editorAbierto = true;
	};

	let cargaAbierta = $state(false);
	let enviando = $state(false);
	const alEnviar = (cerrar: () => void) => () => {
		enviando = true;
		return async ({ result, update }: { result: { type: string }; update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			enviando = false;
			if (result.type === 'success') cerrar();
		};
	};

	const SI_NO = ['', 'SI', 'NO'];
	const opciones = (actual: string | null | undefined) => (actual && !SI_NO.includes(actual) ? [...SI_NO, actual] : SI_NO);

	const grupos = [
		{
			titulo: 'Providencia',
			campos: [
				['proceso', 'No. proceso', 200],
				['claseProceso', 'Clase de proceso', 300],
				['providencia', 'Providencia', 300],
			],
		},
		{
			titulo: 'Quién califica',
			campos: [
				['calificador', 'Juzgado o tribunal', 300],
				['magistrado', 'Magistrado o juez', 200],
				['categoria', 'Categoría', 100],
				['circuito', 'Circuito', 100],
				['semestre', 'Semestre', 20],
				['lista', 'Lista', 100],
			],
		},
		{
			titulo: 'Seguimiento',
			campos: [
				['oficio', 'Oficio EXTCSJBOY', 200],
				['requerimiento', 'Requerimiento', 200],
				['requerimientoOficio', 'Requerimiento del oficio', 200],
			],
		},
	] as const;
	const camposSiNo = [
		['sorteo', 'Sorteo'],
		['recibido', 'Recibido'],
		['pendiente', 'Pendiente'],
		['paraCorregir', 'Para corregir'],
	] as const;

	const errorEditor = $derived(form && 'errorFila' in form && form.errorFila && (form.id ?? '') === (editando?.id ?? '') ? form.errorFila : null);
	const etiqueta = 'text-sm font-medium';
	const caja = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
</script>

{#snippet selector(opciones: [string | number, string][], actual: string | number, ir: (v: string | number) => string)}
	<div class="inline-flex flex-wrap items-center rounded-md bg-muted p-1 text-muted-foreground">
		{#each opciones as [valor, texto]}
			<a
				href={ir(valor)}
				class={cn(
					'rounded-sm px-3 py-1.5 text-sm font-medium transition-colors hover:text-foreground',
					valor === actual && 'bg-background text-foreground shadow-sm'
				)}
				aria-current={valor === actual ? 'page' : undefined}>{texto}</a
			>
		{/each}
	</div>
{/snippet}

{#snippet header()}
	<h1 class="grow text-lg font-bold uppercase">Control de calidad</h1>
{/snippet}

<PageLayout {header} username={data.user}>
	<div class="w-full max-w-6xl space-y-5">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div class="flex flex-wrap items-center gap-3">
				{@render selector(
					(data.periodos.some((p) => p.periodo === data.anio) ? data.periodos.map((p) => p.periodo) : [data.anio, ...data.periodos.map((p) => p.periodo)]).map(
						(p) => [p, String(p)]
					),
					data.anio,
					(v) => enlace({ anio: v, funcionario: null })
				)}
				{@render selector(
					[
						['juez', 'Jueces'],
						['empleado', 'Empleados'],
					],
					data.tipo,
					(v) => enlace({ tipo: v, funcionario: null })
				)}
			</div>
			<div class="flex flex-wrap gap-2">
				{#if data.total}
					<Button href="/control-calidad/excel?anio={data.anio}" data-sveltekit-reload variant="outline">
						<DownloadIcon class="mr-2 h-4 w-4" />Descargar Excel
					</Button>
				{/if}
				{#if data.puedeEditar}
					<Button variant="outline" onclick={() => (cargaAbierta = true)}>
						<UploadIcon class="mr-2 h-4 w-4" />Cargar Excel
					</Button>
				{/if}
			</div>
		</div>

		{#if form && 'guardada' in form && form.guardada}
			<p class="text-sm font-medium text-green-800" role="status">Se guardó la providencia.</p>
		{:else if form && 'borrada' in form}
			<p class="text-sm font-medium text-green-800" role="status">{form.borrada ? 'Se borró la providencia.' : 'La providencia ya no existía.'}</p>
		{:else if form && 'importado' in form && form.importado}
			<p class="text-sm font-medium text-green-800" role="status">
				Se cargó el control de calidad de {form.importado.anio}: {form.importado.jueces} filas de jueces y {form.importado.empleados} de empleados.
			</p>
		{/if}

		{#if data.detalle && data.elegido}
			<section class="space-y-4">
				<a href={enlace({ funcionario: null })} class="inline-flex items-center text-sm text-slate-600 hover:text-slate-900">
					<ArrowLeftIcon class="mr-1 h-4 w-4" />Todos los funcionarios
				</a>
				<div class="flex flex-wrap items-end justify-between gap-3">
					<div>
						<h2 class="text-xl font-semibold">{data.nombreElegido}</h2>
						{#each juzgadosDetalle as j}<div class="text-sm text-slate-500">{j}</div>{/each}
					</div>
					{#if data.puedeEditar}
						<Button variant="outline" onclick={() => abrirEditor(null)}><PlusIcon class="mr-2 h-4 w-4" />Agregar providencia</Button>
					{/if}
				</div>

				<dl class="grid grid-cols-2 divide-y rounded-md border sm:grid-cols-4 sm:divide-x sm:divide-y-0">
					{#each [['Providencias', String(data.detalle.length)], ['Cuentan', String(cuentan.length)], ['Suma', cuentan.length ? cifra(sumaDetalle) : ''], ['Puntaje', promedio(sumaDetalle, cuentan.length)]] as [titulo, valor]}
						<div class="px-4 py-3">
							<dt class="text-sm text-slate-500">{titulo}</dt>
							<dd class="text-lg font-semibold tabular-nums">{valor || '0'}</dd>
						</div>
					{/each}
				</dl>
				{#if juzgadosDetalle.length > 1}
					<p class="text-sm text-slate-500">Trabajó en varios juzgados: en la calificación cada juzgado se calcula aparte.</p>
				{/if}

				<div class="overflow-x-auto rounded-md border">
					<table class="w-full text-left text-sm">
						<thead class="border-b bg-slate-50 text-slate-600">
							<tr>
								<th class="px-3 py-2 font-medium">No.</th>
								<th class="px-3 py-2 font-medium">Proceso</th>
								<th class="px-3 py-2 font-medium">Providencia</th>
								<th class="px-3 py-2 font-medium">Fecha</th>
								<th class="px-3 py-2 font-medium">Califica</th>
								<th class="px-3 py-2 text-right font-medium">Puntaje</th>
								<th class="px-3 py-2 font-medium">Estado</th>
								{#if data.puedeEditar}<th class="px-3 py-2"><span class="sr-only">Modificar</span></th>{/if}
							</tr>
						</thead>
						<tbody>
							{#each data.detalle as f, n (f.id)}
								<tr class="border-b align-top last:border-0">
									<td class="px-3 py-2 tabular-nums text-slate-500">{n + 1}</td>
									<td class="px-3 py-2">
										<div class="font-medium">{f.proceso || 'Sin número'}</div>
										{#if juzgadosDetalle.length > 1}<div class="text-slate-500">{f.juzgado}</div>{/if}
									</td>
									<td class="px-3 py-2">
										<div>{f.claseProceso ?? ''}</div>
										<div class="text-slate-500">{f.providencia ?? ''}</div>
										{#if f.oficio}<div class="text-slate-500">Oficio {f.oficio}</div>{/if}
										{#if f.observacion}<div class="text-slate-500">{f.observacion}</div>{/if}
									</td>
									<td class="whitespace-nowrap px-3 py-2">{fechaDe(f)}</td>
									<td class="px-3 py-2">
										<div>{f.calificador ?? ''}</div>
										<div class="text-slate-500">{f.magistrado ?? ''}</div>
									</td>
									<td class="px-3 py-2 text-right font-semibold tabular-nums">{puntajeDe(f)}</td>
									<td class="px-3 py-2">
										<span class={cn('inline-block whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium', estados[f.estado].clase)}
											>{estados[f.estado].texto}</span
										>
									</td>
									{#if data.puedeEditar}
										<td class="px-1 py-1 text-right">
											<Button variant="ghost" size="icon" title="Modificar o borrar" onclick={() => abrirEditor(f)}>
												<PencilIcon class="h-4 w-4" /><span class="sr-only">Modificar o borrar</span>
											</Button>
										</td>
									{/if}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				<p class="text-sm text-slate-500">
					Cuentan las providencias con puntaje que no están pendientes. Las pendientes cuentan cuando su oficio termina en OK.
				</p>
			</section>
		{:else}
			<section class="space-y-4">
				<div class="flex flex-wrap items-center justify-between gap-3">
					<form method="GET" class="flex w-full max-w-md gap-2">
						<input type="hidden" name="anio" value={data.anio} />
						<input type="hidden" name="tipo" value={data.tipo} />
						<div class="relative grow">
							<SearchIcon class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
							<Input
								class="pl-9"
								name="buscar"
								value={data.buscar}
								maxlength={100}
								placeholder="Buscar por nombre o juzgado"
								aria-label="Buscar por nombre o juzgado"
							/>
						</div>
						<Button type="submit" variant="secondary">Buscar</Button>
					</form>
					{#if data.puedeEditar}
						<Button variant="outline" onclick={() => abrirEditor(null)}><PlusIcon class="mr-2 h-4 w-4" />Agregar providencia</Button>
					{/if}
				</div>

				{#if data.resumen.length}
					<div class="flex flex-wrap items-center gap-3 text-sm text-slate-500">
						<span>
							{data.resumen.length}
							{data.tipo === 'juez' ? (data.resumen.length === 1 ? 'funcionario' : 'funcionarios') : data.resumen.length === 1 ? 'empleado' : 'empleados'}
						</span>
						{#if data.buscar}<a href={enlace({ buscar: null })} class="text-sky-800 underline">Quitar la búsqueda</a>{/if}
					</div>
					<div class="overflow-x-auto rounded-md border">
						<table class="w-full text-left text-sm">
							<thead class="border-b bg-slate-50 text-slate-600">
								<tr>
									<th class="px-3 py-2 font-medium">Nombre</th>
									<th class="hidden px-3 py-2 font-medium md:table-cell">Juzgado</th>
									<th class="hidden px-3 py-2 text-right font-medium sm:table-cell">Providencias</th>
									<th class="hidden px-3 py-2 text-right font-medium sm:table-cell">Cuentan</th>
									<th class="px-3 py-2 text-right font-medium">Puntaje</th>
									<th class="px-3 py-2 text-right font-medium">Pendientes</th>
								</tr>
							</thead>
							<tbody>
								{#each data.resumen as r (r.clave)}
									<tr class="cursor-pointer border-b last:border-0 hover:bg-slate-50" onclick={() => goto(enlace({ funcionario: r.clave }))}>
										<td class="px-3 py-2">
											<a href={enlace({ funcionario: r.clave })} class="font-medium text-slate-900 hover:underline">{r.nombre}</a>
											{#each r.juzgados as j}<div class="text-slate-500 md:hidden">{j}</div>{/each}
										</td>
										<td class="hidden px-3 py-2 text-slate-600 md:table-cell">
											{#each r.juzgados as j}<div>{j}</div>{/each}
										</td>
										<td class="hidden px-3 py-2 text-right tabular-nums sm:table-cell">{r.filas}</td>
										<td class="hidden px-3 py-2 text-right tabular-nums sm:table-cell">{r.cuentan}</td>
										<td class="px-3 py-2 text-right font-semibold tabular-nums">{promedio(r.suma, r.cuentan)}</td>
										<td class="px-3 py-2 text-right">
											{#if r.pendientes}
												<span class="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">{r.pendientes}</span>
											{/if}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{:else if data.total}
					<p class="text-slate-600">Nadie coincide con la búsqueda.</p>
				{:else}
					<div class="rounded-md border border-dashed p-8 text-center text-slate-600">
						Todavía no hay control de calidad de {data.anio}.
						{#if data.puedeEditar}Cárguelo desde el Excel o agregue las providencias una por una.{/if}
					</div>
				{/if}
			</section>
		{/if}
	</div>

	<datalist id="lista-funcionarios">
		{#each data.funcionarios as n}<option value={n}></option>{/each}
	</datalist>
	<datalist id="lista-juzgados">
		{#each data.juzgadosDigitados as n}<option value={n}></option>{/each}
	</datalist>
</PageLayout>

{#if data.puedeEditar}
	<Dialog.Root bind:open={editorAbierto}>
		<Dialog.Content class="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
			<Dialog.Header>
				<Dialog.Title>{editando ? 'Modificar providencia' : 'Agregar providencia'}</Dialog.Title>
				<Dialog.Description>
					{editando ? editando.funcionario : `Control de calidad de ${data.anio}`}
				</Dialog.Description>
			</Dialog.Header>

			{#key editando?.id ?? 'nueva'}
				<form method="POST" action="?/guardar" class="space-y-5" use:enhance={alEnviar(() => (editorAbierto = false))}>
					<input type="hidden" name="periodo" value={data.anio} />
					<input type="hidden" name="tipo" value={data.tipo} />
					{#if editando}<input type="hidden" name="id" value={editando.id} />{/if}
					<input type="hidden" name="numero" value={editando?.numero ?? ''} />
					<input type="hidden" name="fechaTexto" value={editando?.fechaTexto ?? ''} />

					<fieldset disabled={enviando} class="space-y-5">
						<div class="grid gap-4 sm:grid-cols-2">
							<div class="space-y-1.5">
								<Label class={etiqueta} for="ed-funcionario">Funcionario</Label>
								<Input
									id="ed-funcionario"
									name="funcionario"
									required
									maxlength={200}
									list="lista-funcionarios"
									value={editando?.funcionario ?? data.nombreElegido ?? ''}
								/>
							</div>
							<div class="space-y-1.5">
								<Label class={etiqueta} for="ed-juzgado">Juzgado</Label>
								<Input
									id="ed-juzgado"
									name="juzgado"
									required
									maxlength={300}
									list="lista-juzgados"
									value={editando?.juzgado ?? data.detalle?.at(-1)?.juzgado ?? ''}
								/>
							</div>
							<div class="space-y-1.5">
								<Label class={etiqueta} for="ed-fecha">Fecha de la providencia</Label>
								<Input id="ed-fecha" name="fechaProvidencia" type="date" value={editando?.fechaProvidencia ?? ''} />
								{#if editando?.fechaTexto}<p class="text-xs text-slate-500">En el Excel venía así: {editando.fechaTexto}</p>{/if}
							</div>
							<div class="space-y-1.5">
								<Label class={etiqueta} for="ed-puntaje">Puntaje</Label>
								<Input
									id="ed-puntaje"
									name="puntaje"
									inputmode="decimal"
									maxlength={60}
									value={editando ? puntajeDe(editando) : ''}
									placeholder="De 0 a {data.maximo}"
								/>
								<p class="text-xs text-slate-500">Déjelo vacío mientras no llegue el formulario.</p>
							</div>
						</div>

						{#each grupos as g}
							<div class="space-y-3 border-t pt-4">
								<h3 class="text-sm font-semibold text-slate-700">{g.titulo}</h3>
								<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
									{#each g.campos as [campo, texto, maximo]}
										<div class="space-y-1.5">
											<Label class={etiqueta} for="ed-{campo}">{texto}</Label>
											<Input id="ed-{campo}" name={campo} maxlength={maximo} value={editando?.[campo] ?? ''} />
											{#if campo === 'oficio'}<p class="text-xs text-slate-500">Termina en OK cuando llega la corrección.</p>{/if}
										</div>
									{/each}
									{#if g.titulo === 'Seguimiento'}
										{#each camposSiNo as [campo, texto]}
											<div class="space-y-1.5">
												<Label class={etiqueta} for="ed-{campo}">{texto}</Label>
												<select id="ed-{campo}" name={campo} class={caja} value={editando?.[campo] ?? ''}>
													{#each opciones(editando?.[campo]) as o}<option value={o}>{o || 'Sin dato'}</option>{/each}
												</select>
											</div>
										{/each}
									{/if}
								</div>
							</div>
						{/each}

						<div class="space-y-1.5 border-t pt-4">
							<Label class={etiqueta} for="ed-observacion">Observación</Label>
							<Textarea id="ed-observacion" name="observacion" maxlength={2000} rows={2} value={editando?.observacion ?? ''} />
						</div>
					</fieldset>

					{#if errorEditor}<p class="text-sm font-medium text-red-700" role="alert">{errorEditor}</p>{/if}

					<div class="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
						<div>
							{#if editando && !confirmarBorrado}
								<Button type="button" variant="ghost" class="text-rose-700 hover:text-rose-800" onclick={() => (confirmarBorrado = true)}
									>Borrar providencia</Button
								>
							{/if}
						</div>
						<div class="flex gap-2">
							<Button type="button" variant="outline" onclick={() => (editorAbierto = false)}>Cancelar</Button>
							<Button type="submit" disabled={enviando}>{editando ? 'Guardar cambios' : 'Agregar'}</Button>
						</div>
					</div>
				</form>

				{#if editando && confirmarBorrado}
					<form
						method="POST"
						action="?/borrar"
						class="flex flex-wrap items-center justify-between gap-3 rounded-md border border-rose-200 bg-rose-50 p-3"
						use:enhance={alEnviar(() => (editorAbierto = false))}
					>
						<input type="hidden" name="id" value={editando.id} />
						<span class="text-sm text-rose-900">¿Borrar esta providencia? No se puede deshacer.</span>
						<div class="flex gap-2">
							<Button type="button" variant="outline" onclick={() => (confirmarBorrado = false)}>No</Button>
							<Button type="submit" variant="destructive" disabled={enviando}>Sí, borrar</Button>
						</div>
					</form>
				{/if}
			{/key}
		</Dialog.Content>
	</Dialog.Root>

	<Dialog.Root bind:open={cargaAbierta}>
		<Dialog.Content class="sm:max-w-lg">
			<Dialog.Header>
				<Dialog.Title>Cargar el Excel del control de calidad</Dialog.Title>
				<Dialog.Description>
					Se leen la hoja de jueces, las hojas de otros juzgados y la de empleados. Si el año ya está en el sistema, lo del archivo lo reemplaza.
				</Dialog.Description>
			</Dialog.Header>
			<form
				method="POST"
				action="?/importar"
				enctype="multipart/form-data"
				class="space-y-4"
				use:enhance={alEnviar(() => (cargaAbierta = false))}
			>
				<div class="grid items-center gap-3 sm:grid-cols-[6rem_1fr]">
					<Label class={etiqueta} for="anio-importar">Año</Label>
					<Input class="w-28" id="anio-importar" name="anio" type="number" min="2000" max="2100" required value={data.anio} />
					<Label class={etiqueta} for="archivo">Archivo</Label>
					<input id="archivo" type="file" name="archivo" accept=".xlsx,.xls" required class="block max-w-full text-sm" />
				</div>
				{#if form && 'pedirReemplazo' in form && form.pedirReemplazo}
					<label class="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm">
						<input type="checkbox" name="reemplazar" value="si" class="mt-0.5 size-4" />
						<span>Reemplazar lo que hay de ese año. Lo digitado en el sistema de ese año se pierde.</span>
					</label>
				{/if}
				{#if form && 'errorImportar' in form && form.errorImportar}
					<p class="text-sm font-medium text-red-700" role="alert">{form.errorImportar}</p>
				{/if}
				<Dialog.Footer>
					<Button type="button" variant="outline" onclick={() => (cargaAbierta = false)}>Cancelar</Button>
					<Button type="submit" disabled={enviando}>{enviando ? 'Cargando...' : 'Cargar'}</Button>
				</Dialog.Footer>
			</form>
		</Dialog.Content>
	</Dialog.Root>
{/if}
