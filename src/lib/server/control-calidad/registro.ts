import {
	calidadPropuesta,
	leerFilasControlCalidad,
	lecturaDeFilas,
	periodoDeFilas,
	providenciasDe,
	type FilaControlCalidad,
	type JuzgadoCalificado,
} from '$lib/core/calificaciones/integral/control-calidad';
import { db } from '$lib/server/db-client';
import type { ProvidenciaCalidad } from '@prisma/client';
import xlsx from 'node-xlsx';

/** El archivo de control de calidad de un año pesa menos de 1 MB; se deja margen. */
export const TAMANO_MAXIMO_CONTROL_CALIDAD = 8 * 1024 * 1024;

/** Las filas del Excel del control de calidad y el año de la mayoría de sus providencias. */
export function leerArchivoControlCalidad(contenido: ArrayBuffer) {
	const hojas = xlsx.parse(contenido, { cellDates: true }) as { name: string; data: unknown[][] }[];
	const filas = leerFilasControlCalidad(hojas);
	if (!filas) return null;
	return { filas, periodo: periodoDeFilas(filas.filter((f) => f.tipo === 'juez' && f.puntaje != null)) ?? periodoDeFilas(filas) };
}

/** Los años que tienen control de calidad en el sistema, con cuántas filas de jueces y de empleados. */
export async function periodosConControl() {
	const grupos = await db.providenciaCalidad.groupBy({ by: ['periodo', 'tipo'], _count: { _all: true } });
	const porPeriodo = new Map<number, { periodo: number; jueces: number; empleados: number }>();
	for (const g of grupos) {
		const p = porPeriodo.get(g.periodo) ?? { periodo: g.periodo, jueces: 0, empleados: 0 };
		if (g.tipo === 'juez') p.jueces = g._count._all;
		else p.empleados = g._count._all;
		porPeriodo.set(g.periodo, p);
	}
	return [...porPeriodo.values()].sort((a, b) => b.periodo - a.periodo);
}

export const filasDelPeriodo = (periodo: number, tipo?: 'juez' | 'empleado') =>
	db.providenciaCalidad.findMany({ where: { periodo, ...(tipo ? { tipo } : {}) }, orderBy: { orden: 'asc' } });

/**
 * Carga el Excel de un año: reemplaza todo lo de ese año por las filas del archivo, en una sola
 * operación (si algo falla, queda lo que había).
 */
export async function importarControlCalidad(periodo: number, filas: FilaControlCalidad[], usuario: string) {
	const datos = filas.map((f, orden) => ({ ...f, periodo, orden, actualizadoPor: usuario }));
	const [borradas, creadas] = await db.$transaction([
		db.providenciaCalidad.deleteMany({ where: { periodo } }),
		db.providenciaCalidad.createMany({ data: datos }),
	]);
	return { borradas: borradas.count, creadas: creadas.count };
}

/** Lo que cuenta del control de calidad de un año, con cada fila del sistema. */
export async function lecturaDelPeriodo(periodo: number) {
	return lecturaDeFilas((await filasDelPeriodo(periodo, 'juez')) as (ProvidenciaCalidad & FilaControlCalidad)[]);
}

export type LecturasPorPeriodo = Map<number, Awaited<ReturnType<typeof lecturaDelPeriodo>>>;

/**
 * El factor calidad que da el control de calidad del sistema a una calificación: las providencias
 * del funcionario en el año calificado, repartidas por sus juzgados. `lecturas` guarda lo leído de
 * cada año, para no volver a leerlo en la misma petición.
 */
export async function calidadDesdeControl(
	c: { periodo: number; nombre: string; juzgados: JuzgadoCalificado[] },
	lecturas: LecturasPorPeriodo = new Map()
) {
	if (!lecturas.has(c.periodo)) lecturas.set(c.periodo, await lecturaDelPeriodo(c.periodo));
	const lectura = lecturas.get(c.periodo)!;
	const { providencias, comoAparece } = providenciasDe(lectura.providencias, c.nombre);
	return {
		/** Sin filas ese año: no se ha cargado ni digitado su control de calidad. */
		hayControl: lectura.providencias.length > 0 || lectura.pendientes > 0,
		comoAparece,
		propuesta: calidadPropuesta(providencias, c.juzgados),
	};
}
