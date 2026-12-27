/**
 * Cuando el funcionario trabajó en varios juzgados en el periodo, los días laborables de cada
 * juzgado son los de sus tramos en ese juzgado (ver `actualizarDiasLaborables` en
 * generar-calificacion.ts). Los días hábiles que quedan por fuera no son todos "desempeño en otro
 * despacho": también están las ausencias que caen donde no hay estadística de nadie para el
 * funcionario, como una incapacidad del 1 al 17 de enero cuando su primer registro empieza el 18.
 * Aquí se ubica cada novedad frente a esos tramos, para que la motivación diga cada cosa por su nombre
 * y no cuente dos veces una licencia que se tomó para ir a otro juzgado.
 */

export type Tramo = { desde: Date; hasta: Date; despachoId: string };

type RegistroConsolidado = { desde: Date; hasta: Date; despachoId: string; funcionarioId: string };

/**
 * Los tramos del funcionario en cada juzgado, armados igual que en `actualizarDiasLaborables`:
 * registros consolidados del funcionario, sin repetir la fecha inicial, en orden, y uniendo los
 * seguidos del mismo juzgado.
 */
export function tramosDelFuncionario(registros: RegistroConsolidado[], funcionarioId: string): Tramo[] {
	const vistos = new Set<number>();
	const propios = registros
		.filter((r) => r.funcionarioId === funcionarioId)
		.filter((r) => {
			const t = r.desde.getTime();
			if (vistos.has(t)) return false;
			vistos.add(t);
			return true;
		})
		.sort((a, b) => a.desde.getTime() - b.desde.getTime());
	const tramos: Tramo[] = [];
	for (const r of propios) {
		const ultimo = tramos[tramos.length - 1];
		if (ultimo && ultimo.despachoId === r.despachoId) ultimo.hasta = r.hasta;
		else tramos.push({ desde: r.desde, hasta: r.hasta, despachoId: r.despachoId });
	}
	return tramos;
}

type Novedad = { id: string; type: string; from: Date; to: Date; days: number; diasDescontables: number; despachoId: string };

const seCruza = (n: Pick<Novedad, 'from' | 'to'>, t: { desde: Date; hasta: Date }) =>
	n.from.getTime() <= t.hasta.getTime() && n.to.getTime() >= t.desde.getTime();

/**
 * Para un juzgado, las novedades que no van en "para calcular los días laborados se descontaron":
 * las suyas que caen solo en tramos de otro juzgado (ya están en los días en otro despacho) y las
 * que no caen en ningún tramo sin descontar días (pasan a explicar los días laborables).
 */
export function novedadesFueraDelTramo(despachoId: string, novedades: Novedad[], tramos: Tramo[]): string[] {
	const propios = tramos.filter((t) => t.despachoId === despachoId);
	const otros = tramos.filter((t) => t.despachoId !== despachoId);
	return novedades
		.filter((n) => n.despachoId === despachoId)
		.filter((n) => !propios.some((t) => seCruza(n, t)) && (otros.some((t) => seCruza(n, t)) || n.diasDescontables === 0))
		.map((n) => n.id);
}

/**
 * Para un juzgado, las ausencias que explican días hábiles del juzgado sin estadística del
 * funcionario en ningún juzgado: novedades (de cualquier juzgado, menos "otras", que son notas de
 * encargos) que no caen en ningún tramo y sí dentro del rango del juzgado.
 */
export function ausenciasSinEstadistica(rango: { desde: Date; hasta: Date }, novedades: Novedad[], tramos: Tramo[]): Novedad[] {
	return novedades
		.filter((n) => n.type !== 'otras' && n.days > 0)
		.filter((n) => seCruza(n, rango))
		.filter((n) => !tramos.some((t) => seCruza(n, t)))
		.sort((a, b) => a.from.getTime() - b.from.getTime());
}
