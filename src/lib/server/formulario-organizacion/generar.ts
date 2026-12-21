import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';
import { PLANTILLA_BASE64 } from './plantilla';

/**
 * Llena la plantilla del formulario del factor organización del trabajo del despacho 1
 * (ver scripts/plantilla-formulario-organizacion.py) con lo que arma
 * `datosFormularioOrganizacion`. Devuelve el .docx listo para descargar.
 */
export function generarFormularioOrganizacion(datos: Record<string, unknown>): Buffer {
	const zip = new PizZip(Buffer.from(PLANTILLA_BASE64, 'base64'));
	const doc = new Docxtemplater(zip, {
		// Las marcas del ciclo de la motivación van solas en su párrafo y se quitan.
		paragraphLoop: true,
		linebreaks: true,
		nullGetter: () => '',
	});
	doc.render(datos);
	return doc.getZip().generate({ type: 'nodebuffer', compression: 'DEFLATE' });
}
