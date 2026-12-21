import type { CalificacionIntegral } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import type { EntradaDocumento } from './documento';
import {
	datosFormularioOrganizacion,
	formularioPredeterminado,
	motivacionFormularioOrganizacion,
	OFICIO_PENDIENTE,
	SUBFACTORES_ORGANIZACION,
} from './formulario-organizacion';
import { puntajeOrganizacion } from './integral';
import type { DespachoEficiencia } from './motivacion-eficiencia';

const fecha = (s: string) => new Date(`${s}T00:00:00Z`);

describe('subfactores del formulario (artículo 47)', () => {
	it('suman el puntaje de cada opción', () => {
		for (const [opcion, puntos] of Object.entries(SUBFACTORES_ORGANIZACION)) {
			expect(puntos).toHaveLength(9);
			expect(puntos.reduce((s, x) => s + x, 0)).toBe(puntajeOrganizacion(opcion, null));
		}
	});
});

describe('texto del formulario, como los cuatro formatos', () => {
	const todos = (opcion: string, genero: 'femenino' | 'masculino' = 'femenino', oficio: string | null = 'EJO26-73 de 2026') =>
		motivacionFormularioOrganizacion({ genero, opcion, oficio });

	it('cada opción con sus párrafos', () => {
		expect(todos('completo')).toHaveLength(2);
		expect(todos('sinArl')).toHaveLength(3);
		expect(todos('sinEscuela')).toHaveLength(3);
		expect(todos('sinAmbos')).toHaveLength(4);
		expect(todos('otro')).toEqual([]);
	});

	it('el género sale de lo elegido', () => {
		expect(todos('completo', 'femenino')[0]).toContain('la funcionaria cumplió con todos los subfactores');
		expect(todos('completo', 'masculino')[0]).toContain('el funcionario cumplió con todos los subfactores');
		expect(todos('completo', 'femenino')[0]).toContain('La funcionaria mantuvo la custodia de los bienes');
		expect(todos('sinEscuela', 'masculino')[2]).toContain('no se encontró el nombre del funcionario registrado');
		expect(todos('sinEscuela', 'femenino')[2]).toContain('no se encontró el nombre de la funcionaria registrado');
	});

	it('cita el oficio digitado y, sin él, lo marca', () => {
		expect(todos('completo')[1]).toContain('la consulta del oficio EJO26-73 de 2026 expedido por la citada dependencia');
		expect(todos('sinEscuela', 'femenino', null)[2]).toContain(`tras la revisión del oficio ${OFICIO_PENDIENTE} de la Escuela`);
	});

	it('sin espacios dobles y con los errores de tipeo corregidos', () => {
		for (const opcion of Object.keys(SUBFACTORES_ORGANIZACION)) {
			for (const p of todos(opcion)) expect(p).not.toMatch(/ {2}|de otra pare/);
		}
		expect(todos('sinAmbos')[2]).toContain('y, de otra parte, tras la revisión del oficio');
	});

	it('el predeterminado no existe sin puntaje o con "Otro"', () => {
		expect(formularioPredeterminado({ genero: 'femenino', opcion: null })).toBeNull();
		expect(formularioPredeterminado({ genero: 'femenino', opcion: 'otro' })).toBeNull();
		expect(formularioPredeterminado({ genero: 'femenino', opcion: 'sinArl' })).toHaveLength(3);
	});
});

const despacho = (d: Partial<DespachoEficiencia> & Pick<DespachoEficiencia, 'despachoId' | 'nombre'>) =>
	({
		desde: fecha('2025-01-01'),
		hasta: fecha('2025-12-31'),
		diasHabilesDespacho: 227,
		diasLaborables: 227,
		diasLaborados: 227,
		...d,
	}) as DespachoEficiencia;

const integral = {
	fechaSala: fecha('2026-11-13'),
	cargoCarrera: { cargo: 'Juez Civil', municipio: 'Municipio de Prueba', distrito: 'Distrito de Prueba' },
	organizacionOpcion: 'sinArl',
	organizacionPuntaje: null,
	organizacionFechaVisita: fecha('2026-07-24'),
	oficioEscuela: 'EJO26-73 de 2026',
	circuito: 'Circuito de Prueba',
	formularioOrganizacion: null,
	juzgados: [],
	periodoDesde: null,
	periodoHasta: null,
	presidente: 'PRESIDENTE DE PRUEBA',
} as unknown as CalificacionIntegral;

const entrada = (
	i: Partial<CalificacionIntegral> = {},
	despachos = [despacho({ despachoId: 'a', nombre: 'Juzgado 001 Civil de Prueba' })]
) =>
	({
		periodo: 2025,
		funcionario: { nombres: 'Nombre', apellidos: 'Apellido', cedula: '123', genero: 'femenino' },
		eficiencia: { despachos, ponderada: 30 },
		integral: { ...integral, ...i },
		redaccion: 'despacho1',
	}) as EntradaDocumento;

describe('datos del formulario', () => {
	it('con un juzgado, los datos generales', () => {
		const d = datosFormularioOrganizacion(entrada(), 'a')!;
		expect(d).toMatchObject({
			evalDia: '13',
			evalMes: '11',
			evalAnio: '2026',
			apellidos: 'APELLIDO',
			nombres: 'NOMBRE',
			cedula: '123',
			despacho: 'JUZGADO 001 CIVIL DE PRUEBA',
			circuito: 'CIRCUITO DE PRUEBA',
			municipio: 'MUNICIPIO DE PRUEBA',
			distrito: 'DISTRITO DE PRUEBA',
			desdeDia: '01',
			hastaMes: '12',
			visitaDia: '24',
			visitaMes: '07',
			s5: '0',
			s8: '2',
			total: '11',
			presidente: 'PRESIDENTE DE PRUEBA',
		});
		expect(d.parrafos).toHaveLength(3);
	});

	it('el texto modificado a mano reemplaza al predeterminado', () => {
		const d = datosFormularioOrganizacion(entrada({ formularioOrganizacion: { texto: 'Uno.\n\nDos.', base: '' } }), 'a')!;
		expect(d.parrafos).toEqual([{ t: 'Uno.' }, { t: 'Dos.' }]);
	});

	it('con "Otro", los subfactores en blanco y el total digitado', () => {
		const d = datosFormularioOrganizacion(entrada({ organizacionOpcion: 'otro', organizacionPuntaje: 8 }), 'a')!;
		expect((d as Record<string, unknown>).s1).toBe('');
		expect(d.total).toBe('8');
		expect(d.parrafos[0].t).toContain('[Pendiente');
	});

	it('con varios juzgados, lo de cada juzgado y su periodo', () => {
		const despachos = [
			despacho({ despachoId: 'a', nombre: 'Juzgado 001 Civil de Prueba', hasta: fecha('2025-08-31'), diasLaborados: 61 }),
			despacho({ despachoId: 'b', nombre: 'Juzgado 002 Civil de Prueba', desde: fecha('2025-09-01'), diasLaborados: 74 }),
		];
		const juzgados = [
			{ despachoId: 'b', organizacionOpcion: 'completo', circuito: 'Otro circuito', organizacionFechaVisita: fecha('2026-08-01') },
		] as CalificacionIntegral['juzgados'];
		const d = datosFormularioOrganizacion(entrada({ juzgados }, despachos), 'b')!;
		expect(d).toMatchObject({
			despacho: 'JUZGADO 002 CIVIL DE PRUEBA',
			circuito: 'OTRO CIRCUITO',
			total: '12',
			desdeMes: '09',
			visitaMes: '08',
		});
		expect(datosFormularioOrganizacion(entrada({ juzgados }, despachos), 'a')!.total).toBe('');
	});

	it('un juzgado que no es de los calificados no tiene formulario', () => {
		expect(datosFormularioOrganizacion(entrada(), 'x')).toBeNull();
	});
});
