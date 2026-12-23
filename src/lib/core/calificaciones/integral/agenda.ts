import type { CargoFormato, Genero } from '@prisma/client';
import { comoTitulo, conTildes, nombreMes, palabras } from './redaccion';

/**
 * Agenda de la sesión de Sala del despacho 1: una fila por calificación, con la
 * propuesta (izquierda) y la decisión (derecha), al pie de la letra de la plantilla de
 * combinación de correspondencia de la consejera ponente ("AGENDA 2025"). Esa plantilla
 * toma de su base de datos las filas con la fecha de la sesión; aquí salen las
 * calificaciones que tienen esa fecha de la sala en la calificación integral.
 *
 * Lo que la plantilla deja fijo y aquí sale de los datos: el período (allá siempre "1°
 * de enero y 31 de diciembre") y el número del despacho.
 */

export type EntradaAgenda = {
	/** Nombre del funcionario como está en el sistema (nombres y apellidos). */
	nombre: string;
	genero: Genero | null;
	periodo: number;
	integral: { cargoCarrera?: CargoFormato | null; periodoDesde?: Date | null; periodoHasta?: Date | null } | null;
	/** El juzgado en que más días laboró: de él sale el cargo si no se ha digitado el cargo en carrera. */
	juzgado: string | null;
	/** Número del despacho seccional que califica. */
	numeroDespacho: number | null;
};

export type FilaAgenda = {
	nombre: string;
	cargo: string;
	periodo: string;
	izquierda: string;
	derecha: string;
	/** Lo que conviene revisar antes de llevar la agenda a la sala. */
	avisos: string[];
};

/** "PROMISCUO MUNICIPAL" → "Promiscuo Municipal"; "DE FAMILIA" → "de Familia" (va después de "Juez"). */
const titulo = (t: string) => comoTitulo(`juez ${t}`).slice('Juez '.length);

const sinTildes = (t: string) =>
	t
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/\s+/g, ' ')
		.trim();

const juez = (genero: Genero | null) => (genero === 'femenino' ? 'Jueza' : genero === 'masculino' ? 'Juez' : 'Juez (a)');

/**
 * "Jueza Administrativo de Tunja", como la plantilla: Juez o Jueza según el género, el
 * cargo en carrera y su municipio. Sin cargo digitado, el del juzgado en que más laboró
 * ("JUZGADO 002 PROMISCUO MUNICIPAL DE GUATEQUE" → "Promiscuo Municipal de Guateque").
 */
export function cargoAgenda(e: Pick<EntradaAgenda, 'genero' | 'integral' | 'juzgado'>): { cargo: string; delJuzgado: boolean } {
	const digitado = e.integral?.cargoCarrera?.cargo?.trim();
	if (digitado) {
		const cargo = titulo(digitado.replace(/^jueza?\s+/i, ''));
		const municipio = e.integral?.cargoCarrera?.municipio?.trim();
		// Si el cargo ya trae el municipio ("Promiscuo Municipal de Guateque"), no se repite.
		const conMunicipio =
			municipio && !sinTildes(cargo).endsWith(sinTildes(`de ${municipio}`)) ? `${cargo} de ${comoTitulo(municipio)}` : cargo;
		return { cargo: `${juez(e.genero)} ${conMunicipio}`, delJuzgado: false };
	}
	if (e.juzgado?.trim())
		return { cargo: `${juez(e.genero)} ${titulo(conTildes(e.juzgado.trim()).replace(/^juzgado\s+\d+\s+/i, ''))}`, delJuzgado: true };
	return { cargo: `${juez(e.genero)} [Pendiente: cargo en carrera]`, delJuzgado: false };
}

/** Como la plantilla: el día primero es "1°". */
const dia = (d: Date) => (d.getUTCDate() === 1 ? '1°' : String(d.getUTCDate()));

/** "entre el 1° de enero y el 31 de diciembre de 2025". */
export function periodoAgenda(desde: Date, hasta: Date): string {
	const anioDesde = desde.getUTCFullYear() !== hasta.getUTCFullYear() ? ` de ${desde.getUTCFullYear()}` : '';
	return `entre el ${dia(desde)} de ${nombreMes(desde)}${anioDesde} y el ${dia(hasta)} de ${nombreMes(hasta)} de ${hasta.getUTCFullYear()}`;
}

const ROMANOS: [number, string][] = [
	[10, 'X'],
	[9, 'IX'],
	[5, 'V'],
	[4, 'IV'],
	[1, 'I'],
];
export const romano = (n: number) => {
	let r = '';
	for (const [v, s] of ROMANOS) while (n >= v) (r += s), (n -= v);
	return r;
};

export function filaAgenda(e: EntradaAgenda): FilaAgenda {
	const p = palabras(e.genero);
	const nombre = comoTitulo(e.nombre);
	const sujeto = `${p.del} ${p.doctor} ${nombre}`;
	const { cargo, delJuzgado } = cargoAgenda(e);
	// Lo digitado o, sin fecha, el año completo (como el formato integral).
	const desde = e.integral?.periodoDesde ?? new Date(Date.UTC(e.periodo, 0, 1));
	const hasta = e.integral?.periodoHasta ?? new Date(Date.UTC(e.periodo, 11, 31));
	const periodo = periodoAgenda(desde, hasta);
	const despacho = e.numeroDespacho ? ` ${romano(e.numeroDespacho)}` : '';

	const avisos: string[] = [];
	if (!e.genero) avisos.push('Falta el género: el texto sale con "(a)".');
	if (delJuzgado) avisos.push('Falta el cargo en carrera: se tomó del nombre del juzgado.');
	if (!e.integral?.cargoCarrera?.cargo?.trim() && !delJuzgado) avisos.push('Falta el cargo en carrera.');

	return {
		nombre,
		cargo,
		periodo,
		// Las dos marcas de espacio fijo después de "Despacho I." son de la plantilla.
		izquierda: `Calificación de servicios ${sujeto}, en su condición de ${cargo}, en propiedad, correspondiente al período comprendido ${periodo}. Despacho${despacho}.\u00a0\u00a0`,
		derecha: `El Consejo Seccional aprueba, por unanimidad, la calificación integral de servicios ${sujeto}, en su condición de ${cargo}, en propiedad, correspondiente al período comprendido ${periodo} y dispone emitir el correspondiente acto administrativo. `,
		avisos,
	};
}

/** Las filas de la agenda en orden alfabético por el nombre, como la de la consejera ponente. */
export const filasAgenda = (entradas: EntradaAgenda[]) => entradas.map(filaAgenda).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

/** Fecha de la sala como se elige en la página y se pide la descarga: "2026-11-19". */
export const claveFecha = (d: Date) => d.toISOString().slice(0, 10);
