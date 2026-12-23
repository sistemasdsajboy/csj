import type { CalificacionIntegral } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { conOficioConfigurado, oficioDelPeriodo, oficioPropio, textoOficio } from './oficio-escuela';

const oficio = { periodo: 2025, numero: ' EJO26-73 ', fecha: new Date('2026-01-21T00:00:00.000Z') };

describe('oficio de la Escuela Judicial configurado', () => {
	it('cada despacho lo cita como en sus formatos', () => {
		expect(textoOficio(oficio, 'despacho1')).toBe('EJO26-73 de 2026');
		expect(textoOficio(oficio, 'despacho2')).toBe('EJO26-73 del 21 de enero de 2026');
	});

	it('se toma el del periodo de la calificación', () => {
		expect(oficioDelPeriodo([oficio], 2025, 'despacho1')).toBe('EJO26-73 de 2026');
		expect(oficioDelPeriodo([oficio], 2026, 'despacho1')).toBeNull();
		expect(oficioDelPeriodo(null, 2025, 'despacho2')).toBeNull();
	});

	it('la calificación sin oficio propio cita el configurado; con uno propio, el suyo', () => {
		const sinOficio = { oficioEscuela: null } as CalificacionIntegral;
		const conOficio = { oficioEscuela: 'EJO25-69 de 2026' } as CalificacionIntegral;
		expect(conOficioConfigurado(sinOficio, 'EJO26-73 de 2026')?.oficioEscuela).toBe('EJO26-73 de 2026');
		expect(conOficioConfigurado(conOficio, 'EJO26-73 de 2026')?.oficioEscuela).toBe('EJO25-69 de 2026');
		expect(conOficioConfigurado(null, 'EJO26-73 de 2026')).toBeNull();
	});

	it('igual al configurado no se guarda, para que siga la configuración', () => {
		expect(oficioPropio('EJO26-73  de 2026', 'EJO26-73 de 2026')).toBeNull();
		expect(oficioPropio('EJO25-69 de 2026', 'EJO26-73 de 2026')).toBe('EJO25-69 de 2026');
		expect(oficioPropio('EJO25-69 de 2026', null)).toBe('EJO25-69 de 2026');
		expect(oficioPropio('  ', 'EJO26-73 de 2026')).toBeNull();
	});
});
