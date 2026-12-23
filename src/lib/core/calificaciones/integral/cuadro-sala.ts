import type { CalificacionIntegral } from '@prisma/client';
import { notaCalidad, puntajeOrganizacion } from './integral';
import { comoTitulo } from './redaccion';

/**
 * Cuadro de datos para la calificación de una sesión de Sala del despacho 1, como el Excel
 * "Datos para calificacion" de la consejera: una fila por funcionario (o por cada juzgado, si
 * trabajó en varios), con la calidad, la organización del trabajo y el texto de la agenda.
 */

export const ENCABEZADO_CUADRO = [
	'SALA',
	'VISITA',
	'FORMULARIOS CALIDAD',
	'FORMULARIOS CALIDAD',
	'PUNTAJE',
	'ORG TRABAJO\nPUNTAJE',
	'OBSERVACION 1',
	'OBSERVACION 2',
] as const;

export type EntradaCuadro = {
	fechaSala: Date;
	nombre: string;
	/** El texto de la agenda (columna izquierda), que en su cuadro es la observación 2. */
	agenda: string;
	/** Los juzgados calificados; con más de uno, calidad y organización van por juzgado. */
	juzgados: { despachoId: string; nombre: string }[];
	integral: Pick<
		CalificacionIntegral,
		'calidadFormularios' | 'calidadSuma' | 'organizacionOpcion' | 'organizacionPuntaje' | 'juzgados'
	> | null;
};

export type FilaCuadro = [Date, number, string, number | null, number | null, number | null, string, string];

/** Lo que dejó de hacer, como lo anota la consejera, según el texto de organización elegido. */
const OBSERVACION_ORGANIZACION: Record<string, string> = {
	sinArl: 'No participó en las actividades de la ARL',
	sinEscuela: 'No participó en las actividades de la EJRLB',
	sinAmbos: 'No participó en las actividades de la ARL ni de la EJRLB',
};

const dosDecimales = (x: number | null) => (x == null ? null : Math.round(x * 100) / 100);

/** Las filas del cuadro, en el orden recibido (alfabético, como la agenda); la visita numera a cada funcionario. */
export function filasCuadro(entradas: EntradaCuadro[]): FilaCuadro[] {
	const filas: FilaCuadro[] = [];
	entradas.forEach((e, n) => {
		const varios = e.juzgados.length > 1;
		const partes = varios
			? e.juzgados.map((j) => ({ juzgado: j.nombre, datos: e.integral?.juzgados.find((x) => x.despachoId === j.despachoId) ?? null }))
			: [{ juzgado: null, datos: e.integral }];
		partes.forEach((parte, i) => {
			const d = parte.datos;
			const observacion = [parte.juzgado ? comoTitulo(parte.juzgado) : '', OBSERVACION_ORGANIZACION[d?.organizacionOpcion ?? ''] ?? '']
				.filter(Boolean)
				.join('. ');
			filas.push([
				e.fechaSala,
				n + 1,
				e.nombre,
				d?.calidadFormularios ?? null,
				dosDecimales(notaCalidad(d?.calidadFormularios, d?.calidadSuma)),
				puntajeOrganizacion(d?.organizacionOpcion, d?.organizacionPuntaje),
				observacion,
				i === 0 ? e.agenda.trim() : '',
			]);
		});
	});
	return filas;
}
