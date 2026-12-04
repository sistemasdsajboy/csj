import type { Genero } from '@prisma/client';
import { esOpcionOrganizacion } from './integral';
import type { FactorEditable } from './motivacion';
import { palabras, type Palabras } from './redaccion';

/**
 * Motivación de los factores calidad, organización del trabajo y publicaciones
 * con la redacción del despacho 1 (formatos de la consejera ponente). El despacho 2 tiene la suya en `motivacion.ts`;
 * el mecanismo es el mismo: el texto sale con los datos y se puede modificar.
 *
 * Al pie de la letra de sus formatos; el género se ajusta solo.
 */

const Mayuscula = (p: Palabras) => `${p.el.charAt(0).toUpperCase()}${p.el.slice(1)} ${p.funcionario}`;

const ARTICULO_29 =
	'Dado que al finalizar el periodo a evaluar no se había recibido el mínimo de formularios requeridos, este Consejo aplicó el ' +
	'procedimiento establecido en el artículo 29 del Acuerdo PSAA16-10618; solicitó y obtuvo del despacho una relación de los procesos ' +
	'terminados dentro del período que no fueron objeto de calificación; luego procedió a seleccionar al azar los procesos que se debían ' +
	'remitir al superior funcional hasta completar el mínimo exigido en el reglamento de calificación. Agotado el procedimiento antes ' +
	'descrito, la calificación del factor se obtuvo con los formatos recibidos de los superiores funcionales.';

/**
 * Calidad. El formato de ejecución de penas termina en "...por el superior funcional." (sin el
 * cuadro anexo); los demás, con "conforme se registra en el cuadro anexo...". Así cada uno.
 */
export function motivacionCalidadDespacho1(d: {
	genero: Genero | null;
	formularios: number;
	articulo29: boolean;
	sinCuadroAnexo?: boolean;
}): string[] {
	const p = palabras(d.genero);
	const cuadro = d.sinCuadroAnexo
		? '.'
		: d.formularios === 1
			? ', conforme se registra en el cuadro anexo que contiene el proceso y la providencia objeto de evaluación y su respectivo puntaje.'
			: ', conforme se registra en el cuadro anexo que contiene cada uno de los procesos y providencias objeto de evaluación y su respectivo puntaje.';
	const principal =
		d.formularios === 1
			? `La motivación de la calificación del factor calidad ${p.del} ${p.funcionario} se encuentra en el formulario diligenciado por el ` +
				`superior funcional, el cual hace parte integrante de este acto administrativo. El resultado corresponde al puntaje del único ` +
				`formulario remitido a este Consejo Seccional por el superior funcional${cuadro}`
			: `La motivación de la calificación del factor calidad ${p.del} ${p.funcionario} se encuentra en los formularios diligenciados por el ` +
				`superior funcional, los cuales hacen parte integrante de este acto administrativo. El resultado se obtuvo del promedio de la ` +
				`sumatoria de los ${d.formularios} formularios remitidos a este Consejo Seccional por el superior funcional${cuadro}`;
	return d.articulo29 ? [ARTICULO_29, principal] : [principal];
}

/**
 * Organización del trabajo: en los formatos del despacho 1 es la misma frase para
 * cualquier puntaje; la motivación está en el formulario de la visita. El texto elegido
 * (1 a 4 u "Otro") solo fija el puntaje.
 */
export function motivacionOrganizacionDespacho1(d: { opcion: string }): string[] {
	if (!esOpcionOrganizacion(d.opcion)) throw new Error(`Opción de organización del trabajo desconocida: ${d.opcion}`);
	return [
		'La motivación de la calificación del factor organización del trabajo se encuentra en el formulario diligenciado por ' +
			'este Consejo Seccional con base en la visita practicada, el cual hace parte integrante de este acto administrativo.',
	];
}

export function motivacionPublicacionesDespacho1(d: { genero: Genero | null; puntaje: number }): string[] {
	// Con publicación no hay texto predeterminado: lo escribe quien califica.
	return d.puntaje === 0 ? [`${Mayuscula(palabras(d.genero))} no presentó publicaciones para la evaluación de este factor.`] : [];
}

/** Texto predeterminado de cada factor con lo digitado; null si faltan los datos para armarlo. */
export function motivacionesPredeterminadasDespacho1(d: {
	genero: Genero | null;
	calidadFormularios?: number | null;
	calidadArticulo29?: boolean | null;
	/** Ejecución de penas: su formato no cita el cuadro anexo. */
	calidadSinCuadroAnexo?: boolean;
	organizacionOpcion?: string | null;
	oficioEscuela?: string | null;
	publicacionesPuntaje?: number | null;
}): Record<FactorEditable, string[] | null> {
	const { genero } = d;
	return {
		calidad: d.calidadFormularios
			? motivacionCalidadDespacho1({
					genero,
					formularios: d.calidadFormularios,
					articulo29: !!d.calidadArticulo29,
					sinCuadroAnexo: d.calidadSinCuadroAnexo,
				})
			: null,
		organizacion: esOpcionOrganizacion(d.organizacionOpcion) ? motivacionOrganizacionDespacho1({ opcion: d.organizacionOpcion }) : null,
		publicaciones: d.publicacionesPuntaje != null ? motivacionPublicacionesDespacho1({ genero, puntaje: d.publicacionesPuntaje }) : null,
	};
}
