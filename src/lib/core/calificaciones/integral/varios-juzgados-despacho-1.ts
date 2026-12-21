import type { CalificacionIntegral, Genero, MotivacionEditada } from '@prisma/client';
import { eficienciaDelJuzgadoDespacho1, plantillaDe, type PlantillaElegida } from './eficiencia-despacho-1';
import { esOpcionOrganizacion, notaCalidad, puntajeOrganizacion } from './integral';
import { motivacionCalidadDespacho1, motivacionOrganizacionDespacho1 } from './motivacion-despacho-1';
import type { DespachoEficiencia } from './motivacion-eficiencia';
import { cifra, enLetras, fechaCorta, nombreDespacho, palabras } from './redaccion';

/**
 * Despacho 1, cuando el funcionario trabajó en varios juzgados durante el periodo: el
 * artículo 5 del Acuerdo PSAA16-10618 dice que la calificación "se hará en forma
 * proporcional al lapso laborado en cada uno de ellos". Cada juzgado tiene su calidad
 * (sus formularios), su organización del trabajo (su visita) y su eficiencia, y los
 * tres factores se ponderan por los días laborados en cada uno, como en el modelo de
 * dos despachos de la consejera ponente. Publicaciones va una sola vez.
 */

/** Los juzgados que se califican: los que tienen días laborados (sin ninguno, todos). */
export const juzgadosCalificados = (despachos: DespachoEficiencia[]) => {
	const conDias = despachos.filter((d) => d.diasLaborados > 0);
	return conDias.length ? conDias : despachos;
};

/** Despacho 1 con más de un juzgado calificado: calidad y organización van por juzgado. */
export const conVariosJuzgados = (e: { redaccion: string | null; eficiencia: { despachos: DespachoEficiencia[] } }) =>
	e.redaccion === 'despacho1' && juzgadosCalificados(e.eficiencia.despachos).length > 1;

/** Lo que se digita por juzgado: calidad, organización y el formulario de organización del trabajo. */
export type DatosJuzgado = {
	calidadFormularios: number | null;
	calidadSuma: number | null;
	calidadArticulo29: boolean;
	organizacionOpcion: string | null;
	organizacionPuntaje: number | null;
	organizacionFechaVisita: Date | null;
	circuito: string | null;
	formularioOrganizacion: MotivacionEditada | null;
};

/**
 * Lo digitado para un juzgado: con varios juzgados, lo de ese juzgado; con uno solo,
 * los campos generales de la calificación integral (los de siempre).
 */
export function datosDelJuzgado(
	integral: CalificacionIntegral | null | undefined,
	despachoId: string | undefined,
	varios: boolean
): DatosJuzgado {
	const j = varios ? integral?.juzgados?.find((x) => x.despachoId === despachoId) : integral;
	return {
		calidadFormularios: j?.calidadFormularios ?? null,
		calidadSuma: j?.calidadSuma ?? null,
		calidadArticulo29: !!j?.calidadArticulo29,
		organizacionOpcion: esOpcionOrganizacion(j?.organizacionOpcion) ? j.organizacionOpcion : null,
		organizacionPuntaje: j?.organizacionPuntaje ?? null,
		organizacionFechaVisita: j?.organizacionFechaVisita ?? null,
		circuito: j?.circuito ?? null,
		formularioOrganizacion: j?.formularioOrganizacion ?? null,
	};
}

/** Promedio ponderado por días laborados (como `calcularPonderada`); null si falta algún valor. */
export function ponderarPorDias(valores: { valor: number | null; dias: number }[]): number | null {
	if (!valores.length || valores.some((v) => v.valor == null)) return null;
	const dias = valores.reduce((s, v) => s + v.dias, 0);
	if (!(dias > 0)) return null;
	return valores.reduce((s, v) => s + (v.valor! / dias) * v.dias, 0);
}

/** Calidad y organización de cada juzgado y las ponderadas. */
export function factoresPorJuzgado(e: { integral: CalificacionIntegral | null; eficiencia: { despachos: DespachoEficiencia[] } }) {
	const juzgados = juzgadosCalificados(e.eficiencia.despachos).map((d) => {
		const j = datosDelJuzgado(e.integral, d.despachoId, true);
		return {
			despacho: d,
			datos: j,
			calidad: notaCalidad(j.calidadFormularios, j.calidadSuma),
			organizacion: puntajeOrganizacion(j.organizacionOpcion, j.organizacionPuntaje),
		};
	});
	return {
		juzgados,
		calidad: ponderarPorDias(juzgados.map((j) => ({ valor: j.calidad, dias: j.despacho.diasLaborados }))),
		organizacion: ponderarPorDias(juzgados.map((j) => ({ valor: j.organizacion, dias: j.despacho.diasLaborados }))),
	};
}

const pendiente = (que: string) => `[Pendiente: ${que}]`;

/** "Juzgado A del 01/01/2023 al 31/08/2023 y en el Juzgado B del 01/09/2023 al 31/12/2023". */
function listaDeJuzgados(despachos: DespachoEficiencia[]) {
	const uno = (d: DespachoEficiencia) => `${nombreDespacho(d.nombre)} del ${fechaCorta(d.desde)} al ${fechaCorta(d.hasta)}`;
	const resto = despachos.slice(1).map((d) => `en el ${uno(d)}`);
	const ultimo = resto.pop();
	return [uno(despachos[0]), ...resto].join(', ') + (ultimo ? ` y ${ultimo}` : '');
}

/**
 * "Total días laborables: 227. Días totales laborados: 135; Días laborables en el Juzgado A: 153;
 * días laborables en el Juzgado B: 74. Días laborados en el Juzgado A: 61 – días laborados en el
 * Juzgado B: 74. Puntaje ponderado Juzgado A: 39,20 / 135 * 61 = 17,71. ... TOTAL FACTOR ...: 33,23."
 */
function lineaPonderada(
	juzgados: { despacho: DespachoEficiencia; valor: number | null }[],
	total: number | null,
	nombreTotal: string,
	falta: string
): string {
	const despachos = juzgados.map((j) => j.despacho);
	const laborables = Math.max(...despachos.map((d) => d.diasHabilesDespacho));
	const laborados = despachos.reduce((s, d) => s + d.diasLaborados, 0);
	const nombre = (d: DespachoEficiencia) => nombreDespacho(d.nombre);
	const dias =
		`Total días laborables: ${laborables}. Días totales laborados: ${laborados}; ` +
		despachos.map((d, n) => `${n ? 'd' : 'D'}ías laborables en el ${nombre(d)}: ${d.diasLaborables}`).join('; ') +
		'. ' +
		despachos.map((d, n) => `${n ? 'd' : 'D'}ías laborados en el ${nombre(d)}: ${d.diasLaborados}`).join(' – ') +
		'.';
	if (total == null) return `${dias} ${pendiente(falta)}`;
	const partes = juzgados.map(
		(j) =>
			`Puntaje ponderado ${nombre(j.despacho)}: ${cifra(j.valor!)} / ${laborados} * ${j.despacho.diasLaborados} = ` +
			`${cifra((Math.round(j.valor! * 100) / 100 / laborados) * j.despacho.diasLaborados)}.`
	);
	return `${dias} ${partes.join(' ')} TOTAL FACTOR ${nombreTotal}: ${cifra(total)}.`;
}

/**
 * La motivación de calidad, organización y eficiencia con varios juzgados, al pie del modelo
 * de dos despachos: la situación administrativa, un bloque por juzgado (calidad, organización
 * y eficiencia) y los puntajes ponderados de los tres factores. Publicaciones va aparte.
 */
export function motivacionVariosJuzgadosDespacho1(d: {
	genero: Genero | null;
	integral: CalificacionIntegral | null;
	/** Los juzgados con las descripciones de los días descontados ya aplicadas. */
	despachos: DespachoEficiencia[];
	ponderada: number;
	elegidas?: PlantillaElegida[] | null;
}): string[] {
	const p = palabras(d.genero);
	const f = factoresPorJuzgado({ integral: d.integral, eficiencia: { despachos: d.despachos } });
	const despachos = f.juzgados.map((j) => j.despacho);
	const out: string[] = [
		`Durante el período a evaluar ${p.el} ${p.funcionario} se desempeñó en propiedad, por traslado, en ${enLetras(despachos.length)} ` +
			`despachos judiciales: ${listaDeJuzgados(despachos)}.`,
	];
	for (const j of f.juzgados) {
		const x = j.despacho;
		out.push(`${x.nombre}:`, `Período ${fechaCorta(x.desde)} - ${fechaCorta(x.hasta)}`, 'FACTOR CALIDAD');
		out.push(
			...(j.datos.calidadFormularios
				? motivacionCalidadDespacho1({
						genero: d.genero,
						formularios: j.datos.calidadFormularios,
						articulo29: j.datos.calidadArticulo29,
						sinCuadroAnexo: plantillaDe(x, d.elegidas) === 'ejecucionPenas',
					})
				: [pendiente('digitar el número de formularios del factor calidad de este juzgado.')])
		);
		out.push('FACTOR ORGANIZACIÓN DEL TRABAJO');
		out.push(
			...(j.datos.organizacionOpcion
				? motivacionOrganizacionDespacho1({ opcion: j.datos.organizacionOpcion })
				: [pendiente('elegir el puntaje de organización del trabajo de este juzgado.')])
		);
		out.push('FACTOR EFICIENCIA O RENDIMIENTO', ...eficienciaDelJuzgadoDespacho1({ genero: d.genero, despacho: x, elegidas: d.elegidas }));
	}
	const con = (valor: (j: (typeof f.juzgados)[number]) => number | null) =>
		f.juzgados.map((j) => ({ despacho: j.despacho, valor: valor(j) }));
	const titulo = (factor: string, v: number | null) => `PUNTAJE PONDERADO FACTOR ${factor}: ${v == null ? 'pendiente' : cifra(v)}`;
	out.push(
		'PUNTAJE PONDERADO FACTORES:',
		titulo('EFICIENCIA', d.ponderada),
		lineaPonderada(
			con((j) => j.despacho.total),
			d.ponderada,
			'EFICIENCIA O RENDIMIENTO',
			''
		),
		titulo('CALIDAD', f.calidad),
		lineaPonderada(
			con((j) => j.calidad),
			f.calidad,
			'CALIDAD',
			'falta el factor calidad de algún juzgado.'
		),
		titulo('ORGANIZACIÓN DEL TRABAJO', f.organizacion),
		lineaPonderada(
			con((j) => j.organizacion),
			f.organizacion,
			'ORGANIZACIÓN DEL TRABAJO',
			'falta el factor organización del trabajo de algún juzgado.'
		)
	);
	return out;
}
