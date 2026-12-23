import { describe, expect, it } from 'vitest';
import { cortesDelNombre, desgloseEgreso, fraseDescuentos, separarEn, separarNombre } from './datos';

describe('frase de los días descontados', () => {
	const fecha = (s: string) => new Date(`${s}T00:00:00Z`);
	it('"un (1) día" y "veintiún (21) días", no "uno (1) día"', () => {
		expect(fraseDescuentos([{ type: 'incapacidad', from: fecha('2025-10-17'), to: fecha('2025-10-19'), diasDescontables: 1 }])).toBe(
			'un (1) día de incapacidad (del 17/10/2025 al 19/10/2025)'
		);
		expect(fraseDescuentos([{ type: 'vacaciones', from: fecha('2025-01-02'), to: fecha('2025-01-31'), diasDescontables: 21 }])).toBe(
			'veintiún (21) días de vacaciones (del 02/01/2025 al 31/01/2025)'
		);
	});

	it('vacaciones y licencias con 0 días descontables salen con sus días hábiles; las demás, no', () => {
		const novedades = [
			{ type: 'vacaciones', from: fecha('2025-07-01'), to: fecha('2025-07-21'), diasDescontables: 0, days: 15 },
			{ type: 'licencia', from: fecha('2025-09-01'), to: fecha('2025-09-03'), diasDescontables: 0, days: 3 },
			{ type: 'comision', from: fecha('2025-10-01'), to: fecha('2025-10-02'), diasDescontables: 0, days: 2 },
		];
		expect(fraseDescuentos(novedades)).toBe(
			'quince (15) días de vacaciones (del 01/07/2025 al 21/07/2025) y tres (3) días de licencia (del 01/09/2025 al 03/09/2025)'
		);
	});

	it('las del mismo tipo van juntas, y un solo día se escribe con su fecha', () => {
		const novedades = [
			{ type: 'vacaciones', from: fecha('2025-01-01'), to: fecha('2025-01-09'), diasDescontables: 5 },
			{ type: 'permiso-ejrlb', from: fecha('2025-11-20'), to: fecha('2025-11-20'), diasDescontables: 1 },
			{ type: 'permiso-ejrlb', from: fecha('2025-12-15'), to: fecha('2025-12-15'), diasDescontables: 1 },
			{ type: 'vacaciones', from: fecha('2025-12-22'), to: fecha('2025-12-31'), diasDescontables: 7 },
		];
		expect(fraseDescuentos(novedades)).toBe(
			'doce (12) días de vacaciones (del 01/01/2025 al 09/01/2025 y del 22/12/2025 al 31/12/2025) y dos (2) días de permiso ' +
				'para actividades de la Escuela Judicial Rodrigo Lara Bonilla (el 20/11/2025 y el 15/12/2025)'
		);
		expect(fraseDescuentos([novedades[1]])).toBe(
			'un (1) día de permiso para actividades de la Escuela Judicial Rodrigo Lara Bonilla (el 20/11/2025)'
		);
	});
});

describe('nombre del funcionario: viene del sistema, solo se elige dónde se parte', () => {
	it('la propuesta deja las dos últimas palabras como apellidos', () => {
		expect(separarNombre('ANA MARIA PEREZ GOMEZ')).toEqual({ nombres: 'ANA MARIA', apellidos: 'PEREZ GOMEZ' });
		expect(separarNombre('ANA PEREZ')).toEqual({ nombres: 'ANA', apellidos: 'PEREZ' });
	});

	it('ofrece todas las formas de partirlo sin cambiar ninguna letra', () => {
		const cortes = cortesDelNombre('ANA MARIA DE LA HOZ');
		expect(cortes).toHaveLength(4);
		expect(cortes.find((c) => c.palabrasApellidos === 3)).toEqual({ palabrasApellidos: 3, nombres: 'ANA MARIA', apellidos: 'DE LA HOZ' });
		for (const c of cortes) expect(`${c.nombres} ${c.apellidos}`).toBe('ANA MARIA DE LA HOZ');
	});

	it('rechaza un corte que deje vacíos los nombres o los apellidos', () => {
		expect(separarEn('ANA PEREZ', 0)).toBeNull();
		expect(separarEn('ANA PEREZ', 2)).toBeNull();
		expect(separarEn('ANA PEREZ', 1.5)).toBeNull();
		expect(cortesDelNombre('ANA')).toEqual([]);
	});
});

describe('desglose del egreso: tutelas reconocidas por su categoría', () => {
	// Cifras de un juzgado promiscuo de familia (2025) tras volver a cargar su consolidado:
	// las filas de tutelas quedan como oral hasta que se regenera una calificación.
	const fila = (clase: 'oral' | 'tutelas' | 'escrito', categoria: string, egresoEfectivo: number, conciliaciones = 0) => ({
		clase,
		categoria,
		egresoEfectivo,
		conciliaciones,
	});
	const recienCargadas = [
		fila('oral', 'Primera y Única Instancia Familia - Oral', 116, 23),
		fila('oral', 'Segunda Instancia  Familia - Oral', 81),
		fila('oral', 'Procesos iniciados después de un proceso decidido por el despacho', 3),
		fila('oral', 'Primera Instancia Conocimiento - Ley 1098', 3),
		fila('oral', 'Movimiento de Tutelas', 112),
		fila('oral', 'MOVIMIENTO DE IMPUGNACIONES', 20),
		fila('oral', 'Incidentes de Desacato', 19),
		fila('oral', 'Consultas Incidentes de Desacato', 2),
	];

	it('separa las tutelas aunque la fila siga marcada como oral', () => {
		expect(desgloseEgreso(recienCargadas, 379, 'oral', true)).toEqual({ principal: 203, tutelas: 153, conciliaciones: 23 });
	});

	it('da lo mismo si ya estaban reclasificadas', () => {
		const reclasificadas = recienCargadas.map((r) =>
			r.egresoEfectivo === 112 || r.egresoEfectivo === 20 || r.egresoEfectivo === 19 || r.egresoEfectivo === 2
				? { ...r, clase: 'tutelas' as const }
				: r
		);
		expect(desgloseEgreso(reclasificadas, 379, 'oral', true)).toEqual({ principal: 203, tutelas: 153, conciliaciones: 23 });
	});

	it('si las cifras no cuadran con el egreso guardado, no se desglosa', () => {
		expect(desgloseEgreso(recienCargadas, 400, 'oral', true)).toBeNull();
	});
});
