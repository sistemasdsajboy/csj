import type { Genero } from '@prisma/client';
import { firmasDe, periodoCalificado, type EntradaDocumento } from './documento';
import { esOpcionOrganizacion, puntajeOrganizacion, type OpcionOrganizacion } from './integral';
import { parrafosLibres } from './motivacion';
import { cantidad, conGenero, palabras, type Palabras } from './redaccion';
import { conVariosJuzgados, datosDelJuzgado, juzgadosCalificados } from './varios-juzgados-despacho-1';

/**
 * Despacho 1: el formulario del factor organización del trabajo (el de la visita), que
 * el formato de calificación integral cita ("La motivación ... se encuentra en el
 * formulario diligenciado por este Consejo Seccional con base en la visita practicada").
 *
 * Los puntajes de cada subfactor (artículo 47 del Acuerdo PSAA16-10618) y la motivación
 * son los de los cuatro formatos de la consejera ponente (12, 11, 10 y 9 puntos), al pie
 * de la letra: solo se ajusta el género, se corrigen espacios y errores de tipeo, y el
 * oficio de la Escuela Judicial es el que se digita.
 */

/** Puntaje de cada subfactor, en el orden del formulario (numerales 1.a, 1.b, 2.a, 2.b, 2.c, 3.a, 3.b, 4 y 5). */
export const SUBFACTORES_ORGANIZACION: Record<Exclude<OpcionOrganizacion, 'otro'>, number[]> = {
	completo: [1, 1, 2, 1, 1, 1, 1, 2, 2],
	sinArl: [1, 1, 2, 1, 0, 1, 1, 2, 2],
	sinEscuela: [1, 1, 2, 1, 1, 1, 1, 0, 2],
	sinAmbos: [1, 1, 2, 1, 0, 1, 1, 0, 2],
};

const Mayuscula = (p: Palabras) => `${p.el.charAt(0).toUpperCase()}${p.el.slice(1)} ${p.funcionario}`;

/** Sin oficio digitado, el texto lo marca para que se vea qué falta. */
export const OFICIO_PENDIENTE = '[OFICIO DE LA ESCUELA JUDICIAL]';

const GESTION_TECNOLOGICA =
	'En cuanto a la gestión tecnológica y de la información, se evidenció el uso correcto y oportuno de las tecnologías de la ' +
	'información y las comunicaciones, así como el registro y control adecuado de la información en los sistemas institucionales, ' +
	'incluyendo el diligenciamiento oportuno del SIERJU. Se constató, además, que se están realizando las conciliaciones de depósitos ' +
	'judiciales conforme a los procedimientos establecidos.';

const VERIFICACION =
	'La verificación de la estadística reportada mostró coincidencia entre el inventario físico y el registrado en el sistema, ' +
	'dentro del margen permitido.';

/** La motivación del formulario según el puntaje elegido; con "Otro" la escribe quien califica (vacía). */
export function motivacionFormularioOrganizacion(d: { genero: Genero | null; opcion: string; oficio?: string | null }): string[] {
	if (!esOpcionOrganizacion(d.opcion)) throw new Error(`Opción de organización del trabajo desconocida: ${d.opcion}`);
	const p = palabras(d.genero);
	const oficio = d.oficio?.trim() || OFICIO_PENDIENTE;
	const custodia =
		`${Mayuscula(p)} mantuvo la custodia de los bienes y el inventario actualizado a 31 de diciembre del año correspondiente, ` +
		'en lo que depende del despacho.';
	const arl =
		'Participó en actividades de formación y en programas de seguridad y salud en el trabajo, tal como se observa en los ' +
		'registros de asistencia suministrados por la ARL.';
	const sinArl =
		'no se encontró evidencia de su participación en formación y actividades de seguridad y salud en el trabajo durante el ' +
		'periodo evaluado y su nombre no aparece registrado como participante en los listados de asistencia suministrados por la ARL, ' +
		'por lo cual no se asigna el punto correspondiente a este subfactor';
	const sinEscuela =
		`tras la revisión del oficio ${oficio} de la Escuela Judicial Rodrigo Lara Bonilla, no se encontró el nombre ${p.del} ` +
		`${p.funcionario} registrado como participante en eventos de formación certificados durante el periodo evaluado, razón por la ` +
		'cual no es posible asignar los dos puntos correspondientes a la participación en programas de formación, conforme con lo ' +
		'establecido en el numeral 4, del artículo 47 citado;';

	switch (d.opcion) {
		case 'completo':
			return [
				`Tal como se registró en la visita, durante el periodo evaluado, ${p.el} ${p.funcionario} cumplió con todos los subfactores ` +
					'establecidos en el artículo 47 del Acuerdo PSAA16-10618 de 2016, razón por la cual se le asigna el máximo puntaje posible. ' +
					'Se verificó la aplicación de las normas de carrera judicial en la calificación integral de empleados y un manejo adecuado de ' +
					`las situaciones administrativas. En la dirección del despacho, se evidenció una planeación organizada de las actividades. ${custodia} ${arl}`,
				`${GESTION_TECNOLOGICA} También, participó en los programas de formación impartidos por la Escuela Judicial “Rodrigo Lara ` +
					`Bonilla”, evidenciado en la consulta del oficio ${oficio} expedido por la citada dependencia, en donde se encontró su nombre ` +
					`como asistente en eventos de formación programados durante el periodo evaluado. ${VERIFICACION}`,
			];
		case 'sinArl':
			return [
				'Tal como se registró en la visita, de conformidad con lo establecido en el artículo 47 del Acuerdo PSAA16-10618 de 2016, se ' +
					`verificó que ${p.el} ${p.funcionario} cumplió con la aplicación de las normas de carrera judicial en la calificación integral ` +
					'de empleados y un adecuado manejo de las situaciones administrativas. En la dirección del despacho, se evidenció una ' +
					'planeación organizada de las actividades, así como la implementación de acciones orientadas a la mejora y el seguimiento de ' +
					'estas, aplicando procedimientos de trabajo que incorporan buenas prácticas y contribuyen a la eficiencia del despacho. ' +
					`${custodia} Sin embargo, ${sinArl}.`,
				`${GESTION_TECNOLOGICA} Participó en los programas de formación impartidos por la Escuela Judicial “Rodrigo Lara Bonilla”, ` +
					`evidenciado tras la revisión del oficio ${oficio} expedido por la citada dependencia, en donde se encontró su nombre como ` +
					`asistente en eventos de formación programados durante el periodo evaluado. ${VERIFICACION}`,
				'Por lo anterior, la calificación en el factor organización del trabajo se otorga descontando los puntos por la no ' +
					'participación en formación y actividades de seguridad y salud en el trabajo, conforme a la normatividad vigente.',
			];
		case 'sinEscuela':
			return [
				'Tal como se registró en la visita, de conformidad con lo establecido en el artículo 47 del Acuerdo PSAA16-10618 de 2016, se ' +
					`verificó que ${p.el} ${p.funcionario} cumplió con la aplicación de las normas de carrera judicial en la calificación integral ` +
					'de empleados y un adecuado manejo de situaciones administrativas. En la dirección del despacho, se evidenció una planeación ' +
					`organizada de las actividades. ${custodia} ${arl}`,
				`${GESTION_TECNOLOGICA} ${VERIFICACION}`,
				`No obstante, ${sinEscuela} precisando que estos eventos de formación son ofertados por la EJRLB en la página web de la ` +
					'Escuela Judicial y por correo electrónico enviado a todos los despachos judiciales. Por lo anterior, la calificación en el ' +
					'factor organización del trabajo se otorga descontando los puntos de formación, conforme a la normatividad vigente.',
			];
		case 'sinAmbos':
			return [
				'Tal como se registró en la visita, de conformidad con lo establecido en el artículo 47 del Acuerdo PSAA16-10618 de 2016, se ' +
					`verificó que ${p.el} ${p.funcionario} cumplió con la aplicación de las normas de carrera judicial en la calificación integral ` +
					'de empleados y un manejo adecuado de las situaciones administrativas. En la dirección del despacho, se evidenció una ' +
					'planeación organizada de las actividades, así como la implementación de acciones orientadas a la mejora y el seguimiento de ' +
					`estas, aplicando procedimientos de trabajo que incorporan buenas prácticas. ${custodia}`,
				`${GESTION_TECNOLOGICA} ${VERIFICACION}`,
				`No obstante, ${sinArl} y, de otra parte, ${sinEscuela} precisando que estos eventos de formación son ofertados por la EJRLB ` +
					'en la página web de la Escuela Judicial, por correo electrónico enviado a todos los despachos judiciales.',
				'Por lo anterior, la calificación en el factor organización del trabajo se otorga descontando los puntos correspondientes, por ' +
					'la no participación en las actividades de seguridad y salud en el trabajo y en los eventos de formación programados por la ' +
					'Escuela Judicial RLB, conforme a la normatividad vigente.',
			];
		case 'otro':
			return [];
	}
}

/** El texto predeterminado del formulario con lo digitado; null si falta el puntaje o es "Otro". */
export function formularioPredeterminado(d: { genero: Genero | null; opcion: string | null; oficio?: string | null }): string[] | null {
	if (!esOpcionOrganizacion(d.opcion)) return null;
	const texto = motivacionFormularioOrganizacion({ genero: d.genero, opcion: d.opcion, oficio: d.oficio });
	return texto.length ? texto : null;
}

const dos = (n: number) => String(n).padStart(2, '0');
const fecha = (f: Date | null | undefined, prefijo: string) => ({
	[`${prefijo}Dia`]: f ? dos(f.getUTCDate()) : '',
	[`${prefijo}Mes`]: f ? dos(f.getUTCMonth() + 1) : '',
	[`${prefijo}Anio`]: f ? String(f.getUTCFullYear()) : '',
});

/**
 * Contenido de cada marca de la plantilla del formulario de organización del trabajo de un
 * juzgado. `null` si el juzgado no es de los calificados. Lo que falta sale en blanco o, en
 * la motivación, entre corchetes.
 */
export function datosFormularioOrganizacion(e: EntradaDocumento, despachoId: string) {
	const varios = conVariosJuzgados(e);
	const despacho = juzgadosCalificados(e.eficiencia.despachos).find((d) => d.despachoId === despachoId);
	if (!despacho) return null;
	const i = e.integral;
	const j = datosDelJuzgado(i, despachoId, varios);
	const genero = e.funcionario.genero;
	const opcion = esOpcionOrganizacion(j.organizacionOpcion) ? j.organizacionOpcion : null;
	const puntaje = puntajeOrganizacion(opcion, j.organizacionPuntaje);
	const subfactores = opcion && opcion !== 'otro' ? SUBFACTORES_ORGANIZACION[opcion] : null;
	const propia = parrafosLibres(j.formularioOrganizacion?.texto).map((p) => conGenero(p, genero));
	const pre = formularioPredeterminado({ genero, opcion, oficio: i?.oficioEscuela });
	const parrafos = propia.length
		? propia
		: (pre ?? [
				opcion === 'otro'
					? '[Pendiente: escribir la motivación del formulario de organización del trabajo.]'
					: '[Pendiente: elegir el puntaje de organización del trabajo.]',
			]);
	const periodo = varios ? { desde: despacho.desde, hasta: despacho.hasta } : periodoCalificado(e);
	return {
		...fecha(i?.fechaSala, 'eval'),
		apellidos: e.funcionario.apellidos.toUpperCase(),
		nombres: e.funcionario.nombres.toUpperCase(),
		cedula: e.funcionario.cedula,
		despacho: despacho.nombre.toUpperCase(),
		circuito: j.circuito?.trim().toUpperCase() ?? '',
		municipio: i?.cargoCarrera?.municipio?.toUpperCase() ?? '',
		distrito: i?.cargoCarrera?.distrito?.toUpperCase() ?? '',
		...fecha(periodo.desde, 'desde'),
		...fecha(periodo.hasta, 'hasta'),
		...fecha(j.organizacionFechaVisita, 'visita'),
		...Object.fromEntries(Array.from({ length: 9 }, (_, n) => [`s${n + 1}`, subfactores ? String(subfactores[n]) : ''])),
		total: puntaje != null ? cantidad(puntaje) : '',
		parrafos: parrafos.map((t) => ({ t })),
		presidente: firmasDe(e).presidente,
	};
}
