import { COLUMNAS_CONTROL_CALIDAD } from '$lib/core/calificaciones/integral/control-calidad';
import { filasDelPeriodo } from '$lib/server/control-calidad/registro';
import { formatoFecha, libroComoArchivo, respuestaExcel, serialExcel } from '$lib/server/control-calidad/excel';
import { disposicionArchivo } from '$lib/server/formato-integral/generar';
import { error } from '@sveltejs/kit';
import * as XLSX from 'xlsx';
import type { RequestHandler } from './$types';

/**
 * Descarga el control de calidad de un año (`?anio=2025`) en Excel, con las hojas y columnas del
 * Excel de la consejera: sirve de respaldo y para seguir trabajándolo por fuera si hace falta.
 */
export const GET: RequestHandler = async ({ url }) => {
	const anio = Number(url.searchParams.get('anio'));
	if (!Number.isInteger(anio) || anio < 2000 || anio > 2100) error(400, 'Elija el año.');
	const filas = await filasDelPeriodo(anio);
	if (!filas.length) error(404, `No hay control de calidad de ${anio} en el sistema.`);

	const libro = XLSX.utils.book_new();
	const iFecha = COLUMNAS_CONTROL_CALIDAD.findIndex(([c]) => c === 'fechaProvidencia');
	for (const [tipo, nombreHoja] of [
		['juez', 'CALIDAD JUECES'],
		['empleado', 'CALIDAD EMPLEADOS'],
	] as const) {
		const deTipo = filas.filter((f) => f.tipo === tipo);
		if (!deTipo.length) continue;
		const datos = deTipo.map((f) =>
			COLUMNAS_CONTROL_CALIDAD.map(([campo]) => {
				if (campo === 'fechaProvidencia') return f.fechaProvidencia ? serialExcel(f.fechaProvidencia) : f.fechaTexto;
				if (campo === 'puntaje') return f.puntaje ?? f.puntajeTexto;
				return f[campo];
			})
		);
		const hoja = XLSX.utils.aoa_to_sheet([COLUMNAS_CONTROL_CALIDAD.map(([, titulo]) => titulo), ...datos]);
		formatoFecha(hoja, iFecha);
		hoja['!cols'] = COLUMNAS_CONTROL_CALIDAD.map(([c]) => ({ wch: c === 'funcionario' || c === 'juzgado' || c === 'observacion' ? 35 : 14 }));
		XLSX.utils.book_append_sheet(libro, hoja, nombreHoja);
	}
	return respuestaExcel(libroComoArchivo(libro), disposicionArchivo(`CONTROL CALIDAD ${anio}.xlsx`));
};
