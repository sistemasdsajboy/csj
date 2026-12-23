import { describe, expect, it } from 'vitest';
import { cargoAgenda, filaAgenda, filasAgenda, periodoAgenda, romano, type EntradaAgenda } from './agenda';

const utc = (a: number, m: number, d: number) => new Date(Date.UTC(a, m - 1, d));

const base: EntradaAgenda = {
	nombre: 'MARÍA DE PRUEBA PÉREZ',
	genero: 'femenino',
	periodo: 2025,
	integral: { cargoCarrera: { cargo: 'Juez Administrativo', municipio: 'TUNJA', distrito: 'TUNJA' } },
	juzgado: 'JUZGADO 011 ADMINISTRATIVO DE TUNJA',
	numeroDespacho: 1,
};

describe('agenda de la sesión de Sala (despacho 1)', () => {
	it('arma las dos columnas al pie de la letra de la plantilla', () => {
		const f = filaAgenda(base);
		expect(f.izquierda).toBe(
			'Calificación de servicios de la doctora María de Prueba Pérez, en su condición de Jueza Administrativo de Tunja, en propiedad, correspondiente al período comprendido entre el 1° de enero y el 31 de diciembre de 2025. Despacho I.\u00a0\u00a0'
		);
		expect(f.derecha).toBe(
			'El Consejo Seccional aprueba, por unanimidad, la calificación integral de servicios de la doctora María de Prueba Pérez, en su condición de Jueza Administrativo de Tunja, en propiedad, correspondiente al período comprendido entre el 1° de enero y el 31 de diciembre de 2025 y dispone emitir el correspondiente acto administrativo. '
		);
		expect(f.avisos).toEqual([]);
	});

	it('el doctor, y sin género la forma doble con aviso', () => {
		expect(filaAgenda({ ...base, genero: 'masculino' }).izquierda).toContain(
			'del doctor María de Prueba Pérez, en su condición de Juez Administrativo'
		);
		const sin = filaAgenda({ ...base, genero: null });
		expect(sin.izquierda).toContain('del (de la) doctor (a) María de Prueba Pérez, en su condición de Juez (a) Administrativo');
		expect(sin.avisos).toContain('Falta el género: el texto sale con "(a)".');
	});

	it('el período digitado en la calificación integral, no siempre el año completo', () => {
		const f = filaAgenda({ ...base, integral: { ...base.integral, periodoDesde: utc(2025, 1, 11), periodoHasta: utc(2025, 12, 31) } });
		expect(f.izquierda).toContain('correspondiente al período comprendido entre el 11 de enero y el 31 de diciembre de 2025. Despacho I.');
		expect(periodoAgenda(utc(2025, 1, 1), utc(2025, 8, 20))).toBe('entre el 1° de enero y el 20 de agosto de 2025');
		expect(periodoAgenda(utc(2024, 12, 1), utc(2025, 1, 31))).toBe('entre el 1° de diciembre de 2024 y el 31 de enero de 2025');
	});

	describe('cargo', () => {
		it('sin "Juez" repetido y con el municipio', () => {
			const c = (cargo: string, municipio = 'GUATEQUE') =>
				cargoAgenda({ genero: 'masculino', juzgado: null, integral: { cargoCarrera: { cargo, municipio, distrito: null } } }).cargo;
			expect(c('PROMISCUO MUNICIPAL')).toBe('Juez Promiscuo Municipal de Guateque');
			expect(c('JUEZ PROMISCUO MUNICIPAL')).toBe('Juez Promiscuo Municipal de Guateque');
			expect(c('Jueza Promiscuo Municipal de Guateque')).toBe('Juez Promiscuo Municipal de Guateque');
			expect(c('DE FAMILIA', 'CHIQUINQUIRÁ')).toBe('Juez de Familia de Chiquinquirá');
			expect(c('PENAL MUNICIPAL CON FUNCIÓN DE CONTROL DE GARANTÍAS', 'TUNJA')).toBe(
				'Juez Penal Municipal con Función de Control de Garantías de Tunja'
			);
		});

		it('sin cargo en carrera, el del juzgado, con aviso', () => {
			const f = filaAgenda({ ...base, integral: null, juzgado: 'JUZGADO 002 PROMISCUO MUNICIPAL DE GUATEQUE' });
			expect(f.cargo).toBe('Jueza Promiscuo Municipal de Guateque');
			expect(f.avisos).toContain('Falta el cargo en carrera: se tomó del nombre del juzgado.');
		});

		it('sin cargo ni juzgado queda pendiente', () => {
			const f = filaAgenda({ ...base, integral: null, juzgado: null });
			expect(f.cargo).toContain('[Pendiente: cargo en carrera]');
			expect(f.avisos).toContain('Falta el cargo en carrera.');
		});
	});

	it('el número del despacho en romanos', () => {
		expect(romano(1)).toBe('I');
		expect(romano(2)).toBe('II');
		expect(romano(4)).toBe('IV');
		expect(filaAgenda({ ...base, numeroDespacho: 2 }).izquierda).toContain('Despacho II.');
	});

	it('en orden alfabético por el nombre', () => {
		const filas = filasAgenda([
			{ ...base, nombre: 'ZOILA PRUEBA' },
			{ ...base, nombre: 'ÁNGELA PRUEBA' },
			{ ...base, nombre: 'BEATRIZ PRUEBA' },
		]);
		expect(filas.map((f) => f.nombre)).toEqual(['Ángela Prueba', 'Beatriz Prueba', 'Zoila Prueba']);
	});
});
