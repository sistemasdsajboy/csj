import { describe, expect, it } from 'vitest';
import {
	calidadPropuesta,
	comparaFuncionario,
	estadoCalidad,
	leerControlCalidad,
	leerFilasControlCalidad,
	lecturaDeFilas,
	parecidoJuzgado,
	providenciasDe,
	puntajeDe,
} from './control-calidad';

const ENCABEZADO = [
	'FUNCIONARIO',
	'JUZGADO ',
	'CATEGORIA ',
	'CIRCUITO',
	'NO.',
	'No. PROCESO',
	'CLASE PROCESO',
	'PROVIDENCIA',
	'FECHA PROVIDENCIA',
	'CALIFICADOR',
	'MAGISTRADO/JUEZ',
	'SEMESTRE',
	'SORTEO ',
	'RECIBIDO',
	'PENDIENTE',
	'PARA CORREGIR',
	'REQUERIMIENTO ',
	'LISTA',
	'PUNTAJE',
	'OBSERVACIÓN',
	'EXTCSJBOY',
	'REQUERIMIENTO',
];

const fila = (
	funcionario: string,
	juzgado: string,
	puntaje: unknown,
	pendiente = 'NO',
	oficio = '',
	fecha: unknown = new Date(Date.UTC(2025, 5, 1))
) => {
	const f: unknown[] = Array(ENCABEZADO.length).fill(null);
	f[0] = funcionario;
	f[1] = juzgado;
	f[8] = fecha;
	f[14] = pendiente;
	f[18] = puntaje;
	f[20] = oficio;
	return f;
};

describe('lectura del archivo de control de calidad', () => {
	it('cuenta las providencias con puntaje que no están pendientes, o pendientes con el oficio en OK', () => {
		const l = leerControlCalidad([
			{
				name: 'CALIDAD JUECES ',
				data: [
					ENCABEZADO,
					fila('MARTA LUCIA PEÑA PEÑA', 'JUZGADO SEXTO PENAL MUNICIPAL', 40),
					fila('MARTA LUCIA PEÑA PEÑA', 'JUZGADO SEXTO PENAL MUNICIPAL', 42, 'SI', 'EXTCSJBOY26-1047 (4)'),
					fila('MARTA LUCIA PEÑA PEÑA', 'JUZGADO SEXTO PENAL MUNICIPAL', 38, 'SI', 'EXTCSJBOY26-6915 (5)OK'),
					fila('MARTA LUCIA PEÑA PEÑA', 'JUZGADO SEXTO PENAL MUNICIPAL', null, 'SI', '', '2025-07-15'),
					fila('MARTA LUCIA PEÑA PEÑA', 'JUZGADO SEXTO PENAL MUNICIPAL', 'R'),
				],
			},
			{ name: 'CALIDAD EMPLEADOS', data: [ENCABEZADO, fila('UN EMPLEADO', 'JUZGADO X', 40)] },
			{ name: 'Hoja1', data: [ENCABEZADO, fila('RUTH ELENA MORA DIAZ', 'Juzgado Segundo de Familia', 30, 'NO', '', '10/12/2025')] },
		])!;
		expect(l.providencias.map((p) => p.puntaje)).toEqual([40, 38, 30]);
		expect(l.pendientes).toBe(1);
		expect(l.fueraDeRango).toBe(1);
		expect(l.periodo).toBe(2025);
		expect(l.providencias.some((p) => p.funcionario === 'UN EMPLEADO')).toBe(false);
	});

	it('sin la hoja con su encabezado no lee nada', () => {
		expect(leerControlCalidad([{ name: 'Hoja1', data: [['NOMBRE', 'VALOR']] }])).toBeNull();
	});
});

describe('emparejamiento', () => {
	it('reconoce el nombre del funcionario con otro orden, palabras de menos o una letra distinta', () => {
		expect(comparaFuncionario('MARTA LUCIA PEÑA PEÑA', 'Marta Lucía Peña Peña')).toBe('igual');
		expect(comparaFuncionario('TOMAS RINCON VEGA', 'LUIS TOMAS RINCON VEGA')).toBe('igual');
		expect(comparaFuncionario('PABLO ANDRES KRAMER SUAREZ', 'PABLO ANDRES SUAREZ KRAMMER')).toBe('parecido');
		expect(comparaFuncionario('NOHRA MILENA CUSBA GARCIA', 'NOHAR MILENA CUSBA GARCIA')).toBe('parecido');
		expect(comparaFuncionario('SARA YOLINA VERNAL ROSO', 'SARA YOLIMA BERNAL ROZO')).toBe('parecido');
		expect(comparaFuncionario('ANA LUCIA TORRES TORRES', 'ANA MARIELA SOTO QUINCHE')).toBeNull();
		expect(comparaFuncionario('JUAN PEREZ', 'JUAN PERES')).toBeNull();
	});

	it('el nombre parecido solo se usa si no hay uno igual y es uno solo', () => {
		const p = (funcionario: string) => ({ funcionario, juzgado: 'J', puntaje: 40, anio: 2025 });
		expect(providenciasDe([p('NOHRA MILENA CUSBA GARCIA')], 'NOHAR MILENA CUSBA GARCIA').comoAparece).toBe('NOHRA MILENA CUSBA GARCIA');
		expect(providenciasDe([p('NOHRA MILENA CUSBA GARCIA'), p('NOHAR MILENA CUSBA GARCIA')], 'NOHAR MILENA CUSBA GARCIA')).toEqual({
			providencias: [p('NOHAR MILENA CUSBA GARCIA')],
			comoAparece: null,
		});
		expect(providenciasDe([p('JOSE LUIS CANO PEREZ'), p('JOSE LUIS CANO PERES')], 'JOSE LUIS CANO PEREA').providencias).toEqual(
			[]
		);
	});

	it('juzgados: números en palabras o en cifras, nombres abreviados, y números distintos no coinciden', () => {
		expect(
			parecidoJuzgado('JUZGADO SEGUNDO PEQUEÑAS CAUSAS', 'JUZGADO 002 DE PEQUENAS CAUSAS Y COMPETENCIA MULTIPLE DE TUNJA')
		).toBeGreaterThan(0.9);
		expect(parecidoJuzgado('JUZGADO CUARTO CIVIL MUNICIPAL TUNJA', 'JUZGADO 004 CIVIL DEL CIRCUITO DE TUNJA')).toBeLessThan(
			parecidoJuzgado('JUZGADO CUARTO CIVIL MUNICIPAL TUNJA', 'JUZGADO 004 CIVIL MUNICIPAL DE TUNJA')
		);
		expect(parecidoJuzgado('JUZGADO SEPTIMO ADMINISTRATIVO DE TUNJA', 'JUZGADO 011 ADMINISTRATIVO DE TUNJA')).toBe(0);
	});
});

describe('propuesta para una calificación', () => {
	const p = (juzgado: string, puntaje: number) => ({ funcionario: 'X', juzgado, puntaje, anio: 2025 });

	it('con un juzgado no cuenta lo de otro juzgado y lo avisa; si nada coincide, cuenta todo', () => {
		const juzgado = [{ despachoId: 'a', nombre: 'JUZGADO 004 CIVIL DEL CIRCUITO DE TUNJA' }];
		const r = calidadPropuesta(
			[p('JUZGADO CUARTO CIVIL DEL CIRCUITO DE TUNJA', 38), p('JUZGADO 4 CIVIL CTO TUNJA', 38), p('', 36)],
			juzgado
		)!;
		expect(r.juzgados).toEqual([expect.objectContaining({ despachoId: null, formularios: 2, suma: 76 })]);
		expect(r.avisos).toEqual([expect.stringContaining('"sin juzgado"')]);
		expect(r.avisos[0]).toContain('No se contaron');
		const todo = calidadPropuesta([p('', 36), p('OTRO', 40)], juzgado)!;
		expect(todo.juzgados[0]).toEqual(expect.objectContaining({ formularios: 2, suma: 76 }));
		expect(todo.avisos[0]).toContain('Se contaron');
	});

	it('con varios juzgados reparte por juzgado y no cuenta lo que no puede asignar', () => {
		const r = calidadPropuesta(
			[
				p('JUZGADO CUARTO CIVIL MUNICIPAL TUNJA', 40),
				p('JUZGADO CUARTO CIVIL MUNICIPAL TUNJA', 38),
				p('JUZGADO CUARTO CIVIL DEL CIRCUITO DE TUNJA', 34),
				p('', 30),
			],
			[
				{ despachoId: 'm', nombre: 'JUZGADO 004 CIVIL MUNICIPAL DE TUNJA' },
				{ despachoId: 'c', nombre: 'JUZGADO 004 CIVIL DEL CIRCUITO DE TUNJA' },
			]
		)!;
		expect(r.juzgados.map((j) => [j.despachoId, j.formularios, j.suma])).toEqual([
			['m', 2, 78],
			['c', 1, 34],
		]);
		expect(r.avisos[0]).toContain('no se pudieron asignar');
	});

	it('sin providencias no propone nada', () => {
		expect(calidadPropuesta([], [{ despachoId: 'a', nombre: 'J' }])).toBeNull();
	});
});

describe('todas las columnas del control de calidad', () => {
	it('lee cada fila con sus columnas, la de empleados aparte, y no pierde lo que no es fecha ni puntaje', () => {
		const f = fila('MARTA LUCIA PEÑA PEÑA', ' JUZGADO SEXTO  PENAL MUNICIPAL ', 'R', 'NO', 'EXTCSJBOY26-1 (4)OK', '1y2/11/2025');
		f[5] = '2025-00191';
		f[11] = 2;
		f[21] = 'REQ-1';
		const filas = leerFilasControlCalidad([
			{ name: 'CALIDAD JUECES', data: [ENCABEZADO, f, fila('', 'JUZGADO X', 40), fila('OTRO JUEZ', 'JUZGADO Y', '39,5', 'SI', '', new Date(2025, 5, 1))] },
			{ name: 'CALIDAD EMPLEADOS', data: [ENCABEZADO, fila('UN EMPLEADO', 'JUZGADO X', 40)] },
		])!;
		expect(filas).toHaveLength(3);
		expect(filas[0]).toMatchObject({
			tipo: 'juez',
			funcionario: 'MARTA LUCIA PEÑA PEÑA',
			juzgado: 'JUZGADO SEXTO PENAL MUNICIPAL',
			proceso: '2025-00191',
			semestre: '2',
			fechaProvidencia: null,
			fechaTexto: '1y2/11/2025',
			puntaje: null,
			puntajeTexto: 'R',
			oficio: 'EXTCSJBOY26-1 (4)OK',
			requerimientoOficio: 'REQ-1',
		});
		// La librería de Excel da las fechas a medianoche de la hora local; se guardan como el mismo día.
		expect(filas[1]).toMatchObject({ puntaje: 39.5, pendiente: 'SI', fechaProvidencia: new Date(Date.UTC(2025, 5, 1)) });
		expect(filas[2]).toMatchObject({ tipo: 'empleado', funcionario: 'UN EMPLEADO' });
		// Para la calidad de los jueces no cuentan los empleados, ni lo pendiente, ni el puntaje que no es número.
		const l = lecturaDeFilas(filas);
		expect(l.providencias).toHaveLength(0);
		expect(l.pendientes).toBe(1);
		expect(l.fueraDeRango).toBe(1);
	});

	it('qué cuenta: con puntaje y sin pendiente, o pendiente con el oficio en OK', () => {
		const e = (puntaje: number | null, pendiente: string | null, oficio: string | null = null, puntajeTexto: string | null = null) =>
			estadoCalidad({ puntaje, pendiente, oficio, puntajeTexto });
		expect(e(40, 'NO')).toBe('cuenta');
		expect(e(40, null)).toBe('cuenta');
		expect(e(40, 'SI')).toBe('pendiente');
		expect(e(40, 'si', 'EXTCSJBOY26-6915 (5)OK')).toBe('cuenta');
		expect(e(null, 'NO')).toBe('sinPuntaje');
		expect(e(null, 'NO', null, 'R')).toBe('fueraDeRango');
	});

	it('el puntaje: de 0 a 42, con coma o punto', () => {
		expect(puntajeDe('39,5')).toEqual({ puntaje: 39.5, puntajeTexto: null });
		expect(puntajeDe(42)).toEqual({ puntaje: 42, puntajeTexto: null });
		expect(puntajeDe(43)).toEqual({ puntaje: null, puntajeTexto: '43' });
		expect(puntajeDe('  ')).toEqual({ puntaje: null, puntajeTexto: null });
	});
});
