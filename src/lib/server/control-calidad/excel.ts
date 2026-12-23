import * as XLSX from 'xlsx';

/** La fecha como número de Excel (días desde 1899-12-30), para que no la corra la zona horaria. */
export const serialExcel = (d: Date) => (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(1899, 11, 30)) / 86_400_000;

/** Pone formato de fecha a las celdas numéricas de una columna (desde la fila 2). */
export function formatoFecha(hoja: XLSX.WorkSheet, columna: number) {
	const rango = XLSX.utils.decode_range(hoja['!ref'] ?? 'A1');
	for (let r = 1; r <= rango.e.r; r++) {
		const celda = hoja[XLSX.utils.encode_cell({ r, c: columna })];
		if (celda?.t === 'n') celda.z = 'dd/mm/yyyy';
	}
}

export const libroComoArchivo = (libro: XLSX.WorkBook): Buffer => XLSX.write(libro, { type: 'buffer', bookType: 'xlsx' });

export const respuestaExcel = (archivo: Buffer, disposicion: string) =>
	new Response(new Uint8Array(archivo), {
		headers: {
			'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
			'content-disposition': disposicion,
			'cache-control': 'private, no-store',
		},
	});
