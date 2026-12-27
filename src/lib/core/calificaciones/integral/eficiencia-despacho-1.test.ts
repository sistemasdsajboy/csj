import { describe, expect, it } from 'vitest';
import { eficienciaDelJuzgadoDespacho1, motivacionEficienciaDespacho1, plantillaDe, plantillaSugerida } from './eficiencia-despacho-1';
import type { DespachoEficiencia, SubfactorEficiencia } from './motivacion-eficiencia';

// Cifras del cálculo guardado para los juzgados de los seis formatos del despacho 1 (periodo 2025).
const sub = (
	cargaDespacho: number,
	cargaFuncionario: number,
	cargaProporcional: number,
	egreso: number,
	total: number
): SubfactorEficiencia => ({
	cargaDespacho,
	cargaFuncionario,
	cargaProporcional,
	egreso,
	total,
	desglose: null,
});
const vacio = sub(0, 0, 0, 0, 0);
const despacho = (d: Partial<DespachoEficiencia> & Pick<DespachoEficiencia, 'nombre'>): DespachoEficiencia => ({
	despachoId: d.nombre,
	desde: new Date(Date.UTC(2025, 0, 1)),
	hasta: new Date(Date.UTC(2025, 11, 31)),
	diasHabilesDespacho: 228,
	diasLaborables: 228,
	diasLaborados: 228,
	descuentos: null,
	cargaEfectivaTotal: 0,
	egresoEfectivoTotal: 0,
	capacidad: null,
	conEscritos: false,
	esGarantias: false,
	oral: vacio,
	escrito: vacio,
	garantias: vacio,
	audiencias: null,
	oralMasAudiencias: 0,
	total: 0,
	...d,
});
const audiencias = (programadas: number, atendidas: number, ajenas: number, justificadas: number, puntaje: number) => ({
	programadas,
	atendidas,
	ajenas,
	justificadas,
	noJustificadas: 0,
	puntaje,
});

const civil = despacho({
	nombre: 'JUZGADO 002 CIVIL MUNICIPAL DE CHIQUINQUIRA',
	especialidad: 'Civil',
	categoria: 'Municipal',
	capacidad: 1359,
	oral: sub(739, 739, 739, 406, 21.9756),
	audiencias: audiencias(66, 55, 11, 0, 5),
	oralMasAudiencias: 26.9756,
	total: 26.9756,
});
const ventaquemada = despacho({
	nombre: 'JUZGADO 001 PROMISCUO MUNICIPAL DE VENTAQUEMADA',
	especialidad: 'Promiscuo',
	categoria: 'Municipal',
	capacidad: 593,
	conEscritos: true,
	oral: sub(310, 310, 310, 182, 23.4839),
	escrito: sub(96, 96, 96, 96, 45),
	garantias: sub(113, 113, 113, 106, 42.2124),
	audiencias: audiencias(250, 164, 77, 9, 5),
	oralMasAudiencias: 28.4839,
	total: 38.5654,
});
const motavita = despacho({
	nombre: 'JUZGADO 001 PROMISCUO MUNICIPAL DE MOTAVITA',
	especialidad: 'Promiscuo',
	categoria: 'Municipal',
	capacidad: 593,
	diasLaborados: 227,
	descuentos: 'un (1) día de permiso para actividades de la Escuela Judicial Rodrigo Lara Bonilla (el 19/09/2025)',
	oral: sub(157, 157, 156.3114, 100, 25.5899),
	garantias: sub(46, 46, 45.7982, 46, 45),
	audiencias: audiencias(89, 76, 13, 0, 5),
	oralMasAudiencias: 30.5899,
	total: 37.795,
});
const familia = despacho({
	nombre: 'JUZGADO 001 DE FAMILIA DE CHIQUINQUIRA',
	especialidad: 'Familia',
	categoria: 'Circuito',
	capacidad: 830,
	diasLaborables: 135,
	diasLaborados: 134,
	conEscritos: true,
	oral: sub(297, 220, 174.5526, 112, 25.6656),
	escrito: sub(167, 130, 98.1491, 134, 45),
	audiencias: audiencias(133, 111, 15, 7, 5),
	oralMasAudiencias: 30.6656,
	total: 37.8328,
});
const garagoa = despacho({
	nombre: 'JUZGADO 001 PROMISCUO DE FAMILIA DEL CIRCUITO DE GARAGOA',
	especialidad: 'FamiliaPromiscuo',
	categoria: 'Circuito',
	capacidad: 454,
	diasLaborables: 93,
	diasLaborados: 93,
	oral: sub(213, 131, 86.8816, 51, 23.4802),
	audiencias: audiencias(23, 10, 12, 1, 5),
	oralMasAudiencias: 28.4802,
	total: 28.4802,
});
const sinDias = despacho({
	nombre: 'JUZGADO 003 CIVIL MUNICIPAL DE TUNJA',
	especialidad: 'Civil',
	categoria: 'Municipal',
	diasLaborables: 0,
	diasLaborados: 0,
	oral: sub(528, 0, 0, 0, 0),
});
const garantias = despacho({
	nombre: 'JUZGADO 003 PENAL MUNICIPAL CON FUNCION DE CONTROL DE GARANTIAS DE TUNJA',
	especialidad: 'PenalGarantias',
	categoria: 'Municipal',
	esGarantias: true,
	capacidad: 730,
	diasHabilesDespacho: 241,
	diasLaborables: 213,
	diasLaborados: 195,
	oral: sub(224, 171, 181.2448, 171, 45),
	garantias: sub(353, 275, 285.6224, 275, 45),
	audiencias: audiencias(336, 275, 59, 2, 0),
	oralMasAudiencias: 45,
	total: 45,
});
const penalCircuito = despacho({
	nombre: 'JUZGADO 004 PENAL DEL CIRCUITO CON FUNCION DE CONOCIMIENTO DE TUNJA',
	especialidad: 'Penal',
	categoria: 'Circuito',
	capacidad: 523,
	diasLaborables: 17,
	diasLaborados: 17,
	oral: sub(483, 269, 36.0132, 25, 27.7676),
	audiencias: audiencias(28, 28, 0, 0, 5),
	oralMasAudiencias: 32.7676,
	total: 32.7676,
});
const penalMixto = despacho({
	nombre: 'JUZGADO 002 PENAL MUNICIPAL MIXTO DE CHIQUINQUIRÁ',
	especialidad: 'PenalMixto',
	categoria: 'Municipal',
	capacidad: 730,
	diasHabilesDespacho: 241,
	diasLaborables: 229,
	diasLaborados: 229,
	oral: sub(323, 312, 306.9228, 231, 30.1054),
	garantias: sub(174, 174, 165.3402, 174, 45),
	audiencias: audiencias(374, 196, 170, 8, 5),
	oralMasAudiencias: 35.1054,
	total: 40.0527,
});
const garantiasConEscritos = despacho({
	...garantias,
	nombre: 'JUZGADO 001 PENAL MUNICIPAL CON FUNCIÓN DE CONTROL DE GARANTÍAS DE PRUEBA',
	despachoId: 'garantias-escrito',
	conEscritos: true,
	escrito: sub(20, 20, 18.3, 15, 36.8852),
	total: 42.2951,
});
const ejecucion = despacho({
	nombre: 'JUZGADO 005 DE EJECUCION DE PENAS Y MEDIDAS DE SEGURIDAD DE TUNJA',
	especialidad: 'EjecucionPenas',
	categoria: 'Circuito',
	capacidad: 4336,
	diasHabilesDespacho: 244,
	diasLaborables: 7,
	diasLaborados: 7,
	conEscritos: true,
	escrito: sub(1699, 91, 48.7418, 51, 45),
	total: 45,
});

const delJuzgado = (despacho: DespachoEficiencia, genero: 'femenino' | 'masculino' = 'femenino') =>
	eficienciaDelJuzgadoDespacho1({ genero, despacho }).join('\n');
const texto = (despachos: DespachoEficiencia[], ponderada: number, genero: 'femenino' | 'masculino' = 'femenino', elegidas = []) =>
	motivacionEficienciaDespacho1({ genero, despachos, ponderada, elegidas }).join('\n');

describe('especialidad sugerida según los datos', () => {
	it('elige el formato de cada uno de los seis', () => {
		expect(plantillaSugerida(ejecucion)).toBe('ejecucionPenas');
		expect(plantillaSugerida(garantias)).toBe('garantias');
		expect(plantillaSugerida(civil)).toBe('oral');
		expect(plantillaSugerida(familia)).toBe('oralEscrito');
		expect(plantillaSugerida(motavita)).toBe('promiscuoOral');
		expect(plantillaSugerida(ventaquemada)).toBe('promiscuoOralEscrito');
	});

	it('los juzgados penales, el penal mixto y garantías con escritos tienen la suya', () => {
		expect(plantillaSugerida(penalCircuito)).toBe('penalOral');
		expect(plantillaSugerida({ ...penalCircuito, escrito: sub(71, 71, 71, 71, 45) })).toBe('penalOralEscrito');
		expect(plantillaSugerida({ ...penalCircuito, especialidad: 'PenalAdolescentesConocimiento' })).toBe('penalOral');
		expect(plantillaSugerida(penalMixto)).toBe('penalMixto');
		expect(plantillaSugerida(garantiasConEscritos)).toBe('garantiasEscrito');
		expect(plantillaSugerida({ ...civil, especialidad: 'Laboral' })).toBe('oral');
		expect(plantillaSugerida({ ...civil, especialidad: 'Administrativo' })).toBe('oral');
	});

	it('la elegida manda si es válida; si no, la sugerida', () => {
		expect(plantillaDe(ventaquemada, [{ despachoId: ventaquemada.despachoId!, plantilla: 'oralEscrito' }])).toBe('oralEscrito');
		expect(plantillaDe(ventaquemada, [{ despachoId: ventaquemada.despachoId!, plantilla: 'constructor' }])).toBe('promiscuoOralEscrito');
		expect(plantillaDe(ventaquemada, [{ despachoId: 'otro', plantilla: 'oral' }])).toBe('promiscuoOralEscrito');
	});
});

describe('eficiencia con la redacción del despacho 1', () => {
	it('oral no promiscuo (civil municipal): las cifras del formato', () => {
		const t = texto([civil], 26.9756);
		expect(t).toContain(
			'Días laborables del Despacho: 228 – Días laborables de la funcionaria: 228 – Días laborados por la funcionaria: 228.'
		);
		expect(t).toContain('Capacidad máxima de respuesta: 1359 - Capacidad Máxima proporcional: NA.');
		expect(t).toContain(
			'Respuesta efectiva demanda de justicia: egreso base calificación: 406 / Carga de la funcionaria: 739 X 40 = 21,98.'
		);
		expect(t).toContain('/ audiencias programadas X 5 = 5.');
		expect(t).toContain('Audiencias efectivamente atendidas: 55 - audiencias aplazadas');
		expect(t).toContain('RESPUESTA EFECTIVA A LA DEMANDA DE JUSTICIA Y ATENCIÓN DE AUDIENCIAS PROGRAMADAS: 26,98.');
		expect(t).toMatch(/TOTAL FACTOR EFICIENCIA O RENDIMIENTO: 26,98\.$/);
		expect(t).not.toContain('SISTEMA ORAL');
		expect(t).not.toContain('control de garantías');
	});

	it('promiscuo oral y escrito: tres áreas y artículo 62, en dos decimales como el formato', () => {
		const t = texto([ventaquemada], 38.5654, 'masculino');
		expect(t).toContain('FACTOR EFICIENCIA O RENDIMIENTO SISTEMA ORAL');
		expect(t).toContain('FACTOR EFICIENCIA O RENDIMIENTO SISTEMA ESCRITURAL – TUTELAS');
		expect(t).toContain('FACTOR EFICIENCIA O RENDIMIENTO CONTROL DE GARANTÍAS');
		expect(t).toContain('PUNTAJE CONSOLIDADO FACTOR EFICIENCIA O RENDIMIENTO');
		expect(t).toContain('ni los del área escritural, las acciones de tutela, los incidentes de desacato y el área de control de garantías');
		expect(t).toContain('egreso control de garantías: 106 audiencias atendidas');
		expect(t).toContain('egreso control de garantías: 106 / carga del funcionario: 113 X 45 = 42,21.');
		expect(t).toContain('− Subfactor Control de Garantías: - Carga control de garantías despacho: 113');
		expect(t).toContain('Audiencias efectivamente atendidas: 164, audiencias aplazadas');
		expect(t).toContain('artículo 62 del Acuerdo PSAA16-10618; Egreso base para calificación: 96 procesos');
		expect(t).toContain('de los Juzgados Promiscuos Municipales');
		// Con 28,48 + 45,00 + 42,21 el promedio daría 38,56: se muestran las cifras completas.
		expect(t).toContain('promedio de las tres áreas');
		expect(t).toContain('28,48 + 45,00 + 42,21: 115,69 - promedio: 38,57.');
		expect(t).toContain('aplazadas por el funcionario con justificación');
	});

	it('promiscuo oral: títulos propios, días descontados y el puntaje con tope, como el formato', () => {
		const t = texto([motavita], 37.795);
		expect(t).toContain('SUBFACTOR RESPUESTA EFECTIVA A LA DEMANDA DE JUSTICIA:');
		expect(t).toContain('SUBFACTOR CONTROL DE GARANTÍAS:');
		expect(t).toContain('PONDERACIÓN');
		expect(t).toContain(
			'Para calcular los días laborados de la funcionaria se descontó un (1) día de permiso para actividades de la Escuela Judicial Rodrigo Lara Bonilla (el 19/09/2025).'
		);
		expect(t).toContain('100 / Carga proporcional: 156,31 X 40 = 25,59.');
		expect(t).toContain('46 / carga proporcional: 45,80 X 45 = 45,00.');
		expect(t).toContain('promedio de las dos áreas');
	});

	it('varios juzgados: el bloque de eficiencia de cada juzgado, con su total y sin la línea del período', () => {
		const t = delJuzgado(familia);
		expect(t).not.toContain('Período');
		expect(t).toContain('134 / Carga proporcional: 98,15 X 45 = 45,00.');
		// Su formato de familia deja el puntaje de audiencias en el mismo párrafo y separa con coma.
		expect(t).toContain('atendidas: 111, audiencias aplazadas');
		expect(t).toContain('con justificación: 7. PUNTAJE DEL SUBFACTOR:');
		// Su formato de familia menciona el área de control de garantías, y así queda.
		expect(t).toContain(
			'así como el área de control de garantías que se califica aparte conforme a lo establecido en los artículos 62 y 104'
		);
		expect(t).toMatch(/TOTAL FACTOR EFICIENCIA O RENDIMIENTO: 37,83\.$/);
		expect(t).not.toContain('PONDERACIÓN');
		expect(delJuzgado(garagoa)).toMatch(/TOTAL FACTOR EFICIENCIA O RENDIMIENTO: 28,48\.$/);
	});

	it('control de garantías: audiencias y tutelas sobre 45, sin capacidad ni audiencias programadas', () => {
		const t = delJuzgado(garantias, 'masculino');
		expect(t).toContain('- Factor eficiencia o rendimiento para control de garantías: Carga total del despacho: 353 audiencias');
		expect(t).toContain(
			'Factor eficiencia o rendimiento para control de garantías: egreso base calificación: 275 / Carga del funcionario: 275 X 45 = 45,00.'
		);
		expect(t).toContain('171 / carga base para la calificación del funcionario: 171 X 45 = 45,00.');
		expect(t).toContain('= 90,00. Promedio: 45,00.');
		expect(t).not.toContain('Capacidad máxima de respuesta');
		expect(t).not.toContain('Audiencias programadas');
		// Con varios juzgados, los días del despacho que trabajó en otro se explican.
		expect(t).toContain(
			'Para calcular los días laborables y laborados por el funcionario se descontaron 28 días correspondientes a su desempeño en otro despacho.'
		);
	});

	it('promiscuo oral sin carga de control de garantías: lo dice y el puntaje es el de respuesta efectiva', () => {
		const sinGarantias = { ...motavita, garantias: vacio, total: 30.5899, descuentos: null, diasLaborados: 228 };
		const t = texto([sinGarantias], 30.5899, 'masculino');
		expect(t).toContain(
			'SUBFACTOR CONTROL DE GARANTÍAS:\nEl funcionario, durante este período, no tuvo carga de control de garantías.\nPONDERACIÓN'
		);
		expect(t).toContain('no tuvo carga de control de garantías durante el periodo evaluado: 30,59.');
		expect(texto([motavita], 37.795)).not.toContain('no tuvo carga de control de garantías');
	});

	it('con un solo juzgado no habla de otro despacho', () => {
		expect(texto([garantias], 45, 'masculino')).not.toContain('desempeño en otro despacho');
	});

	it('ejecución de penas: actuaciones y tutelas, y el puntaje con tope', () => {
		const t = texto([ejecucion], 45);
		expect(t).toContain('Carga total del despacho: 1699 actuaciones y tutelas');
		expect(t).toContain('Egreso base para calificación: 51 actuaciones y acciones de tutela.');
		expect(t).toContain('51 / Carga proporcional: 48,74 X 45 = 45,00.');
		expect(t).toContain('Días laborados por la funcionaria: 7.');
		expect(t).toContain('Capacidad máxima de respuesta: 4336 - Capacidad Máxima proporcional: NA.');
	});

	it('la especialidad elegida cambia la redacción, no las cifras', () => {
		const elegida = texto([ventaquemada], 38.5654, 'masculino', [
			{ despachoId: ventaquemada.despachoId!, plantilla: 'oralEscrito' },
		] as never);
		expect(elegida).not.toContain('PUNTAJE CONSOLIDADO');
		expect(elegida).toContain('para la evaluación integral de los Juzgados, se toma');
		expect(elegida).toContain('promedio: 38,57.');
	});

	it('la carga proporcional, con las palabras de su formato', () => {
		const t = texto([familia], 37.8328);
		expect(t).toContain('Carga total del despacho: 297 procesos');
		expect(t).toContain('174,55 – (carga base de calificación / días laborables del despacho x días laborados por la funcionaria)');
	});

	it('si la carga supera la capacidad máxima, se califica sobre la capacidad proporcional', () => {
		const sobreCapacidad = { ...civil, capacidad: 500, oral: sub(739, 739, 739, 406, 32.48), oralMasAudiencias: 37.48, total: 37.48 };
		const t = texto([sobreCapacidad], 37.48);
		expect(t).toContain('Capacidad máxima de respuesta: 500 - Capacidad Máxima proporcional: 500,00.');
		expect(t).toContain('egreso base calificación: 406 / Capacidad máxima proporcional: 500 X 40 = 32,48.');
		const conEgresoMayor = { ...sobreCapacidad, oral: sub(739, 739, 739, 600, 40), oralMasAudiencias: 45, total: 45 };
		expect(texto([conEgresoMayor], 45)).toContain('600 / Capacidad máxima proporcional: 500 X 40 = 40,00.');
	});

	it('sin audiencias programadas, el subfactor queda en cero y lo dice', () => {
		const t = texto([{ ...civil, audiencias: null, oralMasAudiencias: 21.9756, total: 21.9756 }], 21.9756);
		expect(t).toContain('no se registraron audiencias programadas en el período; el puntaje del subfactor es de 0,00.');
		expect(t).toContain('ATENCIÓN DE AUDIENCIAS PROGRAMADAS: 21,98.');
	});

	it('penal oral: como su formato de penales del circuito, con la conciliación; las cifras no cambian', () => {
		const t = texto([penalCircuito], 32.7676);
		expect(t).toContain('La calificación del factor eficiencia o rendimiento se realiza con la información');
		expect(t).toContain(
			'procesos – sin contar los procesos ingresados durante el último trimestre, ni las acciones de tutela y los incidentes de desacato, ' +
				'que al finalizar el período estén dentro de los términos para ser fallados; Egreso base para calificación: 25 procesos ' +
				'−contabilizado doble el egreso por conciliación−.'
		);
		expect(t).toContain('25 / Carga proporcional: 36,01 X 40 = 27,77.');
		// Coma después de las atendidas y el puntaje en el mismo párrafo.
		expect(t).toMatch(/efectivamente atendidas: 28, audiencias aplazadas[^\n]+\. PUNTAJE DEL SUBFACTOR:/);
		expect(t).not.toContain('SISTEMA ORAL');
		expect(t).toContain('TOTAL FACTOR EFICIENCIA O RENDIMIENTO: 32,77.');
	});

	it('penal del circuito oral y escrito: artículo 104, como su formato', () => {
		const d = { ...penalCircuito, conEscritos: true, escrito: sub(71, 71, 71, 71, 45), total: 38.8838 };
		expect(plantillaSugerida(d)).toBe('penalOralEscrito');
		const t = texto([d], 38.8838);
		expect(t).toContain('se realiza con la información');
		expect(t).toContain('FACTOR EFICIENCIA O RENDIMIENTO SISTEMA ORAL');
		expect(t).toContain(
			'sin contar los procesos ingresados durante el último trimestre, ni los del área escritural y las tutelas, que se califican ' +
				'aparte conforme a lo establecido en el artículo 104 del Acuerdo PSAA16-10618; Egreso base para calificación: 25 procesos ' +
				'−contabilizado doble el egreso por conciliación−.'
		);
		expect(t).toMatch(/efectivamente atendidas: 28 - audiencias aplazadas[^\n]+\. PUNTAJE DEL SUBFACTOR:/);
		expect(t).toContain('FACTOR EFICIENCIA O RENDIMIENTO SISTEMA ESCRITURAL – TUTELAS');
		expect(t).toContain(
			'71 procesos – sin contar los procesos ingresados durante el último trimestre, las acciones de tutela y los incidentes de desacato ' +
				'que al finalizar el período estén dentro de los términos para ser fallados, conforme lo establece el Acuerdo PSAA16-10618; ' +
				'Egreso base para calificación: 71 procesos −contabilizado doble el egreso por conciliación−.'
		);
		expect(t).toContain('TOTAL FACTOR EFICIENCIA O RENDIMIENTO SISTEMA ESCRITURAL: 45,00.');
		expect(t).toContain(
			'Conforme con lo establecido en el artículo 104 del Acuerdo 16-10618, para la evaluación integral de los Juzgados, se toma la ponderación'
		);
		expect(t).not.toMatch(/demandas|artículos 62 y 104/);
	});

	it('penal municipal sin garantías oral y escrito: artículo 62 y "se realizó con base en", como su formato', () => {
		const d = {
			...penalCircuito,
			nombre: 'JUZGADO 001 PENAL MUNICIPAL CON FUNCIÓN DE CONOCIMIENTO DE PRUEBA',
			especialidad: 'PenalConocimiento',
			categoria: 'Municipal',
			conEscritos: true,
			escrito: sub(71, 71, 71, 71, 45),
			total: 38.8838,
		};
		expect(plantillaSugerida(d)).toBe('penalSinGarantiasOralEscrito');
		const t = texto([d], 38.8838);
		expect(t).toContain('se realizó con base en la información');
		expect(t).toContain('ni los del área escritural y las tutelas, que se califican aparte conforme a lo establecido en el artículo 104');
		expect(t).toMatch(/efectivamente atendidas: 28, audiencias aplazadas[^\n]+\. PUNTAJE DEL SUBFACTOR:/);
		expect(t).toContain(
			'Conforme con lo establecido en el artículo 62 del Acuerdo 16-10618, para la evaluación integral de los Juzgados, se toma la ponderación'
		);
	});

	it('penal municipal con garantías: respuesta efectiva y control de garantías, como su formato', () => {
		const t = texto([penalMixto], 40.0527, 'masculino');
		expect(t).toContain('se realiza con la información');
		expect(t).toContain('SUBFACTOR RESPUESTA EFECTIVA A LA DEMANDA DE JUSTICIA:');
		expect(t).toContain(
			'sin contar los procesos ingresados durante el último trimestre, ni las acciones de tutela y los incidentes de desacato, que al ' +
				'finalizar el período estén dentro de los términos para ser fallados y el área de control de garantías que se califica aparte ' +
				'conforme a lo establecido en el artículo 62 del Acuerdo PSAA16-10618; Egreso base para calificación: 231 procesos ' +
				'−contabilizado doble el egreso por conciliación−.'
		);
		expect(t).toContain('SUBFACTOR CONTROL DE GARANTÍAS:');
		expect(t).toContain('PONDERACIÓN');
		expect(t).toContain(
			'Conforme con lo establecido en el Acuerdo 16-10618, para la evaluación integral de los Juzgados Penales Municipales Mixtos, se toma la ponderación'
		);
		expect(t).toContain('35,11 + 45,00; suman: 80,11; promedio: 40,05.');
		expect(t).not.toMatch(/Promiscuo|demandas/);
		// Sin carga de control de garantías, lo dice como el modelo de la consejera.
		const sinGarantias = texto([{ ...penalMixto, garantias: vacio, total: 35.1054 }], 35.1054, 'masculino');
		expect(sinGarantias).toContain('El funcionario, durante este período, no tuvo carga de control de garantías.');
		expect(sinGarantias).toContain('para la evaluación integral de los Juzgados Penales Municipales Mixtos');
	});

	it('control de garantías oral y escrito: agrega el párrafo del sistema escritural', () => {
		const t = texto([garantiasConEscritos], 42.2951, 'masculino');
		expect(t).toContain('- Factor eficiencia o rendimiento para control de garantías:');
		expect(t).toContain('- Factor eficiencia o rendimiento sistema escritural: Carga total del despacho: 20 procesos');
	});

	it('con días en otro despacho, los descuentos no repiten el comienzo de la frase', () => {
		const d = { ...penalCircuito, diasLaborados: 15, descuentos: 'dos (2) días de incapacidad (del 01/09/2025 al 02/09/2025)' };
		const t = delJuzgado(d);
		expect(t).toContain(
			'se descontaron 211 días correspondientes a su desempeño en otro despacho. Además, para calcular los días laborados se descontaron dos (2) días de incapacidad (del 01/09/2025 al 02/09/2025).'
		);
	});

	it('una ausencia en días sin estadística se dice aparte de los días en otro despacho', () => {
		const ausenciasDetalle = [{ novedadId: 'inc', dias: 5, descripcion: 'incapacidad (del 01/01/2025 al 17/01/2025)' }];
		const ausencias = 'cinco (5) días de incapacidad (del 01/01/2025 al 17/01/2025)';
		const t = delJuzgado({ ...penalCircuito, diasLaborados: 15, ausenciasDetalle, ausencias });
		expect(t).toContain(
			'se descontaron 206 días correspondientes a su desempeño en otro despacho y cinco (5) días de incapacidad (del 01/01/2025 al 17/01/2025).'
		);
		// Si la ausencia cubre todos los días fuera, no se habla de otro despacho.
		const toda = delJuzgado({ ...penalCircuito, diasLaborables: 223, diasLaborados: 15, ausenciasDetalle, ausencias });
		expect(toda).toContain('por la funcionaria se descontaron cinco (5) días de incapacidad (del 01/01/2025 al 17/01/2025).');
		expect(toda).not.toContain('otro despacho');
		// Si no cabe en los días fuera, queda como antes.
		const grande = delJuzgado({ ...penalCircuito, diasLaborables: 226, diasLaborados: 15, ausenciasDetalle, ausencias });
		expect(grande).toContain('se descontaron 2 días correspondientes a su desempeño en otro despacho.');
	});

	it('no lleva nada de la redacción del despacho 2', () => {
		const t = texto(
			[ventaquemada, motavita, familia, garagoa, garantias, penalCircuito, penalMixto, garantiasConEscritos, ejecucion, civil],
			40
		);
		expect(t).not.toMatch(/parágrafo 2|literal [ab] del artículo 39|como el egreso supera/);
		expect(t).not.toMatch(/\(\d+ \+ \d+ \+ \d+\) \/ \d+ X 5/);
		expect(t).not.toMatch(/\d,\d{3,}/);
	});

	it('nada queda sin llenar ni con decimales de más', () => {
		const t = texto(
			[ventaquemada, motavita, familia, garagoa, garantias, penalCircuito, penalMixto, garantiasConEscritos, ejecucion, civil],
			40
		);
		expect(t).not.toMatch(/\d[.,]\d{5,}/);
		expect(t).not.toContain('undefined');
		expect(t).not.toContain('NaN');
		expect(t).not.toContain('//');
	});

	it('el texto queda ordenado: sin espacios de más ni palabras repetidas', () => {
		const todos = [civil, ventaquemada, motavita, familia, garagoa, garantias, penalCircuito, penalMixto, garantiasConEscritos, ejecucion];
		for (const genero of ['femenino', 'masculino'] as const) {
			for (const d of [...todos.map((x) => [x]), todos]) {
				for (const linea of texto(d, 40, genero).split('\n')) {
					expect(linea, linea).not.toMatch(/ {2}/);
					expect(linea, linea).not.toMatch(/ [,.:;]/);
					expect(linea, linea).not.toMatch(/^\s|\s$/);
					expect(linea, linea).not.toMatch(/(?<!\p{L})(\p{L}{3,}) \1(?!\p{L})/iu);
				}
			}
		}
	});
});
