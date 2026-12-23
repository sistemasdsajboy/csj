import { seDigitaIntegral } from '$lib/core/calificaciones/integral/documento';
import { claveFecha } from '$lib/core/calificaciones/integral/agenda';
import { conTildes, fechaLarga } from '$lib/core/calificaciones/integral/redaccion';
import { calidadDesdeControl, type LecturasPorPeriodo } from '$lib/server/control-calidad/registro';
import { db } from '$lib/server/db-client';
import type { CalificacionIntegral, FactoresJuzgado } from '@prisma/client';
import { z } from 'zod';
import { NUMERO_DESPACHO_AGENDA } from './cargar';

type Valores = { formularios: number; suma: number };

export type JuzgadoPropuesto = Valores & {
	/** Sin despachoId: los campos de calidad de la calificación (un solo juzgado). */
	despachoId: string | null;
	nombre: string;
	actual: Valores | null;
};

export type FilaCalidad = {
	id: string;
	nombre: string;
	periodo: number;
	estado: string;
	fechaSala: string | null;
	/** Cómo aparece en el archivo, si está escrito distinto. */
	comoAparece: string | null;
	juzgados: JuzgadoPropuesto[];
	avisos: string[];
	/** nuevo: no tiene calidad digitada; igual: ya tiene lo mismo; distinto: tiene otros datos; sinDatos: el archivo no trae nada. */
	situacion: 'nuevo' | 'igual' | 'distinto' | 'sinDatos';
};

const juzgadosCalificados = <T extends { diasLaborados: number }>(cs: T[]) => {
	const conDias = cs.filter((c) => c.diasLaborados > 0);
	return conDias.length ? conDias : cs;
};

const valores = (formularios: number | null | undefined, suma: number | null | undefined): Valores | null =>
	formularios != null && suma != null ? { formularios, suma } : null;

/**
 * Las calificaciones del despacho 1 de una sesión de Sala (las de la agenda de esa fecha), con lo
 * que da para cada una el control de calidad del sistema (pestaña Control de calidad) de su año.
 */
export async function propuestasDeCalidad(fecha: string) {
	const despachos = await db.despachoSeccional.findMany({ where: { numero: NUMERO_DESPACHO_AGENDA }, select: { id: true } });
	const todas = await db.calificacionPeriodo.findMany({
		where: { despachoSeccionalId: { in: despachos.map((d) => d.id) }, estado: { in: ['revision', 'aprobada'] } },
		select: {
			id: true,
			estado: true,
			periodo: true,
			integral: true,
			funcionario: { select: { nombre: true } },
			calificaciones: { select: { diasLaborados: true, despachoId: true, despacho: { select: { nombre: true } } } },
		},
	});
	// Como la agenda: las que tienen esa fecha de la sala en la calificación integral.
	const cps = todas.filter((cp) => cp.integral?.fechaSala && claveFecha(cp.integral.fechaSala) === fecha);

	const lecturas: LecturasPorPeriodo = new Map();
	const filas: FilaCalidad[] = [];
	for (const cp of cps) {
		const juzgados = juzgadosCalificados(cp.calificaciones).map((c) => ({
			despachoId: c.despachoId,
			nombre: conTildes(c.despacho.nombre),
		}));
		const { hayControl, comoAparece, propuesta } = await calidadDesdeControl(
			{ periodo: cp.periodo, nombre: cp.funcionario.nombre, juzgados },
			lecturas
		);
		const varios = juzgados.length > 1;
		const propuestos: JuzgadoPropuesto[] = (propuesta?.juzgados ?? []).map((j) => {
			const guardado = varios ? cp.integral?.juzgados.find((x) => x.despachoId === j.despachoId) : cp.integral;
			return {
				despachoId: varios ? j.despachoId : null,
				nombre: j.nombre,
				formularios: j.formularios,
				suma: j.suma,
				actual: valores(guardado?.calidadFormularios, guardado?.calidadSuma),
			};
		});
		const situacion: FilaCalidad['situacion'] = !propuestos.length
			? 'sinDatos'
			: propuestos.every((j) => !j.actual)
				? 'nuevo'
				: propuestos.every((j) => j.actual && j.actual.formularios === j.formularios && j.actual.suma === j.suma)
					? 'igual'
					: 'distinto';
		filas.push({
			id: cp.id,
			nombre: cp.funcionario.nombre,
			periodo: cp.periodo,
			estado: cp.estado,
			fechaSala: cp.integral?.fechaSala ? fechaLarga(cp.integral.fechaSala) : null,
			comoAparece,
			juzgados: propuestos,
			avisos: !hayControl
				? [`No hay control de calidad del periodo ${cp.periodo} en el sistema. Cárguelo o digítelo en la pestaña Control de calidad.`]
				: propuesta?.avisos.length || propuesta?.juzgados.length
					? (propuesta?.avisos ?? [])
					: ['No aparece en el control de calidad con su nombre, o no tiene providencias que cuenten.'],
			situacion,
		});
	}
	filas.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
	return filas;
}

const entrada = z
	.array(
		z.object({
			id: z.string().regex(/^[0-9a-f]{24}$/),
			juzgados: z
				.array(
					z
						.object({
							despachoId: z
								.string()
								.regex(/^[0-9a-f]{24}$/)
								.nullable(),
							formularios: z.number().int().min(1).max(1000),
							suma: z.number().min(0).max(42000),
						})
						.refine((j) => j.suma / j.formularios <= 42, 'El factor calidad no puede pasar de 42.')
				)
				.min(1)
				.max(20),
		})
	)
	.min(1)
	.max(500);

export const leerSeleccion = (texto: unknown) => {
	try {
		return entrada.safeParse(JSON.parse(String(texto ?? '')));
	} catch {
		return entrada.safeParse(null);
	}
};

const factoresVacios = (despachoId: string): FactoresJuzgado => ({
	despachoId,
	calidadFormularios: null,
	calidadSuma: null,
	calidadArticulo29: null,
	organizacionOpcion: null,
	organizacionPuntaje: null,
	organizacionFechaVisita: null,
	circuito: null,
	formularioOrganizacion: null,
});

/**
 * Guarda el factor calidad elegido en cada calificación. Solo toca la calidad (formularios y
 * suma): lo demás de la calificación integral queda como estaba. Cada calificación se vuelve a
 * comprobar: del despacho 1, en revisión o aprobada, y los juzgados tienen que ser los suyos.
 */
export async function llenarCalidad(seleccion: z.infer<typeof entrada>) {
	const despachos = await db.despachoSeccional.findMany({ where: { numero: NUMERO_DESPACHO_AGENDA }, select: { id: true } });
	const permitidos = new Set(despachos.map((d) => d.id));
	let llenadas = 0;
	const omitidas: string[] = [];
	for (const s of seleccion) {
		const cp = await db.calificacionPeriodo.findFirst({
			where: { id: s.id },
			select: {
				id: true,
				estado: true,
				despachoSeccionalId: true,
				integral: true,
				funcionario: { select: { nombre: true } },
				calificaciones: { select: { diasLaborados: true, despachoId: true } },
			},
		});
		if (!cp || !cp.despachoSeccionalId || !permitidos.has(cp.despachoSeccionalId) || !seDigitaIntegral(cp.estado)) {
			omitidas.push(cp?.funcionario.nombre ?? s.id);
			continue;
		}
		const suyos = new Set(juzgadosCalificados(cp.calificaciones).map((c) => c.despachoId));
		const varios = suyos.size > 1;
		// Con un juzgado, una sola entrada general; con varios, una por cada uno de sus juzgados.
		const validos = varios
			? s.juzgados.every((j) => j.despachoId && suyos.has(j.despachoId))
			: s.juzgados.length === 1 && s.juzgados[0].despachoId === null;
		if (!validos) {
			omitidas.push(cp.funcionario.nombre);
			continue;
		}
		const actual: Partial<CalificacionIntegral> = cp.integral ?? {};
		let nuevo: CalificacionIntegral;
		if (varios) {
			const juzgados = [...(actual.juzgados ?? [])];
			for (const j of s.juzgados) {
				const i = juzgados.findIndex((x) => x.despachoId === j.despachoId);
				const base = i >= 0 ? juzgados[i] : factoresVacios(j.despachoId!);
				const lleno = { ...base, calidadFormularios: j.formularios, calidadSuma: j.suma };
				if (i >= 0) juzgados[i] = lleno;
				else juzgados.push(lleno);
			}
			nuevo = { ...actual, juzgados } as CalificacionIntegral;
		} else {
			nuevo = { ...actual, calidadFormularios: s.juzgados[0].formularios, calidadSuma: s.juzgados[0].suma } as CalificacionIntegral;
		}
		await db.calificacionPeriodo.update({ where: { id: cp.id }, data: { integral: { set: nuevo } } });
		llenadas++;
	}
	return { llenadas, omitidas };
}
