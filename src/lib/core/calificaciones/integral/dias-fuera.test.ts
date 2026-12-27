import { describe, expect, it } from 'vitest';
import { ausenciasSinEstadistica, novedadesFueraDelTramo, tramosDelFuncionario } from './dias-fuera';

const f = (s: string) => new Date(`${s}T00:00:00.000Z`);
const reg = (despachoId: string, desde: string, hasta: string, funcionarioId = 'yo') => ({ despachoId, desde: f(desde), hasta: f(hasta), funcionarioId });
const nov = (id: string, type: string, from: string, to: string, days: number, diasDescontables: number, despachoId: string) => ({
	id,
	type,
	from: f(from),
	to: f(to),
	days,
	diasDescontables,
	despachoId,
});

// Juez municipal con estadística desde el 18 de enero (incapacidad del 1 al 17), que fue tres veces
// al circuito por encargo; la primera vez con una licencia de su cargo del 3 al 11 de abril.
const registros = [
	reg('mun', '2025-01-18', '2025-03-31'),
	reg('mun', '2025-04-01', '2025-04-02'),
	reg('cir', '2025-04-03', '2025-04-11'),
	reg('mun', '2025-04-12', '2025-07-09'),
	reg('cir', '2025-07-10', '2025-08-06'),
	reg('mun', '2025-08-07', '2025-08-12'),
	reg('cir', '2025-08-13', '2025-09-10'),
	reg('mun', '2025-09-11', '2025-12-31'),
	reg('mun', '2025-09-11', '2025-12-31', 'otro'),
];
const novedades = [
	nov('inc', 'incapacidad', '2025-01-01', '2025-01-17', 5, 0, 'mun'),
	nov('lic', 'licencia', '2025-04-03', '2025-04-11', 7, 0, 'mun'),
	nov('com', 'comision', '2025-05-29', '2025-06-02', 2, 2, 'mun'),
	nov('enc', 'otras', '2025-07-10', '2025-08-06', 20, 0, 'mun'),
	nov('esc', 'permiso-ejrlb', '2025-08-21', '2025-08-22', 2, 2, 'cir'),
];
const año = { desde: f('2025-01-01'), hasta: f('2025-12-31') };

describe('tramosDelFuncionario', () => {
	it('une los registros seguidos del mismo juzgado y deja aparte los de otro', () => {
		const t = tramosDelFuncionario(registros, 'yo');
		expect(t.map((x) => x.despachoId)).toEqual(['mun', 'cir', 'mun', 'cir', 'mun', 'cir', 'mun']);
		expect(t[0]).toEqual({ despachoId: 'mun', desde: f('2025-01-18'), hasta: f('2025-04-02') });
	});
});

describe('novedadesFueraDelTramo', () => {
	const tramos = tramosDelFuncionario(registros, 'yo');
	it('saca de los días laborados la licencia tomada para ir al otro juzgado y la ausencia sin estadística', () => {
		expect(novedadesFueraDelTramo('mun', novedades, tramos).sort()).toEqual(['enc', 'inc', 'lic']);
	});
	it('deja las novedades que caen en el tiempo del juzgado', () => {
		expect(novedadesFueraDelTramo('cir', novedades, tramos)).toEqual([]);
	});
});

describe('ausenciasSinEstadistica', () => {
	const tramos = tramosDelFuncionario(registros, 'yo');
	it('encuentra la incapacidad antes del primer registro, para los dos juzgados', () => {
		expect(ausenciasSinEstadistica(año, novedades, tramos).map((n) => n.id)).toEqual(['inc']);
	});
	it('no cuenta las notas de encargos ni lo que cae fuera del rango del juzgado', () => {
		expect(ausenciasSinEstadistica({ desde: f('2025-02-01'), hasta: f('2025-12-31') }, novedades, tramos)).toEqual([]);
	});
});
