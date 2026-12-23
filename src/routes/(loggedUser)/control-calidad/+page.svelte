<script lang="ts">
	import { enhance } from '$app/forms';
	import PageLayout from '$lib/components/custom/page-layout.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { cifraAMano } from '$lib/core/calificaciones/integral/redaccion';
	import { cn } from '$lib/utils/shadcn';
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
		cuenta: { texto: 'Cuenta', clase: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100' },
		pendiente: { texto: 'Pendiente: no cuenta', clase: 'bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100' },
		sinPuntaje: { texto: 'Sin puntaje', clase: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100' },
		fueraDeRango: { texto: 'Puntaje no válido: no cuenta', clase: 'bg-rose-100 text-rose-900 dark:bg-rose-900 dark:text-rose-100' },
	} as const;

	const promedio = (suma: number, n: number) => (n ? cifraAMano(Math.round((suma / n) * 100) / 100) : '');
	const cuentan = $derived((data.detalle ?? []).filter((f) => f.estado === 'cuenta'));
	const sumaDetalle = $derived(cuentan.reduce((s, f) => s + (f.puntaje ?? 0), 0));

	let enviando = $state(false);
	const conEspera = () => {
		enviando = true;
		return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			enviando = false;
		};
	};

	const SI_NO = ['', 'SI', 'NO'];
	const opciones = (actual: string | null | undefined) => (actual && !SI_NO.includes(actual) ? [...SI_NO, actual] : SI_NO);
	const camposSiNo = [
		['sorteo', 'Sorteo'],
		['recibido', 'Recibido'],
		['pendiente', 'Pendiente'],
		['paraCorregir', 'Para corregir'],
	] as const;
	const camposTexto = [
		['proceso', 'No. proceso', 200],
		['claseProceso', 'Clase de proceso', 300],
		['providencia', 'Providencia', 300],
		['calificador', 'Calificador (juzgado o tribunal)', 300],
		['magistrado', 'Magistrado o juez que califica', 200],
		['categoria', 'Categoría', 100],
		['circuito', 'Circuito', 100],
		['semestre', 'Semestre', 20],
		['requerimiento', 'Requerimiento', 200],
		['lista', 'Lista', 100],
		['oficio', 'Oficio EXTCSJBOY (termina en OK cuando llegó la corrección)', 200],
		['requerimientoOficio', 'Requerimiento del oficio', 200],
	] as const;
</script>

{#snippet formularioFila(f: Fila | null, prefijo: string)}
	<form method="POST" action="?/guardar" class="space-y-4" use:enhance={conEspera}>
		<input type="hidden" name="periodo" value={data.anio} />
		<input type="hidden" name="tipo" value={data.tipo} />
		{#if f}<input type="hidden" name="id" value={f.id} />{/if}
		<input type="hidden" name="numero" value={f?.numero ?? ''} />
		<input type="hidden" name="fechaTexto" value={f?.fechaTexto ?? ''} />
		<fieldset disabled={enviando} class="grid gap-4 md:grid-cols-2">
			<div class="space-y-1.5">
				<Label class="text-base" for="{prefijo}-funcionario">Funcionario</Label>
				<Input
					class="h-10 text-base"
					id="{prefijo}-funcionario"
					name="funcionario"
					required
					maxlength={200}
					list="lista-funcionarios"
					value={f?.funcionario ?? data.nombreElegido ?? ''}
				/>
			</div>
			<div class="space-y-1.5">
				<Label class="text-base" for="{prefijo}-juzgado">Juzgado</Label>
				<Input
					class="h-10 text-base"
					id="{prefijo}-juzgado"
					name="juzgado"
					required
					maxlength={300}
					list="lista-juzgados"
					value={f?.juzgado ?? data.detalle?.at(-1)?.juzgado ?? ''}
				/>
			</div>
			<div class="space-y-1.5">
				<Label class="text-base" for="{prefijo}-fecha">Fecha de la providencia</Label>
				<Input class="h-10 text-base" id="{prefijo}-fecha" name="fechaProvidencia" type="date" value={f?.fechaProvidencia ?? ''} />
				{#if f?.fechaTexto}
					<p class="text-sm text-slate-600 dark:text-slate-400">En el Excel venía así: {f.fechaTexto}</p>
				{/if}
			</div>
			<div class="space-y-1.5">
				<Label class="text-base" for="{prefijo}-puntaje">Puntaje (de 0 a {data.maximo})</Label>
				<Input
					class="h-10 text-base"
					id="{prefijo}-puntaje"
					name="puntaje"
					inputmode="decimal"
					maxlength={60}
					value={f?.puntaje != null ? String(f.puntaje).replace('.', ',') : (f?.puntajeTexto ?? '')}
				/>
				<p class="text-sm text-slate-600 dark:text-slate-400">Vacío mientras no llegue el formulario.</p>
			</div>
			{#each camposTexto as [campo, etiqueta, maximo]}
				<div class="space-y-1.5">
					<Label class="text-base" for="{prefijo}-{campo}">{etiqueta}</Label>
					<Input class="h-10 text-base" id="{prefijo}-{campo}" name={campo} maxlength={maximo} value={f?.[campo] ?? ''} />
				</div>
			{/each}
			{#each camposSiNo as [campo, etiqueta]}
				<div class="space-y-1.5">
					<Label class="text-base" for="{prefijo}-{campo}">{etiqueta}</Label>
					<select
						id="{prefijo}-{campo}"
						name={campo}
						class="h-10 w-full rounded-md border border-input bg-background px-3 text-base"
						value={f?.[campo] ?? ''}
					>
						{#each opciones(f?.[campo]) as o}
							<option value={o}>{o || 'Sin dato'}</option>
						{/each}
					</select>
				</div>
			{/each}
			<div class="space-y-1.5 md:col-span-2">
				<Label class="text-base" for="{prefijo}-observacion">Observación</Label>
				<textarea
					id="{prefijo}-observacion"
					name="observacion"
					maxlength={2000}
					rows="2"
					class="w-full rounded-md border border-input bg-background px-3 py-2 text-base">{f?.observacion ?? ''}</textarea
				>
			</div>
		</fieldset>
		{#if form && 'errorFila' in form && form.errorFila && (form.id ?? '') === (f?.id ?? '')}
			<p class="font-medium text-red-700 dark:text-red-300" role="alert">{form.errorFila}</p>
		{/if}
		<Button type="submit" class="h-11 text-base" disabled={enviando}>{f ? 'Guardar los cambios' : 'Agregar la providencia'}</Button>
	</form>
{/snippet}

{#snippet header()}
	<h1 class="grow text-lg font-bold uppercase">Control de calidad</h1>
{/snippet}

<PageLayout {header} username={data.user}>
	<div class="w-full max-w-6xl space-y-6 text-base">
		<div class="space-y-2">
			<h2 class="text-2xl font-bold text-slate-800 dark:text-slate-100">Control de calidad del despacho 1</h2>
			<p class="text-slate-600 dark:text-slate-300">
				Aquí se lleva lo que antes se llevaba en el Excel "CONTROL CALIDAD": una fila por cada providencia sorteada, con su puntaje. De aquí
				salen el factor calidad de cada calificación (en Agendamiento, "Revisar el factor calidad de la sesión") y su cuadro anexo. Cuentan
				las providencias con puntaje que no están pendientes; las pendientes cuentan cuando su oficio ya dice OK.
			</p>
		</div>

		{#if form && 'guardada' in form && form.guardada}
			<p class="font-medium text-green-800 dark:text-green-300" role="status">Se guardó la providencia.</p>
		{:else if form && 'borrada' in form}
			<p class="font-medium text-green-800 dark:text-green-300" role="status">
				{form.borrada ? 'Se borró la providencia.' : 'La providencia ya no existía.'}
			</p>
		{:else if form && 'importado' in form && form.importado}
			<p class="font-medium text-green-800 dark:text-green-300" role="status">
				Se cargó el control de calidad de {form.importado.anio}: {form.importado.jueces} filas de jueces y {form.importado.empleados} de
				empleados.
			</p>
		{/if}

		<div class="flex flex-wrap items-end gap-4">
			<div class="space-y-2">
				<div class="font-medium">Año</div>
				<div class="flex flex-wrap gap-2">
					{#each data.periodos as p}
						<a
							href={enlace({ anio: p.periodo, funcionario: null })}
							class={cn(
								'rounded-md border px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800',
								p.periodo === data.anio &&
									'border-slate-800 bg-slate-800 text-white hover:bg-slate-700 dark:border-slate-200 dark:bg-slate-200 dark:text-slate-900'
							)}
							aria-current={p.periodo === data.anio ? 'page' : undefined}>{p.periodo}</a
						>
					{/each}
					{#if !data.periodos.some((p) => p.periodo === data.anio)}
						<span class="rounded-md border border-slate-800 bg-slate-800 px-3 py-2 text-white dark:bg-slate-200 dark:text-slate-900"
							>{data.anio}</span
						>
					{/if}
				</div>
			</div>
			<div class="space-y-2">
				<div class="font-medium">De quién</div>
				<div class="flex gap-2">
					{#each [['juez', 'Jueces'], ['empleado', 'Empleados']] as [valor, texto]}
						<a
							href={enlace({ tipo: valor, funcionario: null })}
							class={cn(
								'rounded-md border px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800',
								data.tipo === valor &&
									'border-slate-800 bg-slate-800 text-white hover:bg-slate-700 dark:border-slate-200 dark:bg-slate-200 dark:text-slate-900'
							)}
							aria-current={data.tipo === valor ? 'page' : undefined}>{texto}</a
						>
					{/each}
				</div>
			</div>
			{#if data.total}
				<Button href="/control-calidad/excel?anio={data.anio}" data-sveltekit-reload variant="outline" class="h-11 text-base">
					Descargar el control de {data.anio} (Excel)
				</Button>
			{/if}
		</div>

		{#if data.detalle && data.elegido}
			<section class="space-y-4">
				<div class="flex flex-wrap items-center justify-between gap-3">
					<h3 class="text-xl font-semibold">{data.nombreElegido}</h3>
					<a href={enlace({ funcionario: null })} class="text-sky-800 underline dark:text-sky-300">Volver a la lista</a>
				</div>
				<p class="text-slate-700 dark:text-slate-300">
					{data.detalle.length}
					{data.detalle.length === 1 ? 'providencia' : 'providencias'}; cuentan {cuentan.length}{cuentan.length
						? `, suma ${cifraAMano(Math.round(sumaDetalle * 100) / 100)}, puntaje ${promedio(sumaDetalle, cuentan.length)}`
						: ''}. Si trabajó en varios juzgados, en la calificación se calcula cada juzgado aparte.
				</p>
				<ol class="space-y-3">
					{#each data.detalle as f, n (f.id)}
						<li class="space-y-2 rounded-md border p-4">
							<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
								<span class="font-semibold">{n + 1}.</span>
								<span class="font-medium">{f.proceso ?? 'Sin número de proceso'}</span>
								<span class={cn('rounded px-2 py-0.5 text-sm font-medium', estados[f.estado].clase)}>{estados[f.estado].texto}</span>
								{#if f.puntaje != null}<span>Puntaje <strong>{String(f.puntaje).replace('.', ',')}</strong></span>{/if}
							</div>
							<div class="text-slate-700 dark:text-slate-300">
								{[f.juzgado, f.claseProceso, f.providencia, f.fechaProvidencia ? f.fechaProvidencia.split('-').reverse().join('/') : f.fechaTexto]
									.filter(Boolean)
									.join(' · ')}
							</div>
							{#if f.calificador || f.magistrado}
								<div class="text-sm text-slate-600 dark:text-slate-400">Califica: {[f.calificador, f.magistrado].filter(Boolean).join(', ')}</div>
							{/if}
							{#if f.oficio || f.observacion}
								<div class="text-sm text-slate-600 dark:text-slate-400">{[f.oficio, f.observacion].filter(Boolean).join(' · ')}</div>
							{/if}
							{#if data.puedeEditar}
								<details>
									<summary class="cursor-pointer text-sky-800 underline dark:text-sky-300">Modificar o borrar</summary>
									<div class="mt-3 space-y-4">
										{@render formularioFila(f, `f-${f.id}`)}
										<form
											method="POST"
											action="?/borrar"
											use:enhance={({ cancel }) => {
												if (!confirm('¿Borrar esta providencia del control de calidad? No se puede deshacer.')) return cancel();
												return conEspera();
											}}
										>
											<input type="hidden" name="id" value={f.id} />
											<Button type="submit" variant="outline" class="h-11 text-base text-rose-700" disabled={enviando}
												>Borrar esta providencia</Button
											>
										</form>
									</div>
								</details>
							{/if}
						</li>
					{/each}
				</ol>
				{#if data.puedeEditar}
					<details class="rounded-md border p-4" open={form != null && 'errorFila' in form && !form.id}>
						<summary class="cursor-pointer text-lg font-semibold">Agregar una providencia de {data.nombreElegido}</summary>
						<div class="mt-3">{@render formularioFila(null, 'nueva')}</div>
					</details>
				{/if}
			</section>
		{:else}
			<section class="space-y-4">
				<form method="GET" class="flex flex-wrap items-end gap-3">
					<input type="hidden" name="anio" value={data.anio} />
					<input type="hidden" name="tipo" value={data.tipo} />
					<div class="space-y-1.5">
						<Label class="text-base" for="buscar">Buscar por nombre o juzgado</Label>
						<Input class="h-11 w-80 max-w-full text-base" id="buscar" name="buscar" value={data.buscar} maxlength={100} />
					</div>
					<Button type="submit" class="h-11 text-base">Buscar</Button>
					{#if data.buscar}<a href={enlace({ buscar: null })} class="py-2 text-sky-800 underline dark:text-sky-300">Ver todos</a>{/if}
				</form>

				{#if data.resumen.length}
					<p class="text-slate-600 dark:text-slate-300">
						{data.resumen.length}
						{data.tipo === 'juez'
							? data.resumen.length === 1
								? 'funcionario'
								: 'funcionarios'
							: data.resumen.length === 1
								? 'empleado'
								: 'empleados'}. Elija uno para ver, modificar o agregar sus providencias.
					</p>
					<div class="overflow-x-auto">
						<table class="w-full text-left">
							<thead class="border-b">
								<tr>
									<th class="p-2">Nombre</th>
									<th class="p-2">Juzgado</th>
									<th class="p-2 text-right">Providencias</th>
									<th class="p-2 text-right">Cuentan</th>
									<th class="p-2 text-right">Puntaje</th>
									<th class="p-2 text-right">Pendientes</th>
								</tr>
							</thead>
							<tbody>
								{#each data.resumen as r (r.clave)}
									<tr class="border-b">
										<td class="p-2"><a href={enlace({ funcionario: r.clave })} class="text-sky-800 underline dark:text-sky-300">{r.nombre}</a></td>
										<td class="p-2 text-sm">{r.juzgados.join('; ')}</td>
										<td class="p-2 text-right">{r.filas}</td>
										<td class="p-2 text-right">{r.cuentan}</td>
										<td class="p-2 text-right">{promedio(r.suma, r.cuentan)}</td>
										<td class="p-2 text-right">{r.pendientes || ''}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{:else if data.total}
					<p class="text-slate-600 dark:text-slate-300">Nadie coincide con la búsqueda.</p>
				{:else}
					<p class="text-slate-600 dark:text-slate-300">
						Todavía no hay control de calidad de {data.anio}. Cargue el Excel abajo o agregue las providencias una por una.
					</p>
				{/if}

				{#if data.puedeEditar}
					<details class="rounded-md border p-4" open={form != null && 'errorFila' in form && !form.id}>
						<summary class="cursor-pointer text-lg font-semibold">Agregar una providencia de otra persona</summary>
						<div class="mt-3">{@render formularioFila(null, 'nueva')}</div>
					</details>
				{/if}
			</section>
		{/if}

		{#if data.puedeEditar}
			<section class="space-y-3 border-t pt-6">
				<h3 class="text-xl font-semibold">Cargar el Excel del control de calidad</h3>
				<p class="text-slate-600 dark:text-slate-300">
					Para pasar al sistema el Excel que se venía llevando. Se leen la hoja de jueces, las hojas aparte con providencias de otros juzgados y
					la de empleados. Lo que haya en el sistema de ese año se cambia por lo del archivo.
				</p>
				<form method="POST" action="?/importar" enctype="multipart/form-data" class="flex flex-wrap items-end gap-3" use:enhance={conEspera}>
					<div class="space-y-1.5">
						<Label class="text-base" for="anio-importar">Año</Label>
						<Input class="h-11 w-28 text-base" id="anio-importar" name="anio" type="number" min="2000" max="2100" required value={data.anio} />
					</div>
					<div class="space-y-1.5">
						<Label class="text-base" for="archivo">Archivo</Label>
						<input id="archivo" type="file" name="archivo" accept=".xlsx,.xls" required class="block max-w-full text-base" />
					</div>
					{#if form && 'pedirReemplazo' in form && form.pedirReemplazo}
						<label class="flex items-center gap-2 py-2">
							<input type="checkbox" name="reemplazar" value="si" class="size-5" />
							Reemplazar lo que hay de ese año
						</label>
					{/if}
					<Button type="submit" class="h-11 text-base" disabled={enviando}>{enviando ? 'Cargando...' : 'Cargar el archivo'}</Button>
				</form>
				{#if form && 'errorImportar' in form && form.errorImportar}
					<p class="font-medium text-red-700 dark:text-red-300" role="alert">{form.errorImportar}</p>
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
