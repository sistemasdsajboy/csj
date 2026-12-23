import { normalizarNombre } from '$lib/utils/normalizar-nombre';

/**
 * Factor calidad del despacho 1 desde su archivo de control de calidad (hoja "CALIDAD JUECES"):
 * una fila por providencia revisada, con el funcionario, el juzgado, el puntaje y si quedó
 * pendiente. Como en su hoja de datos para la calificación, cuentan las filas con puntaje que no
 * están pendientes, o que lo están pero su oficio (columna EXTCSJBOY) ya dice "OK" porque llegó
 * la corrección: formularios = cuántas son, suma = la suma de sus puntajes.
 */

export type ProvidenciaCalidad = { funcionario: string; juzgado: string; puntaje: number; anio: number | null };

export type LecturaControlCalidad = {
	providencias: ProvidenciaCalidad[];
	/** Filas con puntaje que no se cuentan porque están pendientes y su oficio no dice "OK". */
	pendientes: number;
	/** Filas con un puntaje que no es un número entre 0 y 42. */
	fueraDeRango: number;
	/** El año de la mayoría de las providencias: el periodo que se califica. */
	periodo: number | null;
};

export const MAXIMO_POR_FORMULARIO = 42;

/** Las columnas del Excel del control de calidad, en su orden, con el nombre del campo en el sistema. */
export const COLUMNAS_CONTROL_CALIDAD = [
	['funcionario', 'FUNCIONARIO'],
	['juzgado', 'JUZGADO'],
	['categoria', 'CATEGORIA'],
	['circuito', 'CIRCUITO'],
	['numero', 'NO.'],
	['proceso', 'No. PROCESO'],
	['claseProceso', 'CLASE PROCESO'],
	['providencia', 'PROVIDENCIA'],
	['fechaProvidencia', 'FECHA PROVIDENCIA'],
	['calificador', 'CALIFICADOR / JUZGADO / TRIBUNAL'],
	['magistrado', 'MAGISTRADO/JUEZ'],
	['semestre', 'SEMESTRE'],
	['sorteo', 'SORTEO'],
	['recibido', 'RECIBIDO'],
	['pendiente', 'PENDIENTE'],
	['paraCorregir', 'PARA CORREGIR'],
	['requerimiento', 'REQUERIMIENTO'],
	['lista', 'LISTA'],
	['puntaje', 'PUNTAJE'],
	['observacion', 'OBSERVACIÓN'],
	['oficio', 'EXTCSJBOY'],
	['requerimientoOficio', 'REQUERIMIENTO'],
] as const;

type CampoTexto = Exclude<(typeof COLUMNAS_CONTROL_CALIDAD)[number][0], 'fechaProvidencia' | 'puntaje' | 'funcionario' | 'juzgado'>;

/** Una fila del control de calidad: la del Excel o la que se digita en el sistema. */
export type FilaControlCalidad = { tipo: 'juez' | 'empleado'; funcionario: string; juzgado: string } & Record<CampoTexto, string | null> & {
		fechaProvidencia: Date | null;
		fechaTexto: string | null;
		puntaje: number | null;
		puntajeTexto: string | null;
	};

/** El oficio de la corrección ya dice "OK": la corrección llegó. */
export const oficioEnOk = (oficio: string | null | undefined) => /OK$/.test(normalizarNombre(String(oficio ?? '')));

/**
 * Por qué una fila cuenta o no para el factor calidad, como en la hoja de datos de la consejera:
 * cuentan las que tienen puntaje y no están pendientes, o lo están pero su oficio ya dice "OK".
 */
export function estadoCalidad(f: Pick<FilaControlCalidad, 'puntaje' | 'puntajeTexto' | 'pendiente' | 'oficio'>): 'cuenta' | 'pendiente' | 'sinPuntaje' | 'fueraDeRango' {
	if (f.puntaje == null) return f.puntajeTexto ? 'fueraDeRango' : 'sinPuntaje';
	if (normalizarNombre(f.pendiente ?? '') === 'SI' && !oficioEnOk(f.oficio)) return 'pendiente';
	return 'cuenta';
}

const columna = (encabezado: unknown[], nombre: string, desde = 0) =>
	encabezado.findIndex((c, i) => i >= desde && normalizarNombre(String(c ?? '')) === normalizarNombre(nombre));

/** El año de la fecha de la providencia: fecha de Excel, "2025-07-28" o "28/07/2025". */
function anioDe(x: unknown): number | null {
	if (x instanceof Date && !Number.isNaN(x.getTime())) return x.getUTCFullYear();
	const m = String(x ?? '').match(/(?:^|\D)(20\d{2})(?:\D|$)/);
	return m ? Number(m[1]) : null;
}

/** Texto de una celda: sin espacios de sobra; vacío es null. Los números, como se ven. */
function texto(x: unknown, maximo = 2000): string | null {
	if (x == null) return null;
	const t = (x instanceof Date ? x.toISOString().slice(0, 10) : String(x)).replace(/\s+/g, ' ').trim();
	return t ? t.slice(0, maximo) : null;
}

/** La fecha de la celda como día (UTC a medianoche); lo que no es fecha queda en el texto. */
function fechaDe(x: unknown): { fecha: Date | null; texto: string | null } {
	if (x instanceof Date && !Number.isNaN(x.getTime())) {
		// La librería de Excel da la fecha a medianoche de la hora local del servidor.
		return { fecha: new Date(Date.UTC(x.getFullYear(), x.getMonth(), x.getDate())), texto: null };
	}
	const t = texto(x, 60);
	const iso = t?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
	const dma = t?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
	if (iso) return { fecha: new Date(Date.UTC(+iso[1], +iso[2] - 1, +iso[3])), texto: null };
	if (dma) return { fecha: new Date(Date.UTC(+dma[3], +dma[2] - 1, +dma[1])), texto: null };
	return { fecha: null, texto: t };
}

/** El puntaje si es un número de 0 a 42 ("39,5" también); si no, lo que traía. */
export function puntajeDe(x: unknown): { puntaje: number | null; puntajeTexto: string | null } {
	if (x == null || String(x).trim() === '') return { puntaje: null, puntajeTexto: null };
	const n = typeof x === 'number' ? x : Number(String(x).trim().replace(',', '.'));
	if (Number.isFinite(n) && n >= 0 && n <= MAXIMO_POR_FORMULARIO) return { puntaje: n, puntajeTexto: null };
	return { puntaje: null, puntajeTexto: texto(x, 60) };
}

/**
 * Lee todas las filas de las hojas del archivo (filas como las da la librería de Excel) que tienen
 * el encabezado FUNCIONARIO, JUZGADO, PUNTAJE y PENDIENTE: la de jueces, las que ella arma aparte
 * con las providencias de otro juzgado (encargos) y la de empleados. Null si no hay ninguna.
 */
export function leerFilasControlCalidad(hojas: { name: string; data: unknown[][] }[]): FilaControlCalidad[] | null {
	const filas: FilaControlCalidad[] = [];
	let alguna = false;
	for (const hoja of hojas) {
		const tipo = /EMPLEADO/.test(normalizarNombre(hoja.name)) ? 'empleado' : 'juez';
		const n = hoja.data.findIndex((fila) => Array.isArray(fila) && columna(fila, 'FUNCIONARIO') >= 0 && columna(fila, 'PUNTAJE') >= 0);
		if (n < 0 || n > 10) continue;
		const encabezado = hoja.data[n];
		const i: Record<string, number> = {};
		for (const [campo, nombre] of COLUMNAS_CONTROL_CALIDAD) {
			// El segundo REQUERIMIENTO es el que va después del oficio.
			i[campo] = campo === 'requerimientoOficio' ? columna(encabezado, nombre, columna(encabezado, 'EXTCSJBOY') + 1 || encabezado.length) : columna(encabezado, nombre);
		}
		if (i.magistrado < 0) i.magistrado = columna(encabezado, 'MAGISTRADO');
		if (i.calificador < 0) i.calificador = columna(encabezado, 'CALIFICADOR');
		if (i.juzgado < 0 || i.pendiente < 0) continue;
		alguna = true;
		const celda = (fila: unknown[], campo: string) => (i[campo] >= 0 ? fila[i[campo]] : null);

		for (const fila of hoja.data.slice(n + 1)) {
			if (!Array.isArray(fila)) continue;
			const funcionario = texto(celda(fila, 'funcionario'), 200);
			if (!funcionario) continue;
			const fecha = fechaDe(celda(fila, 'fechaProvidencia'));
			const textos = Object.fromEntries(
				COLUMNAS_CONTROL_CALIDAD.filter(([c]) => !['funcionario', 'juzgado', 'fechaProvidencia', 'puntaje'].includes(c)).map(([c]) => [
					c,
					texto(celda(fila, c)),
				])
			) as Record<CampoTexto, string | null>;
			filas.push({
				tipo,
				funcionario,
				juzgado: texto(celda(fila, 'juzgado'), 300) ?? '',
				...textos,
				fechaProvidencia: fecha.fecha,
				fechaTexto: fecha.texto,
				...puntajeDe(celda(fila, 'puntaje')),
			});
		}
	}
	return alguna ? filas : null;
}

/** El año de la mayoría de las providencias. */
export function periodoDeFilas(filas: Pick<FilaControlCalidad, 'fechaProvidencia' | 'fechaTexto'>[]): number | null {
	const porAnio = new Map<number, number>();
	for (const f of filas) {
		const anio = anioDe(f.fechaProvidencia ?? f.fechaTexto);
		if (anio) porAnio.set(anio, (porAnio.get(anio) ?? 0) + 1);
	}
	return [...porAnio.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** Las providencias que cuentan para el factor calidad de los jueces, con su fila. */
export function lecturaDeFilas<F extends FilaControlCalidad>(
	filas: F[]
): Omit<LecturaControlCalidad, 'providencias'> & { providencias: (ProvidenciaCalidad & { fila: F })[] } {
	const jueces = filas.filter((f) => f.tipo === 'juez');
	const providencias: (ProvidenciaCalidad & { fila: F })[] = [];
	let pendientes = 0;
	let fueraDeRango = 0;
	for (const f of jueces) {
		const estado = estadoCalidad(f);
		if (estado === 'pendiente') pendientes++;
		if (estado === 'fueraDeRango') fueraDeRango++;
		if (estado !== 'cuenta') continue;
		providencias.push({ funcionario: f.funcionario, juzgado: f.juzgado, puntaje: f.puntaje!, anio: anioDe(f.fechaProvidencia ?? f.fechaTexto), fila: f });
	}
	return { providencias, pendientes, fueraDeRango, periodo: periodoDeFilas(jueces) };
}

/**
 * Lo que cuenta del archivo para los jueces. La hoja de empleados no se usa para los funcionarios.
 */
export function leerControlCalidad(hojas: { name: string; data: unknown[][] }[]): LecturaControlCalidad | null {
	const filas = leerFilasControlCalidad(hojas);
	if (!filas) return null;
	const lectura = lecturaDeFilas(filas);
	// El periodo, como antes: el de las providencias que cuentan.
	return { ...lectura, periodo: periodoDeFilas(lectura.providencias.map((p) => p.fila)) };
}

/** Nombre de persona comparable: sin tildes ni signos, palabras en orden. */
const palabrasDe = (nombre: string) => normalizarNombre(nombre).split(' ').filter(Boolean);

/** Cuántas letras hay que cambiar, quitar, poner o intercambiar (EDTIH y EDITH) para pasar de una palabra a la otra. */
function distancia(a: string, b: string): number {
	const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
	for (let i = 1; i <= a.length; i++)
		for (let j = 1; j <= b.length; j++) {
			d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
			if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
		}
	return d[a.length][b.length];
}

/**
 * Si el nombre del archivo es el del funcionario:
 * - 'igual': las mismas palabras, en cualquier orden, o uno contiene todas las del otro y
 *   comparten al menos tres (un segundo nombre o apellido que falta en uno de los dos);
 * - 'parecido': las mismas palabras salvo una letra en algunas (VERNAL y BERNAL, KRAMER y
 *   KRAMMER), con al menos una idéntica. Se usa solo si no hay uno igual y es uno solo, y se avisa.
 */
export function comparaFuncionario(a: string, b: string): 'igual' | 'parecido' | null {
	const x = palabrasDe(a);
	const y = palabrasDe(b);
	if (!x.length || !y.length) return null;
	if ([...x].sort().join(' ') === [...y].sort().join(' ')) return 'igual';
	const [corto, largo] = x.length <= y.length ? [x, y] : [y, x];
	if (corto.length >= 3 && corto.every((p) => largo.includes(p))) return 'igual';
	if (x.length !== y.length || x.length < 3) return null;
	// Cada palabra se empareja con una del otro nombre a una letra de distancia, como mucho.
	const libres = [...y];
	let identicas = 0;
	for (const p of x) {
		const i = libres.indexOf(p) >= 0 ? libres.indexOf(p) : libres.findIndex((q) => q.length > 3 && distancia(p, q) <= 1);
		if (i < 0) return null;
		if (libres[i] === p) identicas++;
		libres.splice(i, 1);
	}
	return identicas >= 1 ? 'parecido' : null;
}

/**
 * Las providencias del funcionario: las de su nombre exacto; si no hay, las de un nombre que se
 * parece (una letra distinta en alguna palabra), siempre que sea uno solo, con su aviso.
 */
export function providenciasDe<P extends ProvidenciaCalidad>(
	providencias: P[],
	nombre: string
): { providencias: P[]; comoAparece: string | null } {
	const iguales = providencias.filter((p) => comparaFuncionario(p.funcionario, nombre) === 'igual');
	if (iguales.length) return { providencias: iguales, comoAparece: null };
	const parecidas = providencias.filter((p) => comparaFuncionario(p.funcionario, nombre) === 'parecido');
	const nombres = new Set(parecidas.map((p) => normalizarNombre(p.funcionario)));
	return nombres.size === 1 ? { providencias: parecidas, comoAparece: parecidas[0].funcionario } : { providencias: [], comoAparece: null };
}

const ORDINALES: Record<string, string> = {
	PRIMERO: '1',
	PRIMER: '1',
	SEGUNDO: '2',
	TERCERO: '3',
	TERCER: '3',
	CUARTO: '4',
	QUINTO: '5',
	SEXTO: '6',
	SEPTIMO: '7',
	OCTAVO: '8',
	NOVENO: '9',
	DECIMO: '10',
};
const ABREVIATURAS: Record<string, string> = { CTO: 'CIRCUITO', MPAL: 'MUNICIPAL', CONTROL: 'GARANTIAS' };
const SIN_PESO = new Set([
	'JUZGADO',
	'JUZAGDO',
	'JDO',
	'DE',
	'DEL',
	'LA',
	'LAS',
	'LOS',
	'EL',
	'CON',
	'FUNCION',
	'FUNCIONES',
	'EN',
	'Y',
	'PARA',
	'A',
]);

/** Las palabras que identifican un juzgado: "JUZGADO PRIMERO CIVIL MUNICIPAL DE TUNJA" y "JUZGADO 001 CIVIL MUNICIPAL DE TUNJA" dan lo mismo. */
function claveJuzgado(nombre: string): { numero: string | null; palabras: Set<string> } {
	let numero: string | null = null;
	const palabras = new Set<string>();
	for (const p of palabrasDe(nombre)) {
		if (/^\d+$/.test(p)) {
			numero ??= String(Number(p));
			continue;
		}
		if (ORDINALES[p]) {
			numero ??= ORDINALES[p];
			continue;
		}
		const w = ABREVIATURAS[p] ?? p;
		if (!SIN_PESO.has(w)) palabras.add(w);
	}
	return { numero, palabras };
}

/**
 * Qué tanto se parecen dos nombres de juzgado (0 a algo más de 1). Cuenta las palabras del más
 * corto que están en el otro, porque el archivo suele abreviar ("JUZGADO SEGUNDO PEQUEÑAS
 * CAUSAS"); entre dos igual de contenidos, gana el que tiene menos palabras de sobra. Con
 * números distintos no son el mismo juzgado.
 */
export function parecidoJuzgado(a: string, b: string): number {
	const x = claveJuzgado(a);
	const y = claveJuzgado(b);
	if (x.numero && y.numero && x.numero !== y.numero) return 0;
	const comunes = [...x.palabras].filter((p) => y.palabras.has(p)).length;
	const menor = Math.min(x.palabras.size, y.palabras.size);
	const todas = new Set([...x.palabras, ...y.palabras]).size;
	return menor ? comunes / menor + comunes / todas / 100 : 0;
}

/** Parecido mínimo para dar un juzgado del archivo por uno de la calificación. */
const PARECIDO_MINIMO = 0.5;

export type JuzgadoCalificado = { despachoId: string; nombre: string };
export type CalidadDelJuzgado<P extends ProvidenciaCalidad = ProvidenciaCalidad> = {
	formularios: number;
	suma: number;
	juzgadosArchivo: string[];
	/** Las providencias contadas: las filas del cuadro anexo. */
	providencias: P[];
};

export type CalidadPropuesta<P extends ProvidenciaCalidad = ProvidenciaCalidad> = {
	/** Con un solo juzgado, una entrada sin despachoId: los campos generales de la calificación. */
	juzgados: (CalidadDelJuzgado<P> & { despachoId: string | null; nombre: string })[];
	avisos: string[];
};

const juntar = <P extends ProvidenciaCalidad>(ps: P[]): CalidadDelJuzgado<P> => ({
	formularios: ps.length,
	// Dos decimales, para no arrastrar errores de coma flotante en la suma.
	suma: Math.round(ps.reduce((s, p) => s + p.puntaje, 0) * 100) / 100,
	juzgadosArchivo: [...new Set(ps.map((p) => p.juzgado))],
	providencias: ps,
});

/**
 * Lo que el archivo da para una calificación: con un juzgado, todas sus providencias (el
 * archivo escribe el mismo juzgado de varias maneras); con varios, cada juzgado del archivo se
 * asigna al juzgado de la calificación que más se le parece. Lo que no se puede asignar queda
 * en los avisos y no se cuenta.
 */
export function calidadPropuesta<P extends ProvidenciaCalidad>(providencias: P[], juzgados: JuzgadoCalificado[]): CalidadPropuesta<P> | null {
	if (!providencias.length) return null;
	const avisos: string[] = [];
	const porJuzgado = new Map<string, P[]>();
	for (const p of providencias) porJuzgado.set(p.juzgado, [...(porJuzgado.get(p.juzgado) ?? []), p]);

	if (juzgados.length <= 1) {
		const unico = juzgados[0];
		if (!unico) return { juzgados: [{ despachoId: null, nombre: '', ...juntar(providencias) }], avisos };
		// Como en sus cuadros, cada juzgado aparte: lo de otro juzgado (un encargo fuera del sistema) no se cuenta.
		const otros = [...porJuzgado].filter(([nombre]) => parecidoJuzgado(nombre, unico.nombre) < PARECIDO_MINIMO);
		const propias = providencias.filter((p) => !otros.some(([nombre]) => nombre === p.juzgado));
		const texto = (nombre: string, n: number) =>
			`${n} ${n === 1 ? 'providencia es' : 'providencias son'} de "${nombre || 'sin juzgado'}", que no parece ser ${unico.nombre}`;
		// Si ninguna coincide, el juzgado está escrito de otra forma: se cuentan todas.
		if (!propias.length) {
			for (const [nombre, ps] of otros) avisos.push(`${texto(nombre, ps.length)}. Se contaron; revise si corresponden.`);
			return { juzgados: [{ despachoId: null, nombre: unico.nombre, ...juntar(providencias) }], avisos };
		}
		for (const [nombre, ps] of otros) avisos.push(`${texto(nombre, ps.length)}. No se contaron; si corresponden, súmelas a mano.`);
		return { juzgados: [{ despachoId: null, nombre: unico.nombre, ...juntar(propias) }], avisos };
	}

	const asignadas = new Map<string, P[]>();
	for (const [nombre, ps] of porJuzgado) {
		const puntajes = juzgados.map((j) => ({ j, p: parecidoJuzgado(nombre, j.nombre) })).sort((a, b) => b.p - a.p);
		const [mejor, segundo] = puntajes;
		if (!mejor || mejor.p < PARECIDO_MINIMO || (segundo && segundo.p === mejor.p)) {
			avisos.push(
				`${ps.length} ${ps.length === 1 ? 'providencia' : 'providencias'} de "${nombre || 'sin juzgado'}" no se pudieron asignar a ninguno de sus juzgados y no se contaron.`
			);
			continue;
		}
		asignadas.set(mejor.j.despachoId, [...(asignadas.get(mejor.j.despachoId) ?? []), ...ps]);
	}
	const resultado = juzgados.flatMap((j) => {
		const ps = asignadas.get(j.despachoId);
		return ps?.length ? [{ despachoId: j.despachoId, nombre: j.nombre, ...juntar(ps) }] : [];
	});
	return resultado.length ? { juzgados: resultado, avisos } : { juzgados: [], avisos };
}
