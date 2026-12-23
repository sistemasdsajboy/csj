import { claveFecha, filaAgenda, type EntradaAgenda } from '$lib/core/calificaciones/integral/agenda';
import { conTildes } from '$lib/core/calificaciones/integral/redaccion';
import { db } from '$lib/server/db-client';

/** El despacho seccional cuya agenda se arma: la plantilla es la de su consejera ponente. */
export const NUMERO_DESPACHO_AGENDA = 1;

/**
 * Las calificaciones del despacho 1 que pueden ir a la agenda de una sesión de Sala: en
 * revisión o aprobadas (las mismas en que se digita la calificación integral), con la fecha
 * de la sala que se digitó en la calificación integral (sin ella, `fecha` es null).
 */
export async function calificacionesDeLaAgenda() {
	const despachos = await db.despachoSeccional.findMany({ where: { numero: NUMERO_DESPACHO_AGENDA }, select: { id: true } });
	const cps = await db.calificacionPeriodo.findMany({
		where: { despachoSeccionalId: { in: despachos.map((d) => d.id) }, estado: { in: ['revision', 'aprobada'] } },
		select: {
			id: true,
			estado: true,
			periodo: true,
			integral: true,
			funcionario: { select: { nombre: true, genero: true } },
			despachoSeccional: { select: { numero: true } },
			calificaciones: { select: { diasLaborados: true, despachoId: true, despacho: { select: { nombre: true } } } },
		},
	});
	return cps.map((cp) => {
		// El cargo, si no se ha digitado el cargo en carrera, sale del juzgado en que más días laboró.
		const juzgado = [...cp.calificaciones].sort((a, b) => b.diasLaborados - a.diasLaborados)[0]?.despacho.nombre ?? null;
		const entrada: EntradaAgenda = {
			nombre: cp.funcionario.nombre,
			genero: cp.funcionario.genero,
			periodo: cp.periodo,
			integral: cp.integral,
			juzgado,
			numeroDespacho: cp.despachoSeccional?.numero ?? null,
		};
		const fechaSala = cp.integral?.fechaSala ?? null;
		// Los juzgados calificados: los que tienen días laborados (o todos, si ninguno tiene).
		const conDias = cp.calificaciones.filter((c) => c.diasLaborados > 0);
		const juzgados = (conDias.length ? conDias : cp.calificaciones).map((c) => ({
			despachoId: c.despachoId,
			nombre: conTildes(c.despacho.nombre),
		}));
		return {
			id: cp.id,
			estado: cp.estado,
			periodo: cp.periodo,
			fecha: fechaSala ? claveFecha(fechaSala) : null,
			fechaSala,
			fila: filaAgenda(entrada),
			funcionario: cp.funcionario.nombre,
			juzgados,
			integral: cp.integral,
		};
	});
}

/** "2026-11-19": la fecha que llega en la dirección de la página o de la descarga. */
export const esClaveFecha = (x: string | null): x is string => !!x && /^\d{4}-\d{2}-\d{2}$/.test(x);
