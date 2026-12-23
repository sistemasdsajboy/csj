import { ENCABEZADO_CUADRO, filasCuadro } from '$lib/core/calificaciones/integral/cuadro-sala';
import { fechaLarga } from '$lib/core/calificaciones/integral/redaccion';
import { calificacionesDeLaAgenda, esClaveFecha } from '$lib/server/agenda/cargar';
import { disposicionArchivo } from '$lib/server/formato-integral/generar';
import { error } from '@sveltejs/kit';
import * as XLSX from 'xlsx';
import type { RequestHandler } from './$types';

/**
 * Descarga en Excel el cuadro de datos para la calificación de la sesión de Sala
 * (`?fecha=2026-12-22`), con las columnas del cuadro de la consejera y lo último guardado.
 */
export const GET: RequestHandler = async ({ url }) => {
	const fecha = url.searchParams.get('fecha');
	if (!esClaveFecha(fecha)) error(400, 'Elija la fecha de la sesión.');

	const delaSala = (await calificacionesDeLaAgenda())
		.filter((c) => c.fecha === fecha && c.fechaSala)
		.sort((a, b) => a.fila.nombre.localeCompare(b.fila.nombre, 'es'));
	if (!delaSala.length) error(404, 'No hay calificaciones con esa fecha de la sala.');

	const filas = filasCuadro(
		delaSala.map((c) => ({
			fechaSala: c.fechaSala!,
			nombre: c.funcionario,
			agenda: c.fila.izquierda,
			juzgados: c.juzgados,
			integral: c.integral,
		}))
	);
	// La fecha como número de Excel (días desde 1899-12-30), para que no la corra la zona horaria del servidor.
	const serial = (d: Date) => (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(1899, 11, 30)) / 86_400_000;
	const hoja = XLSX.utils.aoa_to_sheet([[...ENCABEZADO_CUADRO], ...filas.map(([fechaSala, ...resto]) => [serial(fechaSala), ...resto])]);
	for (let fila = 1; fila <= filas.length; fila++) hoja[XLSX.utils.encode_cell({ r: fila, c: 0 })].z = 'dd/mm/yyyy';
	hoja['!cols'] = [{ wch: 11 }, { wch: 7 }, { wch: 38 }, { wch: 12 }, { wch: 9 }, { wch: 11 }, { wch: 45 }, { wch: 90 }];
	const libro = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(libro, hoja, 'Hoja1');
	const archivo: Buffer = XLSX.write(libro, { type: 'buffer', bookType: 'xlsx' });

	const nombre = `Datos para calificacion ${fechaLarga(new Date(`${fecha}T00:00:00Z`))}.xlsx`;
	return new Response(new Uint8Array(archivo), {
		headers: {
			'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
			'content-disposition': disposicionArchivo(nombre),
			'cache-control': 'private, no-store',
		},
	});
};
