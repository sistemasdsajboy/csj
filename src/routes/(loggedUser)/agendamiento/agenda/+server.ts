import { fechaLarga } from '$lib/core/calificaciones/integral/redaccion';
import { calificacionesDeLaAgenda, esClaveFecha } from '$lib/server/agenda/cargar';
import { generarAgenda } from '$lib/server/agenda/generar';
import { disposicionArchivo } from '$lib/server/formato-integral/generar';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/**
 * Descarga en Word la agenda de la sesión de Sala del despacho 1 (`?fecha=2026-11-19`): una
 * fila por calificación con esa fecha de la sala, en orden alfabético, con lo último guardado.
 */
export const GET: RequestHandler = async ({ url }) => {
	const fecha = url.searchParams.get('fecha');
	if (!esClaveFecha(fecha)) error(400, 'Elija la fecha de la sesión.');

	const filas = (await calificacionesDeLaAgenda())
		.filter((c) => c.fecha === fecha)
		.map((c) => c.fila)
		.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
	if (!filas.length) error(404, 'No hay calificaciones con esa fecha de la sala.');

	const archivo = generarAgenda(filas);
	const nombre = `Agenda sesion ${fechaLarga(new Date(`${fecha}T00:00:00Z`))}.docx`;
	return new Response(new Uint8Array(archivo), {
		headers: {
			'content-type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
			'content-disposition': disposicionArchivo(nombre),
			'cache-control': 'private, no-store',
		},
	});
};
