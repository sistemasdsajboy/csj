import type { CalificacionIntegral } from '@prisma/client';
import type { Redaccion } from './documento';
import { fechaLarga } from './redaccion';

/**
 * El oficio de la Escuela Judicial que certifica los cursos de un periodo se configura una
 * sola vez (Configuración, Firmas) y lo toman todas las calificaciones de ese periodo que no
 * tienen uno propio digitado. Cada despacho lo cita a su manera, al pie de sus formatos:
 * el despacho 1 "EJO26-73 de 2026" y el despacho 2 "EJO26-73 del 21 de enero de 2026".
 */

export type OficioConfigurado = { periodo: number; numero: string; fecha: Date };

/** Cómo cita el oficio cada despacho. */
export function textoOficio(o: Pick<OficioConfigurado, 'numero' | 'fecha'>, redaccion: Redaccion | null): string {
	const numero = o.numero.replace(/\s+/g, ' ').trim();
	return redaccion === 'despacho1' ? `${numero} de ${o.fecha.getUTCFullYear()}` : `${numero} del ${fechaLarga(o.fecha)}`;
}

/** El texto del oficio configurado para el periodo, o null si no hay. */
export function oficioDelPeriodo(oficios: OficioConfigurado[] | null | undefined, periodo: number, redaccion: Redaccion | null) {
	const o = oficios?.find((x) => x.periodo === periodo && x.numero.trim());
	return o ? textoOficio(o, redaccion) : null;
}

/** La calificación con el oficio configurado cuando no tiene uno propio. */
export function conOficioConfigurado(integral: CalificacionIntegral | null, oficio: string | null): CalificacionIntegral | null {
	if (!integral || !oficio || integral.oficioEscuela?.trim()) return integral;
	return { ...integral, oficioEscuela: oficio };
}

/** Lo digitado se guarda solo si difiere del configurado: igual a él, la calificación sigue la configuración. */
export const oficioPropio = (digitado: string | null | undefined, configurado: string | null) => {
	const limpio = digitado?.replace(/\s+/g, ' ').trim() || null;
	return limpio && configurado && limpio === configurado ? null : limpio;
};
