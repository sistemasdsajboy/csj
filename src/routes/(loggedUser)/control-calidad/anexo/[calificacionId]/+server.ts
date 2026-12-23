import { conTildes } from '$lib/core/calificaciones/integral/redaccion';
import { calidadDesdeControl } from '$lib/server/control-calidad/registro';
import { formatoFecha, libroComoArchivo, respuestaExcel, serialExcel } from '$lib/server/control-calidad/excel';
import { db } from '$lib/server/db-client';
import { disposicionArchivo } from '$lib/server/formato-integral/generar';
import { error } from '@sveltejs/kit';
import * as XLSX from 'xlsx';
import type { RequestHandler } from './$types';

const ENCABEZADO = [
	'FUNCIONARIO',
	'JUZGADO',
	'NO.',
	'No. PROCESO',
	'CLASE PROCESO',
	'PROVIDENCIA',
	'FECHA PROVIDENCIA',
	'CALIFICADOR / JUZGADO / TRIBUNAL',
	'MAGISTRADO/JUEZ',
	'PUNTAJE',
];

/**
 * El cuadro anexo de la calificación: cada proceso y providencia evaluada con su puntaje, como lo
 * arma la consejera en su Excel (una fila por providencia, numeradas, y debajo la suma dividida por
 * el número de formularios). Con varios juzgados, un bloque por juzgado. Son las mismas
 * providencias con que se llena el factor calidad en Agendamiento.
 */
export const GET: RequestHandler = async ({ params }) => {
	if (!/^[0-9a-f]{24}$/.test(params.calificacionId)) error(404, 'No se encontró la calificación.');
	const cp = await db.calificacionPeriodo.findUnique({
		where: { id: params.calificacionId },
		select: {
			periodo: true,
			funcionario: { select: { nombre: true } },
			calificaciones: { select: { diasLaborados: true, despachoId: true, despacho: { select: { nombre: true } } } },
		},
	});
	if (!cp) error(404, 'No se encontró la calificación.');
	const conDias = cp.calificaciones.filter((c) => c.diasLaborados > 0);
	const juzgados = (conDias.length ? conDias : cp.calificaciones).map((c) => ({ despachoId: c.despachoId, nombre: conTildes(c.despacho.nombre) }));
	const { hayControl, propuesta } = await calidadDesdeControl({ periodo: cp.periodo, nombre: cp.funcionario.nombre, juzgados });
	if (!hayControl) error(404, `No hay control de calidad del periodo ${cp.periodo} en el sistema. Cárguelo en la pestaña Control de calidad.`);
	if (!propuesta?.juzgados.length) error(404, 'Esta persona no tiene providencias que cuenten en el control de calidad de su periodo.');

	const filas: unknown[][] = [ENCABEZADO];
	const formulas: { fila: number; desde: number; hasta: number; n: number; valor: number }[] = [];
	for (const j of propuesta.juzgados) {
		if (filas.length > 1) filas.push([]);
		const desde = filas.length;
		j.providencias.forEach((p, n) => {
			const f = p.fila;
			filas.push([
				f.funcionario,
				f.juzgado,
				n + 1,
				f.proceso,
				f.claseProceso,
				f.providencia,
				f.fechaProvidencia ? serialExcel(f.fechaProvidencia) : f.fechaTexto,
				f.calificador,
				f.magistrado,
				p.puntaje,
			]);
		});
		const n = j.providencias.length;
		formulas.push({ fila: filas.length, desde, hasta: filas.length - 1, n, valor: Math.round((j.suma / n) * 100) / 100 });
		filas.push(['', '', '', '', '', '', '', '', `Puntaje: ${n} ${n === 1 ? 'formulario' : 'formularios'}`, null]);
	}
	const hoja = XLSX.utils.aoa_to_sheet(filas);
	for (const f of formulas) {
		// Como en su hoja: la suma de los puntajes dividida por el número de formularios.
		hoja[XLSX.utils.encode_cell({ r: f.fila, c: 9 })] = { t: 'n', v: f.valor, f: `SUM(J${f.desde + 1}:J${f.hasta + 1})/${f.n}`, z: '0.00' };
	}
	formatoFecha(hoja, 6);
	hoja['!cols'] = [{ wch: 32 }, { wch: 40 }, { wch: 5 }, { wch: 28 }, { wch: 28 }, { wch: 28 }, { wch: 12 }, { wch: 30 }, { wch: 28 }, { wch: 9 }];
	const libro = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(libro, hoja, 'Cuadro anexo');
	return respuestaExcel(libroComoArchivo(libro), disposicionArchivo(`Cuadro anexo calidad ${cp.periodo} - ${cp.funcionario.nombre}.xlsx`));
};
