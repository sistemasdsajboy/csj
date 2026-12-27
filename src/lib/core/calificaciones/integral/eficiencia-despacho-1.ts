import type { Genero } from '@prisma/client';
import { baseDelSubfactor, verboDescuento, type DespachoEficiencia, type SubfactorEficiencia } from './motivacion-eficiencia';
import { cantidad, cifra, enLetras, fechaCorta, palabras, type Palabras } from './redaccion';

/**
 * Motivación del factor eficiencia o rendimiento con la redacción del despacho 1:
 * los formatos por especialidad de la consejera ponente (ejecución de penas,
 * control de garantías, oral, oral y escrito, promiscuo oral y promiscuo oral y
 * escrito), y las plantillas armadas con sus párrafos (ver `Formato`). Las cifras salen del cálculo guardado, igual que en el despacho 2
 * (`motivacion-eficiencia.ts`); solo cambia la redacción.
 *
 * Qué subfactores aparecen lo deciden los datos, para que el texto siempre
 * explique el puntaje; la especialidad elegida decide cómo se redactan.
 * Sigue al pie de la letra cada formato de la consejera (no la redacción del despacho 2),
 * incluidas sus diferencias entre formatos. Lo único que los formatos no traen: con varios
 * juzgados, un bloque por juzgado y la ponderación por días.
 */

export const PLANTILLAS_DESPACHO_1 = {
	oral: 'Oral no promiscuo: civil, laboral, administrativo',
	oralEscrito: 'Oral y escrito no promiscuo: familia, civil',
	promiscuoOral: 'Promiscuo oral',
	promiscuoOralEscrito: 'Promiscuo oral y escrito',
	penalOral: 'Penal oral de conocimiento',
	penalOralEscrito: 'Penal del circuito oral y escrito',
	penalSinGarantiasOralEscrito: 'Penal sin garantías oral y escrito',
	penalMixto: 'Penal municipal con garantías',
	garantias: 'Control de garantías',
	garantiasEscrito: 'Control de garantías oral y escrito',
	ejecucionPenas: 'Ejecución de penas',
} as const;

export type PlantillaDespacho1 = keyof typeof PLANTILLAS_DESPACHO_1;

/**
 * Los seis formatos de base de la consejera. Las plantillas penales tienen la estructura de uno
 * de ellos y su propia redacción (`VARIANTES`); garantías oral y escrito, la de garantías.
 */
type Formato = 'ejecucionPenas' | 'garantias' | 'oral' | 'oralEscrito' | 'promiscuoOral' | 'promiscuoOralEscrito';

/** Lo que los formatos penales de la consejera escriben distinto, al pie de la letra. */
type Variante = {
	seRealizo: string;
	/** "atendidas: 63, audiencias aplazadas" (coma) o "atendidas: 63 - audiencias"; el puntaje en el mismo párrafo o aparte. */
	audiencias: { coma: boolean; mismoParrafo: boolean };
	/** La exclusión de la carga oral y la escritural, después de "procesos – ". */
	excluyeOral?: string;
	excluyeEscrito?: string;
	ponderacion?: { conforme: string; juzgados: string };
};

const PENAL_ULTIMO_TRIMESTRE = 'sin contar los procesos ingresados durante el último trimestre';
const PENAL_TUTELAS_EN_TERMINO =
	`${PENAL_ULTIMO_TRIMESTRE}, ni las acciones de tutela y los incidentes de desacato, que al finalizar el período estén dentro de ` +
	'los términos para ser fallados';
const PENAL_ORAL_CON_ESCRITO =
	`${PENAL_ULTIMO_TRIMESTRE}, ni los del área escritural y las tutelas, que se califican aparte conforme a lo establecido en el ` +
	'artículo 104 del Acuerdo PSAA16-10618';
const PENAL_ESCRITO =
	`${PENAL_ULTIMO_TRIMESTRE}, las acciones de tutela y los incidentes de desacato que al finalizar el período estén dentro de los ` +
	'términos para ser fallados, conforme lo establece el Acuerdo PSAA16-10618';

/**
 * Sus formatos "ORAL PENALES CTO", "ORAL PENALES CTO ORAL Y ESCRITO", "PENAL SIN GARANTIAS ORAL Y
 * ESCRITO" y "ORAL PENALES MUNICIPALES CON GARANTIAS".
 */
const VARIANTES: Partial<Record<PlantillaDespacho1, Variante>> = {
	penalOral: {
		seRealizo: 'se realiza con',
		audiencias: { coma: true, mismoParrafo: true },
		excluyeOral: PENAL_TUTELAS_EN_TERMINO,
	},
	penalOralEscrito: {
		seRealizo: 'se realiza con',
		audiencias: { coma: false, mismoParrafo: true },
		excluyeOral: PENAL_ORAL_CON_ESCRITO,
		excluyeEscrito: PENAL_ESCRITO,
		ponderacion: { conforme: 'el artículo 104 del Acuerdo 16-10618', juzgados: 'Juzgados' },
	},
	penalSinGarantiasOralEscrito: {
		seRealizo: 'se realizó con base en',
		audiencias: { coma: true, mismoParrafo: true },
		excluyeOral: PENAL_ORAL_CON_ESCRITO,
		excluyeEscrito: PENAL_ESCRITO,
		ponderacion: { conforme: 'el artículo 62 del Acuerdo 16-10618', juzgados: 'Juzgados' },
	},
	penalMixto: {
		seRealizo: 'se realiza con',
		audiencias: { coma: true, mismoParrafo: false },
		excluyeOral:
			`${PENAL_TUTELAS_EN_TERMINO} y el área de control de garantías que se califica aparte conforme a lo establecido en el ` +
			'artículo 62 del Acuerdo PSAA16-10618',
		ponderacion: { conforme: 'el Acuerdo 16-10618', juzgados: 'Juzgados Penales Municipales Mixtos' },
	},
};

/**
 * La redacción penal de la plantilla. Un penal oral con escritos se redacta como el del circuito
 * oral y escrito; un penal mixto con escritos conserva la exclusión del promiscuo oral y escrito.
 */
function varianteDe(t: PlantillaDespacho1, d: DespachoEficiencia): Variante | undefined {
	const escrito = tieneDatos(d.escrito);
	if (t === 'penalOral' && escrito) return VARIANTES.penalOralEscrito;
	if (t === 'penalMixto' && escrito) return { ...VARIANTES.penalMixto!, excluyeOral: undefined };
	return VARIANTES[t];
}

// `Object.hasOwn` y no `in`: con `in`, "constructor" o "toString" pasarían por plantillas válidas.
export const esPlantillaDespacho1 = (x: unknown): x is PlantillaDespacho1 =>
	typeof x === 'string' && Object.hasOwn(PLANTILLAS_DESPACHO_1, x);

const tieneDatos = (s: SubfactorEficiencia | null): s is SubfactorEficiencia =>
	!!s && (s.cargaDespacho !== 0 || s.cargaFuncionario !== 0 || s.egreso !== 0 || s.total !== 0);

const PENALES_DE_CONOCIMIENTO = new Set([
	'Penal',
	'PenalConocimiento',
	'PenalAdolescentesConocimiento',
	'PenalEspecializado',
	'PenalEspecializadoExtincion',
]);

/** La especialidad que corresponde a los datos del juzgado; quien califica puede elegir otra. */
export function plantillaSugerida(d: DespachoEficiencia): PlantillaDespacho1 {
	if (d.especialidad === 'EjecucionPenas') return 'ejecucionPenas';
	const escrito = tieneDatos(d.escrito);
	if (d.esGarantias) return escrito ? 'garantiasEscrito' : 'garantias';
	if (d.especialidad === 'PenalMixto') return 'penalMixto';
	if (d.especialidad === 'Promiscuo') return escrito ? 'promiscuoOralEscrito' : 'promiscuoOral';
	if (d.especialidad && PENALES_DE_CONOCIMIENTO.has(d.especialidad))
		return !escrito ? 'penalOral' : d.categoria === 'Circuito' ? 'penalOralEscrito' : 'penalSinGarantiasOralEscrito';
	return escrito ? 'oralEscrito' : 'oral';
}

/** El formato de la consejera con que se redacta cada plantilla (el penal mixto, según tenga escritos). */
function formatoDe(t: PlantillaDespacho1, d: DespachoEficiencia): Formato {
	switch (t) {
		case 'penalOral':
			return 'oral';
		case 'penalOralEscrito':
		case 'penalSinGarantiasOralEscrito':
			return 'oralEscrito';
		case 'penalMixto':
			return tieneDatos(d.escrito) ? 'promiscuoOralEscrito' : 'promiscuoOral';
		case 'garantiasEscrito':
			return 'garantias';
		default:
			return t;
	}
}

/** "Conforme con lo establecido en el artículo 62 del Acuerdo 16-10618, para la evaluación integral de los Juzgados ...". */
function conformeCon(t: PlantillaDespacho1, d: DespachoEficiencia): string {
	const v = varianteDe(t, d)?.ponderacion;
	if (v) return `Conforme con lo establecido en ${v.conforme}, para la evaluación integral de los ${v.juzgados}`;
	const f = formatoDe(t, d);
	const juzgados =
		f === 'promiscuoOral' || f === 'promiscuoOralEscrito'
			? `Juzgados Promiscuos ${d.categoria === 'Circuito' ? 'del Circuito' : 'Municipales'}`
			: 'Juzgados';
	return `Conforme con lo establecido en el artículo 62 del Acuerdo 16-10618, para la evaluación integral de los ${juzgados}`;
}

export type PlantillaElegida = { despachoId: string; plantilla: string };

/** La elegida para el juzgado si es válida; si no, la que corresponde a sus datos. */
export function plantillaDe(d: DespachoEficiencia, elegidas: PlantillaElegida[] | null | undefined): PlantillaDespacho1 {
	const elegida = d.despachoId ? elegidas?.find((x) => x.despachoId === d.despachoId)?.plantilla : undefined;
	return esPlantillaDespacho1(elegida) ? elegida : plantillaSugerida(d);
}

const lista = (partes: string[]) =>
	partes.length <= 1 ? partes.join('') : `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`;
const redondo = (n: number, dec = 2) => Math.round(n * 10 ** dec) / 10 ** dec;

/** Sumandos, suma y resultado de un promedio, en dos decimales como en los formatos del despacho. */
function promedioMostrado(valores: number[], resultado: number) {
	const partes = valores.map((v) => redondo(v));
	return { partes: partes.map((v) => cifra(v)), suma: cifra(partes.reduce((a, b) => a + b, 0)), resultado: cifra(resultado) };
}

/**
 * "Carga proporcional al tiempo laborado por la funcionaria: 156,31 – (carga base de calificación / ...)",
 * como sus formatos; el de tutelas de garantías dice "carga total del despacho".
 */
const cargaProporcional = (s: SubfactorEficiencia, p: Palabras, que = 'carga base de calificación') =>
	`Carga proporcional al tiempo laborado por ${p.el} ${p.funcionario}: ${cantidad(s.cargaProporcional)} – (${que} / días ` +
	`laborables del despacho x días laborados por ${p.el} ${p.funcionario}).`;

/**
 * La línea del puntaje, como en los formatos del despacho: "<prefijo>: egreso base calificación:
 * 100 / Carga proporcional: 156,31 X 40 = 25,59." Con la base con que calificó el sistema
 * (`baseDelSubfactor`); el resultado es el puntaje del subfactor (si el egreso supera la carga, el máximo).
 */
function lineaPuntaje(
	s: SubfactorEficiencia,
	d: DespachoEficiencia,
	p: Palabras,
	prefijo: string,
	maximo: 40 | 45,
	conCapacidad: boolean,
	o: { egreso?: string; cargaFuncionario?: string; garantias?: boolean } = {}
) {
	const base = baseDelSubfactor(s, d, conCapacidad);
	if (base.valor <= 0) return `${prefijo}: como la carga base para la calificación es de cero, el puntaje del subfactor es de ${cifra(0)}.`;
	// Sus formatos dicen "Carga del funcionario" cuando la base es la carga del funcionario (o es igual a la proporcional).
	const delFuncionario = base.tipo === 'funcionario' || base.valor === s.cargaFuncionario;
	const etiqueta =
		base.tipo === 'capacidad'
			? 'Capacidad máxima proporcional'
			: delFuncionario
				? (o.cargaFuncionario ?? `Carga ${p.del} ${p.funcionario}`)
				: 'Carga proporcional';
	const puntaje = Math.min((s.egreso / base.valor) * maximo, maximo);
	// La línea de control de garantías de sus formatos promiscuos: "46 / carga proporcional: 45,80 X 45 = 45,00."
	const divisor = o.garantias ? `/ ${etiqueta.charAt(0).toLowerCase()}${etiqueta.slice(1)}:` : `/ ${etiqueta}:`;
	return `${prefijo}: ${o.egreso ?? 'egreso base calificación'}: ${cantidad(s.egreso)} ${divisor} ${cantidad(base.valor)} X ${maximo} = ${cifra(puntaje)}.`;
}

/**
 * Sus formatos escriben el puntaje de audiencias sin decimales ("X 5 = 5."). Los de oral y
 * escrito separan las atendidas con coma, y el de juzgados no promiscuos oral y escrito
 * deja el puntaje en el mismo párrafo.
 */
function parrafosAudiencias(d: DespachoEficiencia, p: Palabras, t?: Formato, v?: Variante): string[] {
	const a = d.audiencias;
	const puntaje = a?.programadas ? a.puntaje : 0;
	const conComa = v ? v.audiencias.coma : t === 'oralEscrito' || t === 'promiscuoOralEscrito';
	const mismoParrafo = v ? v.audiencias.mismoParrafo : t === 'oralEscrito';
	const out: string[] = [];
	if (!a || a.programadas === 0)
		out.push(
			`-Subfactor Atención de Audiencias Programadas: no se registraron audiencias programadas en el período; el puntaje del subfactor es de ${cifra(0)}.`
		);
	else {
		const datos =
			`-Subfactor Atención de Audiencias Programadas: Audiencias programadas: ${a.programadas} - Audiencias efectivamente atendidas: ` +
			`${a.atendidas}${conComa ? ',' : ' -'} audiencias aplazadas por causas ajenas ${p.al} ${p.funcionario}: ${a.ajenas} - audiencias aplazadas por causa ` +
			`${p.del} ${p.funcionario} con justificación: ${a.justificadas}.`;
		const linea =
			`PUNTAJE DEL SUBFACTOR: Audiencias efectivamente realizadas + aplazadas por causa no imputable ${p.al} ${p.funcionario} + aplazadas ` +
			`por ${p.el} ${p.funcionario} con justificación / audiencias programadas X 5 = ${Number.isInteger(puntaje) ? puntaje : cifra(puntaje)}.`;
		if (mismoParrafo) out.push(`${datos} ${linea}`);
		else out.push(datos, linea);
	}
	out.push(
		`Total subfactores RESPUESTA EFECTIVA A LA DEMANDA DE JUSTICIA Y ATENCIÓN DE AUDIENCIAS PROGRAMADAS: ${cifra(d.oralMasAudiencias)}.`
	);
	return out;
}

type Componente = { area: string; valor: number };

/** Ejecución de penas: actuaciones y tutelas, sin títulos por sistema. */
function bloquesEjecucion(d: DespachoEficiencia, p: Palabras): { parrafos: string[]; componentes: Componente[] } {
	const parrafos: string[] = [];
	const componentes: Componente[] = [];
	const uno = (s: SubfactorEficiencia, maximo: 40 | 45, conCapacidad: boolean) => {
		parrafos.push(
			`- Subfactor Respuesta Efectiva a la demanda de justicia: Carga total del despacho: ${cantidad(s.cargaDespacho)} actuaciones y tutelas - ` +
				`Carga base para calificación ${p.del} ${p.funcionario}: ${cantidad(s.cargaFuncionario)} actuaciones y tutelas – sin contar las ` +
				`acciones de tutela y los incidentes de desacato, que al finalizar el período estén dentro de los términos para ser fallados; ` +
				`Egreso base para calificación: ${cantidad(s.egreso)} actuaciones y acciones de tutela. ${cargaProporcional(s, p)}`,
			lineaPuntaje(s, d, p, 'Respuesta efectiva demanda de justicia', maximo, conCapacidad)
		);
	};
	if (tieneDatos(d.oral)) {
		uno(d.oral, d.esGarantias ? 45 : 40, true);
		if (!d.esGarantias) parrafos.push(...parrafosAudiencias(d, p));
		componentes.push({ area: 'respuesta efectiva a la demanda de justicia', valor: d.oralMasAudiencias });
	}
	if (tieneDatos(d.escrito)) {
		uno(d.escrito, 45, false);
		componentes.push({ area: 'respuesta efectiva a la demanda de justicia', valor: d.escrito.total });
	}
	if (tieneDatos(d.garantias)) {
		uno(d.garantias, 45, false);
		componentes.push({ area: 'control de garantías', valor: d.garantias.total });
	}
	return { parrafos, componentes };
}

/** Control de garantías: las audiencias de garantías y las tutelas, cada una sobre 45. */
function bloquesGarantias(d: DespachoEficiencia, p: Palabras): { parrafos: string[]; componentes: Componente[] } {
	const parrafos: string[] = [];
	const componentes: Componente[] = [];
	if (tieneDatos(d.garantias)) {
		const s = d.garantias;
		parrafos.push(
			`- Factor eficiencia o rendimiento para control de garantías: Carga total del despacho: ${cantidad(s.cargaDespacho)} audiencias - ` +
				`Carga base para calificación ${p.del} ${p.funcionario}: ${cantidad(s.cargaFuncionario)} audiencias; Egreso base para calificación: ` +
				`${cantidad(s.egreso)} audiencias. ${cargaProporcional(s, p)}`,
			lineaPuntaje(s, d, p, 'Factor eficiencia o rendimiento para control de garantías', 45, false)
		);
		componentes.push({ area: 'Factor eficiencia o rendimiento para control de garantías', valor: s.total });
	}
	if (tieneDatos(d.oral)) {
		const s = d.oral;
		parrafos.push(
			`- Factor eficiencia o rendimiento tutelas e incidentes de desacato y acciones constitucionales: Carga total del despacho: ` +
				`${cantidad(s.cargaDespacho)} - Carga base para calificación ${p.del} ${p.funcionario}: ${cantidad(s.cargaFuncionario)} - sin contar ` +
				`las acciones de tutela y los incidentes de desacato que al finalizar el período estaban dentro de los términos para ser fallados; ` +
				`Egreso base para calificación: ${cantidad(s.egreso)} acciones e incidentes. ${cargaProporcional(s, p, 'carga total del despacho')}`,
			lineaPuntaje(
				s,
				d,
				p,
				'Factor eficiencia o rendimiento para tutelas, incidentes de desacato y acciones constitucionales',
				d.esGarantias ? 45 : 40,
				true,
				{ cargaFuncionario: `carga base para la calificación ${p.del} ${p.funcionario}` }
			)
		);
		if (!d.esGarantias) parrafos.push(...parrafosAudiencias(d, p));
		componentes.push({ area: 'Factor eficiencia o rendimiento para tutelas e incidentes de desacato', valor: d.oralMasAudiencias });
	}
	if (tieneDatos(d.escrito)) {
		const s = d.escrito;
		parrafos.push(
			`- Factor eficiencia o rendimiento sistema escritural: Carga total del despacho: ${cantidad(s.cargaDespacho)} procesos - Carga base ` +
				`para calificación ${p.del} ${p.funcionario}: ${cantidad(s.cargaFuncionario)} procesos; Egreso base para calificación: ` +
				`${cantidad(s.egreso)} procesos. ${cargaProporcional(s, p)}`,
			lineaPuntaje(s, d, p, 'Factor eficiencia o rendimiento sistema escritural', 45, false)
		);
		componentes.push({ area: 'Factor eficiencia o rendimiento sistema escritural', valor: s.total });
	}
	return { parrafos, componentes };
}

/** Oral, oral y escrito, promiscuo oral y promiscuo oral y escrito. */
function bloquesOrales(
	d: DespachoEficiencia,
	p: Palabras,
	plantilla: PlantillaDespacho1
): { parrafos: string[]; componentes: Componente[] } {
	const t = formatoDe(plantilla, d);
	const v = varianteDe(plantilla, d);
	const ultimoTrimestre = 'sin contar las demandas ingresadas durante el último trimestre';
	const conciliacion = ' −contabilizado doble el egreso por conciliación−';
	const parrafos: string[] = [];
	const componentes: Componente[] = [];
	const conEscrito = tieneDatos(d.escrito);
	const conGarantias = tieneDatos(d.garantias);
	const varios = [tieneDatos(d.oral), conEscrito, conGarantias].filter(Boolean).length > 1;
	const promiscuoOral = t === 'promiscuoOral';

	if (tieneDatos(d.oral)) {
		const s = d.oral;
		// La exclusión, tal como la escribe cada formato.
		const enTermino = 'que al finalizar el período estén dentro de los términos para ser fallados';
		const excluye = v?.excluyeOral
			? v.excluyeOral
			: t === 'oralEscrito' || (t === 'oral' && conEscrito)
				? `${ultimoTrimestre}, los procesos del área escritural y las tutelas, así como el área de control de garantías que se califica ` +
					'aparte conforme a lo establecido en los artículos 62 y 104 del Acuerdo PSAA16-10618'
				: t === 'promiscuoOralEscrito' || (t === 'promiscuoOral' && conEscrito)
					? `${ultimoTrimestre}, ni los del área escritural, las acciones de tutela, los incidentes de desacato y el área de control de ` +
						'garantías que se califica aparte conforme a lo establecido en los artículos 62 y 104 del Acuerdo PSAA16-10618'
					: t === 'promiscuoOral'
						? `${ultimoTrimestre}, ni las acciones de tutela y los incidentes de desacato, ${enTermino} y el área de control de garantías ` +
							'que se califica aparte conforme a lo establecido en el artículo 62 del Acuerdo PSAA16-10618'
						: `${ultimoTrimestre}, ni las acciones de tutela y los incidentes de desacato, ${enTermino}`;
		const datos =
			`Carga total del despacho: ${cantidad(s.cargaDespacho)} procesos - Carga base para calificación ${p.del} ${p.funcionario}: ` +
			`${cantidad(s.cargaFuncionario)} procesos – ${excluye}; Egreso base para calificación: ${cantidad(s.egreso)} procesos${conciliacion}. ` +
			cargaProporcional(s, p);
		if (promiscuoOral) parrafos.push('SUBFACTOR RESPUESTA EFECTIVA A LA DEMANDA DE JUSTICIA:', datos);
		else {
			if (varios) parrafos.push('FACTOR EFICIENCIA O RENDIMIENTO SISTEMA ORAL');
			parrafos.push(`- Subfactor Respuesta Efectiva a la demanda de justicia: ${datos}`);
		}
		parrafos.push(lineaPuntaje(s, d, p, 'Respuesta efectiva demanda de justicia', d.esGarantias ? 45 : 40, true));
		if (!d.esGarantias) parrafos.push(...parrafosAudiencias(d, p, t, v));
		componentes.push({
			area: d.esGarantias
				? 'Respuesta efectiva a la demanda de Justicia'
				: `Respuesta efectiva a la demanda de Justicia con la atención de audiencias programadas${conEscrito ? ' sistema oral' : ''}`,
			valor: d.oralMasAudiencias,
		});
	}

	if (conEscrito) {
		const s = d.escrito!;
		if (varios) parrafos.push('FACTOR EFICIENCIA O RENDIMIENTO SISTEMA ESCRITURAL – TUTELAS');
		parrafos.push(
			`- Subfactor Respuesta Efectiva a la demanda de justicia: Carga total del despacho: ${cantidad(s.cargaDespacho)} procesos - Carga ` +
				`base para calificación ${p.del} ${p.funcionario}: ${cantidad(s.cargaFuncionario)} procesos – ${
					v?.excluyeEscrito ??
					`${ultimoTrimestre}, las acciones de tutela y los incidentes de desacato que al finalizar el período estén dentro de los ` +
						'términos para ser fallados y el área de control de garantías que se califica aparte conforme a lo establecido en el ' +
						'artículo 62 del Acuerdo PSAA16-10618'
				}; Egreso base para calificación: ${cantidad(s.egreso)} procesos${conciliacion}. ${cargaProporcional(s, p)}`,
			lineaPuntaje(s, d, p, 'Respuesta efectiva demanda de justicia', 45, false)
		);
		if (varios) parrafos.push(`TOTAL FACTOR EFICIENCIA O RENDIMIENTO SISTEMA ESCRITURAL: ${cifra(s.total)}.`);
		componentes.push({ area: 'Respuesta efectiva a la demanda de Justicia sistema escritural', valor: s.total });
	}

	if (conGarantias) {
		const s = d.garantias!;
		if (promiscuoOral) parrafos.push('SUBFACTOR CONTROL DE GARANTÍAS:');
		else if (varios) parrafos.push('FACTOR EFICIENCIA O RENDIMIENTO CONTROL DE GARANTÍAS');
		parrafos.push(
			`${promiscuoOral ? '' : '− Subfactor Control de Garantías: - '}Carga control de garantías despacho: ${cantidad(s.cargaDespacho)} – Carga ` +
				`control de garantías ${p.funcionario}: ${cantidad(s.cargaFuncionario)} - Inventario inicial más las solicitudes de audiencias ` +
				`ingresadas durante el período; egreso control de garantías: ${cantidad(s.egreso)} audiencias atendidas. ${cargaProporcional(s, p)}`,
			lineaPuntaje(s, d, p, 'Calificación del área de competencia de control de garantías', 45, false, {
				egreso: 'egreso control de garantías',
				garantias: true,
			})
		);
		componentes.push({ area: 'el área de control de garantías', valor: s.total });
	} else if (promiscuoOral && tieneDatos(d.oral) && !d.esGarantias) {
		// Sin carga de control de garantías, como el modelo de dos despachos de la consejera.
		parrafos.push(
			'SUBFACTOR CONTROL DE GARANTÍAS:',
			`${p.el.charAt(0).toUpperCase()}${p.el.slice(1)} ${p.funcionario}, durante este período, no tuvo carga de control de garantías.`,
			'PONDERACIÓN',
			`${conformeCon(plantilla, d)}, se toma la ponderación de los indicadores que para cada uno ` +
				`de los procedimientos de su competencia allí se establecen, lo cual, en este caso corresponde al puntaje asignado al subfactor ` +
				`respuesta efectiva a la demanda de justicia, dado que ${p.el} ${p.funcionario} no tuvo carga de control de garantías durante ` +
				`el periodo evaluado: ${cifra(d.total)}.`
		);
	}
	return { parrafos, componentes };
}

/** Promedio de las áreas, con el artículo 62 (o la suma propia del formato de garantías). */
function parrafosPromedio(d: DespachoEficiencia, plantilla: PlantillaDespacho1, componentes: Componente[]): string[] {
	const t = formatoDe(plantilla, d);
	// Como el cálculo: solo promedian las áreas con puntaje (filter(Boolean) en generarCalificacionDespacho).
	const con = componentes.filter((c) => c.valor);
	if (con.length < 2) return [];
	const m = promedioMostrado(
		con.map((c) => c.valor),
		d.total
	);
	if (t === 'garantias')
		return [
			`Total factor eficiencia o rendimiento: ${con.map((c, n) => `${c.area}: ${m.partes[n]}`).join(' + ')} = ${m.suma}. Promedio: ${m.resultado}.`,
		];
	// La cuenta, escrita como en cada formato.
	const sumandos = m.partes.join(' + ');
	const cuenta =
		t === 'promiscuoOral'
			? `${sumandos}; suman: ${m.suma}; promedio: ${m.resultado}.`
			: t === 'promiscuoOralEscrito'
				? `${sumandos}: ${m.suma} - promedio: ${m.resultado}.`
				: `${sumandos} = ${m.suma}, promedio: ${m.resultado}.`;
	const titulo =
		t === 'promiscuoOral' ? ['PONDERACIÓN'] : t === 'promiscuoOralEscrito' ? ['PUNTAJE CONSOLIDADO FACTOR EFICIENCIA O RENDIMIENTO'] : [];
	return [
		...titulo,
		`${conformeCon(plantilla, d)}, se toma la ` +
			`ponderación de los indicadores que para cada uno de los procedimientos de su competencia allí se establecen, lo cual, en este caso ` +
			`corresponde al promedio de las ${enLetras(con.length)} áreas ${lista(con.map((c) => c.area))}: ${cuenta}`,
	];
}

/** Cada formato lo escribe a su manera. */
const SE_REALIZO: Record<Formato, string> = {
	ejecucionPenas: 'se realiza con',
	garantias: 'se realiza con',
	oral: 'se realizó con',
	oralEscrito: 'se realizó con base en',
	promiscuoOral: 'se realizó con',
	promiscuoOralEscrito: 'se realiza con',
};

/**
 * Con varios juzgados (`enVarios`), el juzgado y su período ya encabezan su bloque, y los días
 * en que trabajó en otro despacho se explican como en el modelo de dos despachos de la consejera.
 */
function parrafosDespacho(d: DespachoEficiencia, p: Palabras, plantilla: PlantillaDespacho1, enVarios = false): string[] {
	const t = formatoDe(plantilla, d);
	const out: string[] = enVarios ? [] : [`${d.nombre}: Período ${fechaCorta(d.desde)} - ${fechaCorta(d.hasta)}`];
	// Los días hábiles del juzgado que no son laborables: los que pasó en otro juzgado y, aparte, las
	// ausencias en días sin estadística (una incapacidad antes de su primer registro). Si las
	// ausencias no caben en esos días, se dejan como antes, todo en otro despacho.
	const fuera = d.diasHabilesDespacho - d.diasLaborables;
	const ausencias = d.ausencias?.trim().replace(/\.$/, '') || null;
	const diasAusencias = (d.ausenciasDetalle ?? []).reduce((s, n) => s + n.dias, 0);
	const conAusencias = !!ausencias && diasAusencias > 0 && diasAusencias <= fuera;
	const enOtro = conAusencias ? fuera - diasAusencias : fuera;
	const partes = [
		...(enOtro > 0 ? [`${enOtro} días correspondientes a su desempeño en otro despacho`] : []),
		...(conAusencias ? [ausencias] : []),
	];
	const otroDespacho =
		enVarios && fuera > 0
			? ` Para calcular los días laborables y laborados por ${p.el} ${p.funcionario} ${
					enOtro > 0 ? 'se descontaron' : verboDescuento(ausencias!)
				} ${partes.join(' y ')}.`
			: '';
	// Con días en otro despacho, la frase de los descuentos no repite el comienzo.
	const descuentos = d.descuentos?.trim().replace(/\.$/, '');
	const descuento =
		otroDespacho +
		(!descuentos
			? ''
			: otroDespacho
				? ` Además, para calcular los días laborados ${verboDescuento(descuentos)} ${descuentos}.`
				: ` Para calcular los días laborados ${p.del} ${p.funcionario} ${verboDescuento(descuentos)} ${descuentos}.`);
	// La capacidad máxima solo se aplica en el subfactor oral (como en el cálculo).
	const baseOral = tieneDatos(d.oral) ? baseDelSubfactor(d.oral, d, true) : null;
	const capacidad =
		t === 'garantias'
			? ''
			: ` Capacidad máxima de respuesta: ${d.capacidad != null ? cantidad(d.capacidad) : 'NA'} - Capacidad Máxima proporcional: ${
					baseOral?.tipo === 'capacidad' ? cifra(baseOral.capacidadProporcional!) : 'NA'
				}.`;
	out.push(
		`Días laborables del Despacho: ${d.diasHabilesDespacho} – Días laborables ${p.del} ${p.funcionario}: ${d.diasLaborables} – Días ` +
			`laborados por ${p.el} ${p.funcionario}: ${d.diasLaborados}.${descuento} La calificación del factor eficiencia o rendimiento ` +
			`${varianteDe(plantilla, d)?.seRealizo ?? SE_REALIZO[t]} la información reportada por ${p.el} ${p.funcionario} en los formularios de estadística SIERJU, atendiendo las ` +
			`variables señaladas en el Acuerdo PSAA16-10618 para establecer la carga y egreso base para la determinación del puntaje.${capacidad}`
	);
	const { parrafos, componentes } =
		t === 'ejecucionPenas' ? bloquesEjecucion(d, p) : t === 'garantias' ? bloquesGarantias(d, p) : bloquesOrales(d, p, plantilla);
	out.push(...parrafos, ...parrafosPromedio(d, plantilla, componentes));
	return out;
}

const ENCABEZADO_EFICIENCIA =
	'La calificación de este factor se realizó de conformidad con lo establecido en el Acuerdo PSAA16-10618 proferido por el Consejo Superior de la Judicatura.';

/**
 * El factor eficiencia de un juzgado dentro del bloque de ese juzgado, cuando el funcionario
 * trabajó en varios (modelo de dos despachos de la consejera): termina con su total.
 */
export function eficienciaDelJuzgadoDespacho1(d: {
	genero: Genero | null;
	despacho: DespachoEficiencia;
	elegidas?: PlantillaElegida[] | null;
}): string[] {
	const p = palabras(d.genero);
	return [
		ENCABEZADO_EFICIENCIA,
		...parrafosDespacho(d.despacho, p, plantillaDe(d.despacho, d.elegidas), true),
		`TOTAL FACTOR EFICIENCIA O RENDIMIENTO: ${cifra(d.despacho.total)}.`,
	];
}

/**
 * Párrafos de la motivación del factor eficiencia del despacho 1 con un solo juzgado. Con
 * varios, cada juzgado va en su bloque (`motivacionVariosJuzgadosDespacho1`). Los juzgados
 * sin días laborados no aparecen.
 */
export function motivacionEficienciaDespacho1(d: {
	genero: Genero | null;
	despachos: DespachoEficiencia[];
	ponderada: number;
	elegidas?: PlantillaElegida[] | null;
}): string[] {
	const p = palabras(d.genero);
	const conDias = d.despachos.filter((x) => x.diasLaborados > 0);
	const despachos = conDias.length ? conDias : d.despachos;
	return [
		ENCABEZADO_EFICIENCIA,
		...despachos.flatMap((despacho) => parrafosDespacho(despacho, p, plantillaDe(despacho, d.elegidas))),
		`TOTAL FACTOR EFICIENCIA O RENDIMIENTO: ${cifra(d.ponderada)}.`,
	];
}
