import type { FilaAgenda } from '$lib/core/calificaciones/integral/agenda';
import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';
import { PLANTILLA_BASE64 } from './plantilla';

/**
 * Llena la plantilla de la agenda de la sesión de Sala del despacho 1 (ver
 * scripts/plantilla-agenda.py): una fila de la tabla por calificación, con la propuesta y
 * la decisión que arma `filaAgenda`. Devuelve el .docx listo para descargar.
 */
export function generarAgenda(filas: Pick<FilaAgenda, 'izquierda' | 'derecha'>[]): Buffer {
	const zip = new PizZip(Buffer.from(PLANTILLA_BASE64, 'base64'));
	const doc = new Docxtemplater(zip, { paragraphLoop: true, nullGetter: () => '' });
	doc.render({ filas: filas.map((f) => ({ izquierda: f.izquierda, derecha: f.derecha })) });
	return doc.getZip().generate({ type: 'nodebuffer', compression: 'DEFLATE' });
}
