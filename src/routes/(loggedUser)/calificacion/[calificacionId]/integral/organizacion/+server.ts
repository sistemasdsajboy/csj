import { datosFormularioOrganizacion } from '$lib/core/calificaciones/integral/formulario-organizacion';
import { cargarEntrada } from '$lib/server/formato-integral/entrada';
import { disposicionArchivo } from '$lib/server/formato-integral/generar';
import { generarFormularioOrganizacion } from '$lib/server/formulario-organizacion/generar';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/**
 * Despacho 1: descarga en Word el formulario del factor organización del trabajo de un
 * juzgado (`?juzgado=<id>`), con lo último que se guardó. Como el formato integral, se
 * descarga en revisión o aprobada.
 */
export const GET: RequestHandler = async ({ params, url }) => {
	const { cp, entrada } = await cargarEntrada(params.calificacionId);
	if (cp.estado !== 'revision' && cp.estado !== 'aprobada')
		error(400, 'El formulario se descarga mientras la calificación está en revisión o cuando ya está aprobada.');
	if (entrada.redaccion !== 'despacho1') error(400, 'El formulario de organización del trabajo es del despacho 1.');

	const juzgado = url.searchParams.get('juzgado') ?? '';
	const datos = datosFormularioOrganizacion(entrada, juzgado);
	if (!datos) error(404, 'El juzgado no es de los que se califican en esta calificación.');

	const archivo = generarFormularioOrganizacion(datos);
	const nombre = `Organizacion del trabajo ${cp.periodo} - ${entrada.funcionario.apellidos} ${entrada.funcionario.nombres} - ${datos.despacho}.docx`;
	return new Response(new Uint8Array(archivo), {
		headers: {
			'content-type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
			'content-disposition': disposicionArchivo(nombre),
			'cache-control': 'private, no-store',
		},
	});
};
