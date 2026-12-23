<script lang="ts">
	import { enhance } from '$app/forms';
	import PageLayout from '$lib/components/custom/page-layout.svelte';
	import { Button, buttonVariants } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { calcularIntegral, MAXIMOS, notaCalidad, puntajeOrganizacion } from '$lib/core/calificaciones/integral/integral';
	import { motivacionesPredeterminadas } from '$lib/core/calificaciones/integral/motivacion';
	import { formularioPredeterminado } from '$lib/core/calificaciones/integral/formulario-organizacion';
	import { motivacionesPredeterminadasDespacho1 } from '$lib/core/calificaciones/integral/motivacion-despacho-1';
	import { cantidad, cifra, fechaCorta } from '$lib/core/calificaciones/integral/redaccion';
	import { ponderarPorDias } from '$lib/core/calificaciones/integral/varios-juzgados-despacho-1';
	import MotivacionEditable from './motivacion-editable.svelte';

	let { data, form } = $props();

	const i = data.integral;
	const s = data.sugerencias as Partial<Record<'iniciales' | 'oficioEscuela', string | null>>;
	const comoFecha = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString().slice(0, 10) : '');
	const prov = (n: number) => i?.provisionalidad?.[n] ?? null;

	// Lo que mueve la nota en vivo mientras se digita.
	let formularios = $state<number | string | null>(i?.calidadFormularios ?? null);
	let suma = $state<number | string | null>(i?.calidadSuma ?? null);
	const d1 = data.redaccion === 'despacho1';
	let opcion = $state<string>(i?.organizacionOpcion ?? (data.redaccion ? '' : 'otro'));
	let articulo29 = $state<boolean>(!!i?.calidadArticulo29);
	let puntajeOtro = $state<number | string | null>(i?.organizacionPuntaje ?? null);
	let publicaciones = $state<string>(i?.publicacionesPuntaje != null ? String(i.publicacionesPuntaje) : '');
	// Lo que además cambia la redacción de los textos predeterminados.
	let genero = $state<string>(data.funcionario.genero ?? '');
	let fechaVisita = $state<string>(comoFecha(i?.organizacionFechaVisita));
	let oficio = $state<string>(i?.oficioEscuela ?? s.oficioEscuela ?? '');
	// Los textos que citan el oficio de la Escuela Judicial: en el despacho 1, todos los puntajes
	// predeterminados (con o sin participación); en el despacho 2, los que no tienen participación.
	const citaOficio = (o: string) => (d1 ? !!o && o !== 'otro' : o === 'sinEscuela' || o === 'sinAmbos');
	let circuito = $state<string>(i?.circuito ?? '');
	// Despacho 1 con varios juzgados: calidad y organización se digitan por juzgado.
	const varios = data.variosJuzgados;
	let porJuzgado = $state(
		data.juzgados.map((j) => ({
			formularios: j.datos.calidadFormularios as number | string | null,
			suma: j.datos.calidadSuma as number | string | null,
			articulo29: j.datos.calidadArticulo29,
			opcion: j.datos.organizacionOpcion ?? '',
			puntajeOtro: j.datos.organizacionPuntaje as number | string | null,
			fechaVisita: comoFecha(j.datos.organizacionFechaVisita),
			circuito: j.datos.circuito ?? '',
		}))
	);
	let guardando = $state(false);
	// Los Word salen con lo guardado: con cambios sin guardar, descargar primero guarda.
	let cambios = $state(false);
	let descargarAlGuardar: string | null = null;
	let formulario: HTMLFormElement | undefined = $state();
	function descargar(e: MouseEvent, url: string) {
		if (!cambios || !data.puedeEditar || !formulario) return;
		e.preventDefault();
		descargarAlGuardar = url;
		formulario.requestSubmit();
	}
	const urlOrganizacion = (despachoId: string) =>
		`/calificacion/${data.calificacion.id}/integral/organizacion?juzgado=${encodeURIComponent(despachoId)}`;

	const numeroONulo = (v: unknown) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
	const enteroONulo = (v: unknown) => {
		const n = numeroONulo(v);
		return n != null && Number.isInteger(n) && n >= 1 ? n : null;
	};
	// Los mismos textos que arma el servidor, con lo que se está digitando, con la redacción del despacho.
	const g = $derived<'femenino' | 'masculino' | null>(genero === 'femenino' || genero === 'masculino' ? genero : null);
	const predeterminadas = $derived.by(() => {
		const comun = {
			genero: g,
			calidadFormularios: enteroONulo(formularios),
			organizacionOpcion: opcion || null,
			oficioEscuela: oficio.trim() || null,
			publicacionesPuntaje: publicaciones === '' ? null : Number(publicaciones),
		};
		return d1
			? motivacionesPredeterminadasDespacho1({ ...comun, calidadArticulo29: articulo29, calidadSinCuadroAnexo: data.calidadSinCuadroAnexo })
			: motivacionesPredeterminadas({
					...comun,
					periodo: data.calificacion.periodo,
					calidadSuma: numeroONulo(suma),
					organizacionFechaVisita: /^\d{4}-\d{2}-\d{2}$/.test(fechaVisita) ? new Date(`${fechaVisita}T00:00:00Z`) : null,
				});
	});
	// Títulos de la sección 4: cada despacho con los suyos.
	const titulo = (n: number, nombre: string) => (d1 ? `Factor ${nombre}` : `${n}. Factor ${nombre}`);
	// Con varios juzgados, calidad y organización de cada uno, ponderadas por los días laborados (artículo 5).
	const calidadJuzgado = (n: number) => notaCalidad(numeroONulo(porJuzgado[n].formularios), numeroONulo(porJuzgado[n].suma));
	const organizacionJuzgado = (n: number) => puntajeOrganizacion(porJuzgado[n].opcion, numeroONulo(porJuzgado[n].puntajeOtro));
	const ponderada = (valor: (n: number) => number | null) =>
		ponderarPorDias(data.juzgados.map((j, n) => ({ valor: valor(n), dias: j.diasLaborados })));
	const vivo = $derived.by(() => {
		const factores = {
			calidad: varios ? ponderada(calidadJuzgado) : notaCalidad(numeroONulo(formularios), numeroONulo(suma)),
			eficiencia: data.factores.eficiencia,
			organizacion: varios ? ponderada(organizacionJuzgado) : puntajeOrganizacion(opcion, numeroONulo(puntajeOtro)),
			publicaciones: publicaciones === '' ? null : Number(publicaciones),
		};
		return { factores, resultado: calcularIntegral(factores) };
	});

	const campo =
		'flex w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';
	const urlFormato = `/calificacion/${data.calificacion.id}/integral/formato`;
	const enRevision = data.calificacion.estado === 'revision';
</script>

{#snippet header()}
	<div>Calificación integral</div>
{/snippet}

{#snippet factor(titulo: string, valor: number | null, maximo: number, decimales = true)}
	<div class="flex flex-col justify-between rounded-lg bg-gray-100 p-3 shadow-sm dark:bg-gray-800">
		<div class="text-base text-slate-700 dark:text-slate-300">{titulo} <span class="text-sm">(hasta {maximo})</span></div>
		{#if valor == null}
			<div class="text-center text-base font-medium text-slate-500">Sin dato</div>
		{:else}
			<div class="text-center text-2xl font-bold">{decimales ? cifra(valor) : cantidad(valor)}</div>
		{/if}
	</div>
{/snippet}

{#snippet formularioOT(
	nombre: string,
	opcionElegida: string,
	guardada: { texto: string; base: string } | null | undefined,
	despachoId: string | undefined
)}
	<div class="space-y-3">
		<MotivacionEditable
			name={nombre}
			etiqueta="Texto del formulario de organización del trabajo"
			ayuda="Va en el formulario de organización del trabajo, que se descarga aparte en Word. Sale según el puntaje elegido y se puede modificar."
			predeterminada={formularioPredeterminado({ genero: g, opcion: opcionElegida || null, oficio: oficio.trim() || null })}
			{guardada}
			vacio={opcionElegida === 'otro'
				? 'Con "Otro", escriba aquí la motivación del formulario.'
				: 'El texto aparece al elegir el puntaje de organización del trabajo.'}
			filas={8}
			clase={`${campo} py-2 font-serif leading-relaxed`}
		/>
		{#if data.puedeDescargar && despachoId}
			<a
				href={urlOrganizacion(despachoId)}
				download
				onclick={(e) => descargar(e, urlOrganizacion(despachoId))}
				class={buttonVariants({ variant: 'outline' })}
			>
				{cambios && data.puedeEditar ? 'Guardar y descargar el formulario de organización' : 'Descargar formulario de organización (Word)'}
			</a>
		{/if}
	</div>
{/snippet}

{#snippet firma(titulo: string, valor: string | null, configurado: boolean)}
	<div class="space-y-1.5">
		<Label class="text-base">{titulo}</Label>
		<div class="py-2 text-base">{valor || 'Sin dato'}</div>
		{#if data.seDigita && !configurado}
			<p class="text-sm text-amber-700 dark:text-amber-300">
				Sin configurar{valor ? ': se conserva lo que ya tenía la calificación' : ''}.
			</p>
		{/if}
	</div>
{/snippet}

{#snippet campoOficio()}
	<div class="space-y-1.5">
		<Label class="text-base" for="oficioEscuela">Oficio de la Escuela Judicial que cita el texto</Label>
		<Input
			class="h-10 text-base"
			id="oficioEscuela"
			name="oficioEscuela"
			bind:value={oficio}
			placeholder={data.oficioConfigurado ?? (d1 ? 'EJO26-73 de 2026' : 'EJO26-73 del 21 de enero de 2026')}
		/>
		{#if data.oficioConfigurado}
			<p class="text-sm text-slate-600 dark:text-slate-400">
				{oficio.trim() && oficio.trim() !== data.oficioConfigurado
					? `Esta calificación cita un oficio distinto al configurado para ${data.calificacion.periodo} (${data.oficioConfigurado}).`
					: `Es el configurado para ${data.calificacion.periodo} en Configuración, Firmas. Solo se cambia aquí si esta calificación cita otro.`}
			</p>
		{:else}
			<p class="text-sm text-amber-700 dark:text-amber-300">
				Sin configurar para {data.calificacion.periodo}. Un administrador lo configura una sola vez en Configuración, Firmas, y desde ahí lo
				toman todas las calificaciones del periodo.
			</p>
		{/if}
	</div>
{/snippet}

<PageLayout {header} username={data.user} backHref={`/calificacion/${data.calificacion.id}`}>
	<div class="container mx-auto max-w-5xl space-y-6 px-4">
		<div class="flex flex-wrap items-center gap-3">
			<div class="grow">
				<div class="text-xl font-bold">{data.funcionario.nombre}</div>
				<div class="text-sm text-slate-600 dark:text-slate-300">
					Periodo {data.calificacion.periodo} · C.C. {data.funcionario.cedula} ·
					{data.despachoSeccional ? data.despachoSeccional.nombre : 'Sin despacho que califica'}
				</div>
			</div>
			<a href={`/calificacion/${data.calificacion.id}`} class={buttonVariants({ variant: 'outline' })}>Calificación de rendimiento</a>
			{#if data.puedeDescargar}
				<a
					href={urlFormato}
					download
					onclick={(e) => descargar(e, urlFormato)}
					class={buttonVariants({ variant: enRevision ? 'outline' : 'default' })}
				>
					{cambios && data.puedeEditar ? 'Guardar y descargar' : enRevision ? 'Descargar borrador (Word)' : 'Descargar formato (Word)'}
				</a>
			{/if}
		</div>
		{#if cambios && data.puedeEditar}
			<p class="-mt-4 text-right text-sm text-amber-700 dark:text-amber-300">
				Hay cambios sin guardar. El Word sale con lo guardado: al descargar, se guardan primero.
			</p>
		{/if}

		{#if form?.error}
			<div
				role="alert"
				class="rounded-md border border-rose-300 bg-rose-50 px-4 py-3 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200"
			>
				<div class="font-medium">No se guardó</div>
				<div class="text-sm">{form.error}</div>
			</div>
		{:else if form?.success}
			<div
				role="status"
				class="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
			>
				{form.mensaje}
			</div>
		{/if}

		<section class="space-y-3">
			<div class="grid grid-cols-2 gap-3 md:grid-cols-6">
				{@render factor('Calidad', vivo.factores.calidad, MAXIMOS.calidad)}
				{@render factor('Eficiencia', vivo.factores.eficiencia, MAXIMOS.eficiencia)}
				{@render factor('Organización', vivo.factores.organizacion, MAXIMOS.organizacion, varios)}
				{@render factor('Publicaciones', vivo.factores.publicaciones, MAXIMOS.publicaciones, false)}
				<div class="col-span-2 flex flex-col justify-between rounded-lg bg-sky-50 p-3 shadow-sm dark:bg-sky-950">
					<div class="text-base text-slate-700 dark:text-slate-300">Calificación integral (sobre 100)</div>
					{#if vivo.resultado.completa}
						<div class="text-center text-3xl font-bold text-sky-800 dark:text-sky-300">
							{vivo.resultado.entero} · {vivo.resultado.categoria}
						</div>
						<div class="text-center text-sm text-slate-600 dark:text-slate-400">Suma sin redondear: {cifra(vivo.resultado.suma)}</div>
					{:else}
						<div class="text-center text-lg font-medium text-slate-500">Faltan factores por digitar</div>
					{/if}
				</div>
			</div>
			<p class="text-sm text-slate-600 dark:text-slate-400">
				La nota cambia mientras escribe. El Word sale con lo último que se guardó. Solo se redondea el total: excelente de 85 a 100, buena
				de 60 a 84 e insatisfactoria de 0 a 59 (artículos 22 y 23 del Acuerdo PSAA16-10618).
			</p>
		</section>

		{#if data.avisos.length}
			<div
				class="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
			>
				<div class="font-medium">Para que el formato quede completo (según lo guardado):</div>
				<ul class="list-disc pl-5 text-sm">
					{#each data.avisos as aviso}
						<li>{aviso}</li>
					{/each}
				</ul>
			</div>
		{/if}

		{#if !data.puedeEditar}
			<div
				class="rounded-md border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
			>
				{data.seDigita
					? 'Solo revisores y administradores digitan estos datos.'
					: 'Los datos de la calificación integral solo se digitan mientras la calificación está en revisión o aprobada.'}
			</div>
		{/if}

		<form
			method="post"
			action="?/guardar"
			bind:this={formulario}
			oninput={() => (cambios = true)}
			onchange={() => (cambios = true)}
			use:enhance={() => {
				guardando = true;
				return async ({ result, update }) => {
					await update({ reset: false });
					guardando = false;
					if (result.type === 'success') {
						cambios = false;
						// Guardado: ahora el Word sale con lo que estaba en pantalla.
						if (descargarAlGuardar) window.location.href = descargarAlGuardar;
					}
					descargarAlGuardar = null;
				};
			}}
		>
			<fieldset disabled={!data.puedeEditar || guardando} class="space-y-8">
				<!-- 1. Información del evaluado -->
				<section class="space-y-4">
					<h2 class="text-lg font-bold">1. Información del evaluado</h2>
					<p class="text-sm text-slate-600 dark:text-slate-400">
						Nombre, cédula y factor eficiencia salen del sistema y no se editan aquí. Si alguno está mal, se corrige en el sistema y se
						vuelve a generar la calificación.
					</p>
					<div class="grid gap-4 md:grid-cols-3">
						<div class="space-y-1.5 md:col-span-2">
							<Label class="text-base" for="palabrasApellidos">Nombre registrado: {data.funcionario.nombre}</Label>
							{#if data.opcionesNombre.length > 1}
								<select
									id="palabrasApellidos"
									name="palabrasApellidos"
									class={`${campo} h-10`}
									value={String(data.funcionario.palabrasApellidos)}
								>
									{#each data.opcionesNombre as o}
										<option value={String(o.palabrasApellidos)} selected={o.palabrasApellidos === data.funcionario.palabrasApellidos}
											>Nombres: {o.nombres}. Apellidos: {o.apellidos}</option
										>
									{/each}
								</select>
								{#if !data.funcionario.nombresGuardados}
									<p class="text-sm text-amber-700 dark:text-amber-300">
										Propuesta: las dos últimas palabras como apellidos. Con apellidos compuestos (por ejemplo, "de la Hoz") elija la forma
										correcta.
									</p>
								{/if}
							{:else}
								<div class="h-9 py-2 text-sm">Apellidos: {data.funcionario.apellidos} · Nombres: {data.funcionario.nombres}</div>
							{/if}
						</div>
						<div class="space-y-1.5">
							<Label class="text-base" for="genero">Género (para la redacción)</Label>
							<select id="genero" name="genero" class={`${campo} h-10`} bind:value={genero}>
								<option value="" selected={!data.funcionario.genero}>Sin definir: el texto sale con "(a)"</option>
								<option value="femenino" selected={data.funcionario.genero === 'femenino'}>Femenino: la doctora, identificada</option>
								<option value="masculino" selected={data.funcionario.genero === 'masculino'}>Masculino: el doctor, identificado</option>
							</select>
						</div>
					</div>

					<div class="grid gap-4 md:grid-cols-3">
						<div class="space-y-1.5">
							<Label class="text-base" for="cargo">Cargo en carrera</Label>
							<Input
								class="h-10 text-base"
								id="cargo"
								name="cargo"
								value={i?.cargoCarrera?.cargo ?? ''}
								placeholder="Juez Administrativo"
							/>
						</div>
						<div class="space-y-1.5">
							<Label class="text-base" for="municipio">Municipio</Label>
							<Input class="h-10 text-base" id="municipio" name="municipio" value={i?.cargoCarrera?.municipio ?? ''} />
						</div>
						<div class="space-y-1.5">
							<Label class="text-base" for="distrito">Distrito</Label>
							<Input class="h-10 text-base" id="distrito" name="distrito" value={i?.cargoCarrera?.distrito ?? ''} />
						</div>
					</div>

					<details class="rounded-md border p-3" open={!!i?.provisionalidad?.length}>
						<summary class="cursor-pointer text-sm font-medium">Cargos en provisionalidad (si los hay)</summary>
						<p class="mt-2 text-sm text-slate-600 dark:text-slate-400">
							Si no tuvo cargos en provisionalidad, deje estos campos vacíos: las filas del formato quedan en blanco.
						</p>
						{#each [1, 2] as n}
							<div class="mt-3 grid gap-4 md:grid-cols-3">
								<div class="space-y-1.5">
									<Label class="text-base" for={`provCargo${n}`}>Cargo {n}</Label>
									<Input class="h-10 text-base" id={`provCargo${n}`} name={`provCargo${n}`} value={prov(n - 1)?.cargo ?? ''} />
								</div>
								<div class="space-y-1.5">
									<Label class="text-base" for={`provMunicipio${n}`}>Municipio</Label>
									<Input class="h-10 text-base" id={`provMunicipio${n}`} name={`provMunicipio${n}`} value={prov(n - 1)?.municipio ?? ''} />
								</div>
								<div class="space-y-1.5">
									<Label class="text-base" for={`provDistrito${n}`}>Distrito</Label>
									<Input class="h-10 text-base" id={`provDistrito${n}`} name={`provDistrito${n}`} value={prov(n - 1)?.distrito ?? ''} />
								</div>
							</div>
						{/each}
					</details>
				</section>

				<!-- 2. Periodo y fecha -->
				<section class="space-y-4">
					<h2 class="text-lg font-bold">2. Periodo y fecha de la calificación</h2>
					<div class="grid gap-4 md:grid-cols-3">
						<div class="space-y-1.5">
							<Label class="text-base" for="periodoDesde">Periodo calificado</Label>
							<div class="grid grid-cols-2 gap-2">
								<Input
									class="h-10 text-base"
									id="periodoDesde"
									name="periodoDesde"
									type="date"
									aria-label="Desde"
									value={comoFecha(i?.periodoDesde ?? new Date(Date.UTC(data.calificacion.periodo, 0, 1)))}
								/>
								<Input
									class="h-10 text-base"
									id="periodoHasta"
									name="periodoHasta"
									type="date"
									aria-label="Hasta"
									value={comoFecha(i?.periodoHasta ?? new Date(Date.UTC(data.calificacion.periodo, 11, 31)))}
								/>
							</div>
							<p class="text-sm text-slate-600 dark:text-slate-400">Desde y hasta. Por defecto, el año completo; se puede ajustar.</p>
						</div>
						<div class="space-y-1.5">
							<Label class="text-base" for="fechaSala">Fecha de la sala (fecha de la calificación)</Label>
							<Input class="h-10 text-base" id="fechaSala" name="fechaSala" type="date" value={comoFecha(i?.fechaSala)} />
							<p class="text-sm text-slate-600 dark:text-slate-400">
								Se repite sola en la notificación (fecha en que se profirió el acto) y al final ("Aprobada en Sesión del ...").
							</p>
						</div>
						{#if !data.calificacion.despachoSeccionalId}
							<div class="space-y-1.5">
								<Label class="text-base" for="despachoSeccionalId">Despacho que califica</Label>
								<select id="despachoSeccionalId" name="despachoSeccionalId" class={`${campo} h-10`}>
									<option value="">Elegir…</option>
									{#each data.despachosSeccionales as d}
										<option value={d.id}>{d.nombre}</option>
									{/each}
								</select>
								<p class="text-sm text-slate-600 dark:text-slate-400">
									Cada despacho tiene su propia redacción de los textos predeterminados. Al guardar, la página los muestra.
								</p>
							</div>
						{/if}
					</div>
				</section>

				<!-- 3. Factores -->
				<section class="space-y-6">
					<h2 class="text-lg font-bold">3. Factores</h2>

					{#if varios}
						<div class="space-y-4">
							<h3 class="text-lg font-semibold">Calidad y organización del trabajo de cada juzgado</h3>
							<p class="text-sm text-slate-600 dark:text-slate-300">
								En el periodo trabajó en {data.juzgados.length} juzgados. Digite la calidad y la organización del trabajo de cada uno. El sistema
								pondera cada factor por los días laborados en cada juzgado (artículo 5 del Acuerdo PSAA16-10618).
							</p>
							{#each data.juzgados as j, n (j.despachoId)}
								{@const id = j.despachoId}
								{@const calidadDe = calidadJuzgado(n)}
								<div class="space-y-4 rounded-lg border p-4">
									<div>
										<div class="text-base font-semibold">{j.nombre}</div>
										<div class="text-sm text-slate-600 dark:text-slate-400">
											Del {fechaCorta(new Date(j.desde))} al {fechaCorta(new Date(j.hasta))}, {j.diasLaborados} días laborados
										</div>
									</div>
									<div class="space-y-3">
										<div class="text-base font-medium">Calidad (hasta 42 puntos)</div>
										<div class="grid gap-4 md:grid-cols-3">
											<div class="space-y-1.5">
												<Label class="text-base" for={`calidadFormularios_${id}`}>Número de formularios</Label>
												<Input
													class="h-10 text-base"
													id={`calidadFormularios_${id}`}
													name={`calidadFormularios_${id}`}
													type="number"
													min="1"
													step="1"
													bind:value={porJuzgado[n].formularios}
												/>
											</div>
											<div class="space-y-1.5">
												<Label class="text-base" for={`calidadSuma_${id}`}>Suma de los puntajes</Label>
												<Input
													class="h-10 text-base"
													id={`calidadSuma_${id}`}
													name={`calidadSuma_${id}`}
													type="number"
													min="0"
													step="any"
													bind:value={porJuzgado[n].suma}
												/>
											</div>
											<div class="space-y-1.5">
												<Label class="text-base">Factor calidad</Label>
												<div class="h-9 py-2 text-sm font-semibold">
													{calidadDe == null ? 'Sin dato' : cifra(calidadDe)}
													{#if calidadDe != null && calidadDe > MAXIMOS.calidad}
														<span class="text-rose-700"> (pasa de 42: revise los datos)</span>
													{/if}
												</div>
											</div>
										</div>
										<label class="flex items-start gap-2 text-sm">
											<input type="checkbox" name={`calidadArticulo29_${id}`} bind:checked={porJuzgado[n].articulo29} class="mt-1" />
											<span>
												Se aplicó el artículo 29 en este juzgado: no se llegó al mínimo de formularios y el Consejo escogió procesos al azar
												para completarlo.
											</span>
										</label>
									</div>
									<div class="space-y-3">
										<div class="text-base font-medium">Organización del trabajo (hasta 12 puntos)</div>
										<div class="grid gap-4 md:grid-cols-3">
											<div class="space-y-1.5">
												<Label class="text-base" for={`organizacionFechaVisita_${id}`}>Fecha de la visita</Label>
												<Input
													class="h-10 text-base"
													id={`organizacionFechaVisita_${id}`}
													name={`organizacionFechaVisita_${id}`}
													type="date"
													bind:value={porJuzgado[n].fechaVisita}
												/>
											</div>
											<div class="space-y-1.5 md:col-span-2">
												<Label class="text-base" for={`organizacionOpcion_${id}`}>Puntaje de organización del trabajo</Label>
												<select
													id={`organizacionOpcion_${id}`}
													name={`organizacionOpcion_${id}`}
													class={`${campo} h-10`}
													bind:value={porJuzgado[n].opcion}
												>
													<option value="">Elegir…</option>
													{#each data.opcionesOrganizacion as o}
														<option value={o.valor} selected={o.valor === porJuzgado[n].opcion}>{o.etiqueta}</option>
													{/each}
												</select>
											</div>
										</div>
										<div class="grid gap-4 md:grid-cols-3">
											{#if porJuzgado[n].opcion === 'otro'}
												<div class="space-y-1.5">
													<Label class="text-base" for={`organizacionPuntaje_${id}`}>Puntaje de organización (0 a 12)</Label>
													<Input
														class="h-10 text-base"
														id={`organizacionPuntaje_${id}`}
														name={`organizacionPuntaje_${id}`}
														type="number"
														min="0"
														max="12"
														step="any"
														bind:value={porJuzgado[n].puntajeOtro}
													/>
												</div>
											{/if}
											<div class="space-y-1.5">
												<Label class="text-base" for={`circuito_${id}`}>Circuito (para el formulario)</Label>
												<Input class="h-10 text-base" id={`circuito_${id}`} name={`circuito_${id}`} bind:value={porJuzgado[n].circuito} />
											</div>
										</div>
										{@render formularioOT(`formularioOrganizacion_${id}`, porJuzgado[n].opcion, j.datos.formularioOrganizacion, id)}
									</div>
								</div>
							{/each}
							<div class="text-sm">
								Ponderado por días laborados: calidad
								<span class="font-semibold">{vivo.factores.calidad == null ? 'sin dato' : cifra(vivo.factores.calidad)}</span>, organización
								del trabajo
								<span class="font-semibold">{vivo.factores.organizacion == null ? 'sin dato' : cifra(vivo.factores.organizacion)}</span>.
							</div>
							{#if porJuzgado.some((x) => citaOficio(x.opcion))}
								{@render campoOficio()}
							{:else}
								<input type="hidden" name="oficioEscuela" value={oficio} />
							{/if}
						</div>
					{:else}
						<div class="space-y-3">
							<h3 class="text-lg font-semibold">Calidad (hasta 42 puntos)</h3>
							<p class="text-sm text-slate-600 dark:text-slate-300">
								Escriba cuántos formularios se evaluaron y la suma de sus puntajes. El sistema divide la suma entre el número de formularios
								(artículo 31).
							</p>
							<div class="grid gap-4 md:grid-cols-3">
								<div class="space-y-1.5">
									<Label class="text-base" for="calidadFormularios">Número de formularios</Label>
									<Input
										class="h-10 text-base"
										id="calidadFormularios"
										name="calidadFormularios"
										type="number"
										min="1"
										step="1"
										bind:value={formularios}
									/>
								</div>
								<div class="space-y-1.5">
									<Label class="text-base" for="calidadSuma">Suma de los puntajes</Label>
									<Input class="h-10 text-base" id="calidadSuma" name="calidadSuma" type="number" min="0" step="any" bind:value={suma} />
								</div>
								<div class="space-y-1.5">
									<Label class="text-base">Factor calidad</Label>
									<div class="h-9 py-2 text-sm font-semibold">
										{vivo.factores.calidad == null ? 'Sin dato' : cifra(vivo.factores.calidad)}
										{#if vivo.factores.calidad != null && vivo.factores.calidad > MAXIMOS.calidad}
											<span class="text-rose-700"> (pasa de 42: revise los datos)</span>
										{/if}
									</div>
								</div>
							</div>
							{#if d1}
								<label class="flex items-start gap-2 text-sm">
									<input type="checkbox" name="calidadArticulo29" bind:checked={articulo29} class="mt-1" />
									<span>
										Se aplicó el artículo 29: al terminar el periodo no había llegado el mínimo de formularios y el Consejo escogió procesos
										al azar para completarlo. Agrega ese párrafo al texto de calidad.
									</span>
								</label>
							{/if}
						</div>
					{/if}

					<div class="space-y-3">
						<h3 class="text-lg font-semibold">Eficiencia o rendimiento (hasta 45 puntos)</h3>
						<div class="text-sm">
							Factor eficiencia: <span class="font-semibold">{cifra(data.factores.eficiencia)}</span>. Sale de la calificación de
							rendimiento; aquí no se digita.
						</div>
						{#if d1 && data.plantillasPorJuzgado.length}
							<div class="space-y-3">
								<div class="text-sm font-medium">Especialidad (redacción del texto de eficiencia)</div>
								<p class="text-sm text-slate-600 dark:text-slate-400">
									Elija el formato que corresponde al juzgado. El sistema propone el que corresponde a sus datos. Las cifras no cambian,
									solo la redacción. El texto de eficiencia se actualiza al guardar.
								</p>
								{#each data.plantillasPorJuzgado as pj (pj.despachoId)}
									<div class="grid gap-2 md:grid-cols-3 md:items-center">
										<Label class="text-base" for={`plantilla_${pj.despachoId}`}>{pj.juzgado}</Label>
										<select id={`plantilla_${pj.despachoId}`} name={`plantilla_${pj.despachoId}`} class={`${campo} h-10 md:col-span-2`}>
											{#each data.opcionesPlantilla as o}
												<option value={o.valor} selected={o.valor === pj.elegida}
													>{o.etiqueta}{o.valor === pj.sugerida ? ' (según sus datos)' : ''}</option
												>
											{/each}
										</select>
									</div>
								{/each}
							</div>
						{/if}
						{#if data.redaccion}
							{@const variosJuzgados = data.descuentosPorJuzgado.length > 1}
							{#if data.descuentosPorJuzgado.some((g) => g.descuentos.length)}
								<div class="space-y-3">
									<div class="text-sm font-medium">Días descontados en la motivación</div>
									<p class="text-sm text-slate-600 dark:text-slate-400">
										Cada novedad completa la frase "Para calcular los días laborados ... se descontaron ...". El sistema propone la
										descripción y se puede modificar. El número de días sale de la novedad y no cambia aquí: si está mal, corrija la novedad
										en la calificación.
										{#if variosJuzgados}
											Como trabajó en varios juzgados en el periodo, cada juzgado tiene sus propios días descontados.
										{/if}
									</p>
									{#each data.descuentosPorJuzgado as grupo, n (n)}
										<div class="space-y-3">
											{#if variosJuzgados}
												<div class="text-sm font-semibold">{grupo.juzgado}</div>
											{/if}
											{#each grupo.descuentos as descuento (descuento.novedadId)}
												<MotivacionEditable
													name={`descuento_${descuento.novedadId}`}
													etiqueta={descuento.prefijo}
													predeterminada={[descuento.descripcion]}
													guardada={(i?.descuentosEditados ?? []).find((x) => x.novedadId === descuento.novedadId)}
													vacio=""
													filas={2}
													clase={`${campo} py-2 font-serif leading-relaxed`}
												/>
											{:else}
												<p class="text-sm italic">Sin días descontados en este juzgado.</p>
											{/each}
										</div>
									{/each}
								</div>
							{:else}
								<p class="text-sm">Días descontados: <span class="italic">sin días descontados.</span></p>
							{/if}
						{/if}
					</div>

					{#if !varios}
						<div class="space-y-3">
							<h3 class="text-lg font-semibold">Organización del trabajo (hasta 12 puntos)</h3>
							{#if data.redaccion}
								<div class="grid gap-4 md:grid-cols-3">
									<div class="space-y-1.5">
										<Label class="text-base" for="organizacionFechaVisita">Fecha de la visita</Label>
										<Input
											class="h-10 text-base"
											id="organizacionFechaVisita"
											name="organizacionFechaVisita"
											type="date"
											bind:value={fechaVisita}
										/>
									</div>
									<div class="space-y-1.5 md:col-span-2">
										<Label class="text-base" for="organizacionOpcion">Puntaje de organización del trabajo</Label>
										<select id="organizacionOpcion" name="organizacionOpcion" class={`${campo} h-10`} bind:value={opcion}>
											<option value="">Elegir…</option>
											{#each data.opcionesOrganizacion as o}
												<option value={o.valor} selected={o.valor === opcion}>{o.etiqueta}</option>
											{/each}
										</select>
										<p class="text-sm text-slate-600 dark:text-slate-400">
											El texto que corresponde a este puntaje aparece en la sección 4, donde se puede modificar.
										</p>
									</div>
								</div>
								{#if citaOficio(opcion)}
									{@render campoOficio()}
								{:else}
									<input type="hidden" name="oficioEscuela" value={oficio} />
								{/if}
							{:else}
								<input type="hidden" name="organizacionOpcion" value="otro" />
							{/if}
							{#if opcion === 'otro'}
								<div class="grid gap-4 md:grid-cols-3">
									<div class="space-y-1.5">
										<Label class="text-base" for="organizacionPuntaje">Puntaje de organización (0 a 12)</Label>
										<Input
											class="h-10 text-base"
											id="organizacionPuntaje"
											name="organizacionPuntaje"
											type="number"
											min="0"
											max="12"
											step="any"
											bind:value={puntajeOtro}
										/>
									</div>
									{#if data.redaccion}
										<p class="self-end text-sm text-slate-600 dark:text-slate-400 md:col-span-2">
											{d1
												? 'El texto de organización es la frase del formato (sección 4); se puede modificar.'
												: 'La motivación de este puntaje se escribe en la sección 4, después del párrafo general de organización.'}
										</p>
									{/if}
								</div>
							{/if}
							{#if d1}
								<div class="space-y-3 pt-2">
									<div class="text-base font-medium">Formulario del factor organización del trabajo</div>
									<div class="grid gap-4 md:grid-cols-3">
										<div class="space-y-1.5">
											<Label class="text-base" for="circuito">Circuito</Label>
											<Input class="h-10 text-base" id="circuito" name="circuito" bind:value={circuito} />
										</div>
									</div>
									{@render formularioOT('formularioOrganizacion', opcion, i?.formularioOrganizacion, data.juzgados[0]?.despachoId)}
								</div>
							{/if}
						</div>
					{/if}

					<div class="space-y-3">
						<h3 class="text-lg font-semibold">Publicaciones (hasta 1 punto)</h3>
						<div class="grid gap-4 md:grid-cols-3">
							<div class="space-y-1.5">
								<Label class="text-base" for="publicacionesPuntaje">Puntaje</Label>
								<select id="publicacionesPuntaje" name="publicacionesPuntaje" class={`${campo} h-10`} bind:value={publicaciones}>
									<option value="">Elegir…</option>
									<option value="0" selected={publicaciones === '0'}>0 puntos: no presentó publicaciones</option>
									<option value="1" selected={publicaciones === '1'}>1 punto: presentó publicación (escriba el texto abajo)</option>
								</select>
							</div>
						</div>
					</div>
				</section>

				<!-- 4. Motivación -->
				<section class="space-y-5">
					<h2 class="text-lg font-bold">4. Motivación de la evaluación</h2>
					{#if data.redaccion}
						<p class="text-sm text-slate-600 dark:text-slate-300">
							{#if varios}
								Como trabajó en varios juzgados, la calidad, la organización del trabajo y la eficiencia de cada juzgado van en un solo
								texto, con la ponderación al final, como en el formato de dos despachos. Lo arma el sistema con lo guardado y se puede
								modificar. Párrafos separados por una línea en blanco.
							{:else}
								Calidad, organización y publicaciones salen con los textos predeterminados del {d1 ? 'despacho 1' : 'despacho 2'} y los datos
								de arriba. Eficiencia la arma el sistema con la calificación de rendimiento{d1 ? ' y la especialidad elegida' : ''}. Todos
								se pueden modificar. Párrafos separados por una línea en blanco.
							{/if}
						</p>
						{#if !varios}
							<MotivacionEditable
								name="calidadMotivacion"
								etiqueta={titulo(1, 'calidad')}
								predeterminada={predeterminadas.calidad}
								guardada={i?.calidadMotivacion}
								vacio={d1
									? 'El texto aparece al digitar el número de formularios.'
									: 'El texto aparece al digitar el número de formularios y la suma de los puntajes.'}
								filas={5}
								clase={`${campo} py-2 font-serif leading-relaxed`}
							/>
							<MotivacionEditable
								name="organizacionMotivacion"
								etiqueta={titulo(2, 'organización del trabajo')}
								ayuda={opcion === 'otro' && !d1
									? 'Con "Otro", escriba después del párrafo general la motivación del puntaje, separada por una línea en blanco.'
									: ''}
								predeterminada={predeterminadas.organizacion}
								guardada={i?.organizacionMotivacion}
								vacio={!d1
									? 'El texto aparece al digitar la fecha de la visita y elegir el puntaje de organización del trabajo.'
									: opcion === 'otro'
										? 'Con "Otro", escriba aquí la motivación de organización del trabajo.'
										: 'El texto aparece al elegir el puntaje de organización del trabajo.'}
								filas={12}
								clase={`${campo} py-2 font-serif leading-relaxed`}
							/>
						{/if}
						<MotivacionEditable
							name="eficienciaMotivacion"
							etiqueta={varios ? 'Situaciones administrativas y factores por juzgado' : titulo(3, 'eficiencia o rendimiento')}
							ayuda={varios
								? 'Sale de la calificación de rendimiento y de lo digitado para cada juzgado. Se actualiza al guardar; si lo modifica a mano, ya no se ajusta solo.'
								: 'Sale de la calificación de rendimiento. Los días descontados y la especialidad de arriba lo cambian al guardar; si lo modifica a mano, ya no se ajusta solo.'}
							predeterminada={data.eficienciaPredeterminada}
							guardada={i?.eficienciaMotivacion}
							vacio="Sin texto de eficiencia."
							filas={varios ? 30 : 16}
							clase={`${campo} py-2 font-serif leading-relaxed`}
						/>
						<MotivacionEditable
							name="publicacionesMotivacion"
							etiqueta={titulo(4, 'publicaciones')}
							predeterminada={predeterminadas.publicaciones}
							guardada={i?.publicacionesMotivacion}
							vacio={publicaciones === '' ? 'Elija arriba el puntaje de publicaciones.' : 'Escriba el texto de la publicación presentada.'}
							filas={3}
							clase={`${campo} py-2 font-serif leading-relaxed`}
						/>
					{:else}
						<div class="space-y-1.5">
							<Label class="text-base" for="motivacionLibre">Motivación completa</Label>
							<textarea
								id="motivacionLibre"
								name="motivacionLibre"
								rows="18"
								class={`${campo} py-2 font-serif`}
								value={i?.motivacionLibre ?? ''}
							></textarea>
							<p class="text-sm text-slate-600 dark:text-slate-400">Un párrafo por bloque: separe los párrafos con una línea en blanco.</p>
						</div>
					{/if}
					<details class="rounded-md border p-3">
						<summary class="cursor-pointer text-sm font-medium">Vista previa de la motivación como sale en el Word (lo guardado)</summary>
						<div class="mt-3 space-y-4 font-serif text-sm leading-relaxed">
							{#each data.motivacion as seccion}
								<div class="space-y-2">
									{#if seccion.titulo}<div class="font-bold">{seccion.titulo}</div>{/if}
									{#each seccion.parrafos as parrafo}
										<p class={`text-justify ${parrafo.startsWith('[Pendiente') ? 'text-amber-700 dark:text-amber-300' : ''}`}>{parrafo}</p>
									{/each}
								</div>
							{/each}
						</div>
					</details>
				</section>

				<!-- 5. Calificador -->
				<section class="space-y-4">
					<h2 class="text-lg font-bold">5. Calificador y firma</h2>
					<div class="grid gap-4 md:grid-cols-3">
						{@render firma('Ponente', data.firmas.ponente, data.firmas.ponenteConfigurado)}
						{@render firma('Presidente', data.firmas.presidente, data.firmas.presidenteConfigurado)}
						{#if d1 || data.firmas.notifica}
							{@render firma('Quien notifica (por correo electrónico)', data.firmas.notifica, data.firmas.notificaConfigurado)}
						{/if}
						<div class="space-y-1.5">
							<Label class="text-base" for="iniciales">Iniciales de quienes proyectaron y revisaron</Label>
							<Input
								class="h-10 text-base"
								id="iniciales"
								name="iniciales"
								value={i?.iniciales ?? s.iniciales ?? ''}
								placeholder="CLRA/HEHR/IKBA/"
							/>
						</div>
					</div>
					<p class="text-sm text-slate-600 dark:text-slate-400">
						{#if data.seDigita}
							El ponente de cada despacho y el presidente se configuran una sola vez en
							{#if data.esAdmin}<a href="/configuracion/firmas" class="underline">Configuración, Firmas</a>{:else}Configuración, Firmas (lo
								hace un administrador){/if}. Al guardar, la calificación toma lo configurado.
						{:else}
							Ponente y presidente quedaron como se guardaron en la calificación.
						{/if}
						Las iniciales van al final del documento, después de la notificación, junto con la fecha de la sala: "CLRA/HEHR/IKBA/ Aprobada en
						Sesión del 13 de noviembre de 2026."
					</p>
					{#if !i && s.iniciales}
						<p class="text-sm text-slate-600 dark:text-slate-400">Las iniciales vienen de la última calificación del mismo despacho.</p>
					{/if}
				</section>

				{#if data.puedeEditar}
					<!-- Siempre a la vista, para no tener que bajar hasta el final a guardar. -->
					<div class="sticky bottom-0 z-10 -mx-4 flex items-center justify-end gap-3 border-t bg-white/95 px-4 py-3 dark:bg-slate-950/95">
						{#if cambios}
							<span class="text-base text-amber-700 dark:text-amber-300">Hay cambios sin guardar</span>
						{/if}
						<Button type="submit" size="lg" class="text-base">{guardando ? 'Guardando…' : 'Guardar'}</Button>
					</div>
				{/if}
			</fieldset>
		</form>
	</div>
</PageLayout>
