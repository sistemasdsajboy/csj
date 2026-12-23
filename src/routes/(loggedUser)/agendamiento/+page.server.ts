import { claveFecha } from '$lib/core/calificaciones/integral/agenda';
import { fechaLarga } from '$lib/core/calificaciones/integral/redaccion';
import { calificacionesDeLaAgenda, esClaveFecha } from '$lib/server/agenda/cargar';
import type { PageServerLoad } from './$types';

/**
 * Agendamiento del despacho 1: las fechas de sesión de Sala que tienen calificaciones y, para
 * la fecha elegida, las filas de la agenda (las mismas que salen en el Word). Sin fecha en la
 * dirección se muestra la próxima sesión o, si no hay, la más reciente.
 */
export const load = (async ({ url }) => {
	const todas = await calificacionesDeLaAgenda();

	const porFecha = new Map<string, number>();
	for (const c of todas) if (c.fecha) porFecha.set(c.fecha, (porFecha.get(c.fecha) ?? 0) + 1);
	const claves = [...porFecha.keys()].sort().reverse();
	const fechas = claves.map((clave) => ({
		clave,
		texto: fechaLarga(new Date(`${clave}T00:00:00Z`)),
		cantidad: porFecha.get(clave)!,
	}));

	const pedida = url.searchParams.get('fecha');
	const hoy = claveFecha(new Date());
	const proxima = [...claves].reverse().find((c) => c >= hoy);
	const fecha = esClaveFecha(pedida) && porFecha.has(pedida) ? pedida : (proxima ?? claves[0] ?? null);

	const filas = todas
		.filter((c) => fecha && c.fecha === fecha)
		.sort((a, b) => a.fila.nombre.localeCompare(b.fila.nombre, 'es'))
		.map((c) => ({ id: c.id, estado: c.estado, ...c.fila }));

	// Las del periodo más reciente que están en revisión y aún no tienen fecha de la sala: no
	// salen en ninguna agenda. Las de años anteriores no se listan (son muchas y ya no se agendan).
	const enRevision = todas.filter((c) => c.estado === 'revision');
	const periodoSinFecha = enRevision.length ? Math.max(...enRevision.map((c) => c.periodo)) : null;
	const sinFecha = enRevision
		.filter((c) => !c.fecha && c.periodo === periodoSinFecha)
		.sort((a, b) => a.fila.nombre.localeCompare(b.fila.nombre, 'es'))
		.map((c) => ({ id: c.id, nombre: c.fila.nombre, periodo: c.periodo }));

	return {
		fechas,
		fecha,
		fechaTexto: fecha ? fechaLarga(new Date(`${fecha}T00:00:00Z`)) : null,
		filas,
		sinFecha,
		periodoSinFecha,
	};
}) satisfies PageServerLoad;
