import type { CalificacionIntegral } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { revisarCompletitud, seccionesMotivacion, type EntradaDocumento } from './documento';
import type { OpcionOrganizacion } from './integral';
import {
	motivacionCalidadDespacho1,
	motivacionesPredeterminadasDespacho1,
	motivacionOrganizacionDespacho1,
	motivacionPublicacionesDespacho1,
} from './motivacion-despacho-1';
import type { DespachoEficiencia } from './motivacion-eficiencia';

describe('calidad (despacho 1)', () => {
	it('con el número de formularios, sin el párrafo del artículo 29', () => {
		const t = motivacionCalidadDespacho1({ genero: 'femenino', formularios: 33, articulo29: false });
		expect(t).toHaveLength(1);
		expect(t[0]).toContain('factor calidad de la funcionaria se encuentra en los formularios');
		expect(t[0]).toContain('de los 33 formularios remitidos');
	});

	it('con el artículo 29, ese párrafo va primero', () => {
		const t = motivacionCalidadDespacho1({ genero: 'masculino', formularios: 15, articulo29: true });
		expect(t).toHaveLength(2);
		expect(t[0]).toMatch(/^Dado que al finalizar el periodo a evaluar no se había recibido el mínimo de formularios/);
		expect(t[0]).toContain('artículo 29 del Acuerdo PSAA16-10618');
		expect(t[1]).toContain('del funcionario se encuentra');
	});

	it('ejecución de penas: termina en "por el superior funcional." sin el cuadro anexo, como su formato', () => {
		const t = motivacionCalidadDespacho1({ genero: 'femenino', formularios: 10, articulo29: false, sinCuadroAnexo: true })[0];
		expect(t).toMatch(/de los 10 formularios remitidos a este Consejo Seccional por el superior funcional\.$/);
		expect(t).not.toContain('cuadro anexo');
	});

	it('un solo formulario, en singular', () => {
		const t = motivacionCalidadDespacho1({ genero: 'femenino', formularios: 1, articulo29: false })[0];
		expect(t).toContain('en el formulario diligenciado');
		expect(t).not.toContain('los 1 formularios');
	});
});

describe('organización del trabajo (despacho 1)', () => {
	const FRASE =
		'La motivación de la calificación del factor organización del trabajo se encuentra en el formulario diligenciado por ' +
		'este Consejo Seccional con base en la visita practicada, el cual hace parte integrante de este acto administrativo.';

	it('la frase de sus formatos, la misma para cualquier puntaje (también "Otro")', () => {
		for (const opcion of ['completo', 'sinArl', 'sinEscuela', 'sinAmbos', 'otro'] as OpcionOrganizacion[])
			expect(motivacionOrganizacionDespacho1({ opcion })).toEqual([FRASE]);
	});

	it('sin los textos largos del despacho 2 ni el oficio', () => {
		const t = motivacionOrganizacionDespacho1({ opcion: 'sinEscuela' }).join(' ');
		expect(t).not.toMatch(/Tal como se registró|oficio|Escuela Judicial|artículo 47/);
	});
});

describe('publicaciones y textos predeterminados (despacho 1)', () => {
	it('publicaciones', () => {
		expect(motivacionPublicacionesDespacho1({ genero: 'femenino', puntaje: 0 })).toEqual([
			'La funcionaria no presentó publicaciones para la evaluación de este factor.',
		]);
		expect(motivacionPublicacionesDespacho1({ genero: 'masculino', puntaje: 1 })).toEqual([]);
	});

	it('sin datos, sin texto', () => {
		expect(motivacionesPredeterminadasDespacho1({ genero: 'femenino' })).toEqual({
			calidad: null,
			organizacion: null,
			publicaciones: null,
		});
	});
});

describe('calificación del despacho 1 en el formato', () => {
	const integral: CalificacionIntegral = {
		fechaSala: null,
		cargoCarrera: { cargo: 'Jueza Civil Municipal', municipio: 'Chiquinquirá', distrito: 'Tunja' },
		provisionalidad: [],
		calidadFormularios: 33,
		calidadSuma: 1300,
		calidadArticulo29: true,
		organizacionFechaVisita: null,
		organizacionOpcion: 'sinEscuela',
		organizacionPuntaje: null,
		oficioEscuela: null,
		circuito: null,
		formularioOrganizacion: null,
		juzgados: [],
		publicacionesPuntaje: 0,
		calidadMotivacion: null,
		organizacionMotivacion: null,
		publicacionesMotivacion: null,
		eficienciaMotivacion: null,
		descuentosEditados: [],
		plantillasEficiencia: [],
		motivacionLibre: null,
		periodoDesde: null,
		periodoHasta: null,
		ponente: null,
		presidente: null,
		notifica: null,
		iniciales: null,
	};
	const juzgado: DespachoEficiencia = {
		despachoId: '6a0000000000000000000001',
		nombre: 'JUZGADO 002 CIVIL MUNICIPAL DE CHIQUINQUIRA',
		especialidad: 'Civil',
		categoria: 'Municipal',
		desde: new Date(Date.UTC(2025, 0, 1)),
		hasta: new Date(Date.UTC(2025, 11, 31)),
		diasHabilesDespacho: 228,
		diasLaborables: 228,
		diasLaborados: 228,
		descuentos: null,
		cargaEfectivaTotal: 739,
		egresoEfectivoTotal: 406,
		capacidad: 1359,
		conEscritos: false,
		esGarantias: false,
		oral: { cargaDespacho: 739, cargaFuncionario: 739, cargaProporcional: 739, egreso: 406, total: 21.9756, desglose: null },
		escrito: null,
		garantias: null,
		audiencias: { programadas: 66, atendidas: 55, ajenas: 11, justificadas: 0, noJustificadas: 0, puntaje: 5 },
		oralMasAudiencias: 26.9756,
		total: 26.9756,
	};
	const entrada = (i: Partial<CalificacionIntegral> = {}): EntradaDocumento => ({
		periodo: 2025,
		funcionario: { nombres: 'Nombre', apellidos: 'Apellido', cedula: '1', genero: 'femenino' },
		eficiencia: { despachos: [juzgado], ponderada: 26.9756 },
		integral: { ...integral, ...i },
		redaccion: 'despacho1',
	});

	it('las cuatro secciones con sus títulos y la redacción del despacho 1', () => {
		const s = seccionesMotivacion(entrada());
		expect(s.map((x) => x.titulo)).toEqual([
			'FACTOR CALIDAD',
			'FACTOR ORGANIZACIÓN DEL TRABAJO',
			'FACTOR EFICIENCIA O RENDIMIENTO',
			'FACTOR PUBLICACIONES',
		]);
		expect(s[0].parrafos[0]).toMatch(/^Dado que al finalizar/);
		expect(s[1].parrafos).toEqual(motivacionOrganizacionDespacho1({ opcion: 'sinEscuela' }));
		expect(s[2].parrafos.join(' ')).toContain('egreso base calificación: 406 / Carga de la funcionaria: 739 X 40 = 21,98.');
		expect(s[3].parrafos).toEqual(['La funcionaria no presentó publicaciones para la evaluación de este factor.']);
	});

	it('no pide la fecha de la visita; el oficio sí, porque lo cita el formulario de organización', () => {
		const falta = 'Falta el oficio de la Escuela Judicial que cita el formulario de organización: se configura en Configuración, Firmas.';
		expect(revisarCompletitud(entrada()).join(' ')).not.toContain('fecha de la visita');
		expect(revisarCompletitud(entrada())).toContain(falta);
		expect(revisarCompletitud(entrada({ organizacionOpcion: 'completo' }))).toContain(falta);
		expect(revisarCompletitud(entrada({ oficioEscuela: 'EJO26-73 de 2026' }))).not.toContain(falta);
		expect(revisarCompletitud(entrada({ organizacionOpcion: 'otro', organizacionPuntaje: 10 }))).not.toContain(falta);
	});

	it('quién notifica: avisa si falta y si la configuración cambió después de guardar', () => {
		const notifica = { nombre: 'NOMBRE', cargo: 'Secretaria', cedula: '1', expedicion: 'Tunja' };
		expect(revisarCompletitud(entrada())).toContain(
			'Falta quién notifica por correo: se configura en Configuración, Firmas. Mientras tanto, la notificación del formato sale en blanco.'
		);
		expect(revisarCompletitud(entrada({ notifica })).join(' ')).not.toContain('Falta quién notifica');
		const cambiado = {
			...entrada({ notifica }),
			firmasConfiguradas: { ponente: null, presidente: null, notifica: { ...notifica, cedula: '2' } },
		};
		expect(revisarCompletitud(cambiado).join(' ')).toContain('Quién notifica cambió en la configuración');
		// La configurada sirve aunque la calificación aún no la tenga guardada.
		const configurada = { ...entrada(), firmasConfiguradas: { ponente: null, presidente: null, notifica } };
		expect(revisarCompletitud(configurada).join(' ')).not.toContain('Falta quién notifica');
	});

	it('avisa si la especialidad elegida no es la que corresponde a los datos', () => {
		const e = entrada({ plantillasEficiencia: [{ despachoId: juzgado.despachoId!, plantilla: 'promiscuoOral' }] });
		expect(revisarCompletitud(e).join(' ')).toContain('se eligió la redacción "Promiscuo oral"');
		expect(revisarCompletitud(entrada()).join(' ')).not.toContain('se eligió la redacción');
	});

	it('"Otro" lleva la misma frase y no pide texto', () => {
		const e = entrada({ organizacionOpcion: 'otro', organizacionPuntaje: 10 });
		expect(seccionesMotivacion(e)[1].parrafos).toEqual(motivacionOrganizacionDespacho1({ opcion: 'otro' }));
		expect(revisarCompletitud(e).join(' ')).not.toContain('Eligió "Otro"');
	});
});
