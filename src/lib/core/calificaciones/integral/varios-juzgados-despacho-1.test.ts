import type { CalificacionIntegral, FactoresJuzgado } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { calcularIntegral } from './integral';
import { factoresDe, revisarCompletitud, seccionesMotivacion, type EntradaDocumento } from './documento';
import type { DespachoEficiencia, SubfactorEficiencia } from './motivacion-eficiencia';
import { conVariosJuzgados, motivacionVariosJuzgadosDespacho1, ponderarPorDias } from './varios-juzgados-despacho-1';

// Las cifras del modelo de dos despachos: 61 y 74 días laborados, eficiencia 39,20 y 28,31.
const sub = (total: number): SubfactorEficiencia => ({
	cargaDespacho: 100,
	cargaFuncionario: 100,
	cargaProporcional: 100,
	egreso: 100,
	total,
	desglose: null,
});
const despacho = (d: Partial<DespachoEficiencia> & Pick<DespachoEficiencia, 'despachoId' | 'nombre'>): DespachoEficiencia => ({
	desde: new Date(Date.UTC(2025, 0, 1)),
	hasta: new Date(Date.UTC(2025, 11, 31)),
	especialidad: 'Civil',
	categoria: 'Municipal',
	diasHabilesDespacho: 227,
	diasLaborables: 227,
	diasLaborados: 227,
	descuentos: null,
	cargaEfectivaTotal: 0,
	egresoEfectivoTotal: 0,
	capacidad: 1000,
	conEscritos: false,
	esGarantias: false,
	oral: sub(0),
	escrito: sub(0),
	garantias: sub(0),
	audiencias: null,
	oralMasAudiencias: 0,
	total: 0,
	...d,
});
const a = despacho({
	despachoId: 'a',
	nombre: 'JUZGADO 001 CIVIL MUNICIPAL DE PRUEBA',
	hasta: new Date(Date.UTC(2025, 7, 31)),
	diasLaborables: 153,
	diasLaborados: 61,
	oral: sub(39.2),
	total: 39.2,
});
const b = despacho({
	despachoId: 'b',
	nombre: 'JUZGADO 002 CIVIL MUNICIPAL DE PRUEBA',
	desde: new Date(Date.UTC(2025, 8, 1)),
	diasLaborables: 74,
	diasLaborados: 74,
	oral: sub(28.31),
	total: 28.31,
});
const ponderada = (39.2 * 61 + 28.31 * 74) / 135;

const juzgado = (j: Partial<FactoresJuzgado> & Pick<FactoresJuzgado, 'despachoId'>): FactoresJuzgado => ({
	calidadFormularios: null,
	calidadSuma: null,
	calidadArticulo29: null,
	organizacionOpcion: null,
	organizacionPuntaje: null,
	organizacionFechaVisita: null,
	circuito: null,
	formularioOrganizacion: null,
	...j,
});
const juzgados = [
	juzgado({ despachoId: 'a', calidadFormularios: 10, calidadSuma: 395, organizacionOpcion: 'sinAmbos' }),
	juzgado({ despachoId: 'b', calidadFormularios: 9, calidadSuma: 370.98, organizacionOpcion: 'sinEscuela' }),
];

const integral = (i: Partial<CalificacionIntegral> = {}) =>
	({
		fechaSala: null,
		cargoCarrera: null,
		provisionalidad: [],
		calidadFormularios: null,
		calidadSuma: null,
		calidadArticulo29: null,
		organizacionFechaVisita: null,
		organizacionOpcion: null,
		organizacionPuntaje: null,
		oficioEscuela: null,
		circuito: null,
		formularioOrganizacion: null,
		juzgados,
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
		...i,
	}) as CalificacionIntegral;

const entrada = (i: Partial<CalificacionIntegral> = {}, despachos = [a, b]): EntradaDocumento => ({
	periodo: 2025,
	funcionario: { nombres: 'Nombre', apellidos: 'Apellido', cedula: '1', genero: 'femenino' },
	eficiencia: { despachos, ponderada },
	integral: integral(i),
	redaccion: 'despacho1',
});

const texto = (i: Partial<CalificacionIntegral> = {}) =>
	motivacionVariosJuzgadosDespacho1({ genero: 'femenino', integral: integral(i), despachos: [a, b], ponderada });

describe('ponderación por días laborados (artículo 5)', () => {
	it('da las cifras del modelo de dos despachos', () => {
		expect(
			ponderarPorDias([
				{ valor: 39.2, dias: 61 },
				{ valor: 28.31, dias: 74 },
			])!.toFixed(2)
		).toBe('33.23');
		expect(
			ponderarPorDias([
				{ valor: 39.5, dias: 61 },
				{ valor: 41.22, dias: 74 },
			])!.toFixed(2)
		).toBe('40.44');
		expect(
			ponderarPorDias([
				{ valor: 9, dias: 61 },
				{ valor: 10, dias: 74 },
			])!.toFixed(2)
		).toBe('9.55');
	});

	it('sin el dato de algún juzgado o sin días, no hay ponderado', () => {
		expect(
			ponderarPorDias([
				{ valor: 9, dias: 61 },
				{ valor: null, dias: 74 },
			])
		).toBeNull();
		expect(ponderarPorDias([{ valor: 9, dias: 0 }])).toBeNull();
	});

	it('la calificación integral usa calidad y organización ponderadas', () => {
		const f = factoresDe(entrada());
		expect(f.calidad!.toFixed(2)).toBe('40.44');
		expect(f.organizacion!.toFixed(2)).toBe('9.55');
		const r = calcularIntegral(f);
		expect(r.completa && r.entero).toBe(83);
	});

	it('solo aplica al despacho 1 con más de un juzgado con días', () => {
		expect(conVariosJuzgados(entrada())).toBe(true);
		expect(conVariosJuzgados(entrada({}, [a]))).toBe(false);
		expect(conVariosJuzgados({ ...entrada(), redaccion: 'despacho2' })).toBe(false);
		expect(conVariosJuzgados(entrada({}, [a, { ...b, diasLaborados: 0 }]))).toBe(false);
	});
});

describe('motivación con varios juzgados, como el modelo de dos despachos', () => {
	it('abre con la situación administrativa y la lista de juzgados', () => {
		expect(texto()[0]).toBe(
			'Durante el período a evaluar la funcionaria se desempeñó en propiedad, por traslado, en dos despachos judiciales: ' +
				'Juzgado Primero Civil Municipal de Prueba del 01/01/2025 al 31/08/2025 y en el Juzgado Segundo Civil Municipal de Prueba ' +
				'del 01/09/2025 al 31/12/2025.'
		);
	});

	it('un bloque por juzgado: calidad, organización y eficiencia, en ese orden', () => {
		const t = texto();
		const inicio = t.indexOf('JUZGADO 001 CIVIL MUNICIPAL DE PRUEBA:');
		expect(t.slice(inicio, inicio + 4)).toEqual([
			'JUZGADO 001 CIVIL MUNICIPAL DE PRUEBA:',
			'Período 01/01/2025 - 31/08/2025',
			'FACTOR CALIDAD',
			expect.stringContaining('10'),
		]);
		const bloque = t.slice(inicio, t.indexOf('JUZGADO 002 CIVIL MUNICIPAL DE PRUEBA:'));
		const orden = ['FACTOR CALIDAD', 'FACTOR ORGANIZACIÓN DEL TRABAJO', 'FACTOR EFICIENCIA O RENDIMIENTO'].map((x) => bloque.indexOf(x));
		expect(orden.every((n, k) => n > 0 && (k === 0 || n > orden[k - 1]))).toBe(true);
		expect(bloque.at(-1)).toBe('TOTAL FACTOR EFICIENCIA O RENDIMIENTO: 39,20.');
		// Los días que trabajó en el otro juzgado se explican en el de cada uno.
		expect(bloque.join('\n')).toContain('se descontaron 74 días correspondientes a su desempeño en otro despacho.');
	});

	it('termina con los puntajes ponderados de los tres factores', () => {
		const t = texto();
		const desde = t.indexOf('PUNTAJE PONDERADO FACTORES:');
		const fin = t.slice(desde);
		expect(fin.filter((x) => x.startsWith('PUNTAJE PONDERADO FACTOR '))).toEqual([
			'PUNTAJE PONDERADO FACTOR EFICIENCIA: 33,23',
			'PUNTAJE PONDERADO FACTOR CALIDAD: 40,44',
			'PUNTAJE PONDERADO FACTOR ORGANIZACIÓN DEL TRABAJO: 9,55',
		]);
		const [eficiencia, calidad, organizacion] = [2, 4, 6].map((n) => fin[n]);
		expect(eficiencia).toContain('Total días laborables: 227. Días totales laborados: 135; Días laborables en el Juzgado Primero');
		expect(eficiencia).toContain(': 39,20 / 135 * 61 = 17,71.');
		expect(eficiencia).toContain(': 28,31 / 135 * 74 = 15,52.');
		expect(eficiencia).toMatch(/TOTAL FACTOR EFICIENCIA O RENDIMIENTO: 33,23\.$/);
		expect(calidad).toContain(': 39,50 / 135 * 61 = 17,85.');
		expect(calidad).toMatch(/TOTAL FACTOR CALIDAD: 40,44\.$/);
		expect(organizacion).toContain(': 9,00 / 135 * 61 = 4,07.');
		expect(organizacion).toMatch(/TOTAL FACTOR ORGANIZACIÓN DEL TRABAJO: 9,55\.$/);
	});

	it('lo que falta de un juzgado queda marcado, sin inventar el ponderado', () => {
		const t = texto({ juzgados: [juzgados[0], juzgado({ despachoId: 'b' })] });
		expect(t).toContain('[Pendiente: digitar el número de formularios del factor calidad de este juzgado.]');
		expect(t).toContain('[Pendiente: elegir el puntaje de organización del trabajo de este juzgado.]');
		expect(t).toContain('PUNTAJE PONDERADO FACTOR CALIDAD: pendiente');
		expect(t.join('\n')).not.toContain('TOTAL FACTOR CALIDAD');
	});
});

describe('documento con varios juzgados', () => {
	it('la motivación va en una sección de situaciones administrativas, más publicaciones', () => {
		const s = seccionesMotivacion(entrada());
		expect(s.map((x) => x.titulo)).toEqual(['SITUACIONES ADMINISTRATIVAS', 'FACTOR PUBLICACIONES']);
	});

	it('avisa qué juzgado no tiene calidad u organización', () => {
		const avisos = revisarCompletitud(entrada({ juzgados: [juzgados[0], juzgado({ despachoId: 'b' })] })).join('\n');
		expect(avisos).toContain('JUZGADO 002 CIVIL MUNICIPAL DE PRUEBA');
		expect(avisos).not.toContain('JUZGADO 001 CIVIL MUNICIPAL DE PRUEBA');
	});
});
