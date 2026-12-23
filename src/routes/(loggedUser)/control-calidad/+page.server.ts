import { estadoCalidad, MAXIMO_POR_FORMULARIO } from '$lib/core/calificaciones/integral/control-calidad';
import { exigirRol } from '$lib/server/acceso';
import { esquemaProvidencia, filaDelFormulario, primerError } from '$lib/server/control-calidad/formulario';
import {
	filasDelPeriodo,
	importarControlCalidad,
	leerArchivoControlCalidad,
	periodosConControl,
	TAMANO_MAXIMO_CONTROL_CALIDAD,
} from '$lib/server/control-calidad/registro';
import { db } from '$lib/server/db-client';
import { normalizarNombre } from '$lib/utils/normalizar-nombre';
import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

/** Quienes digitan la calificación integral: los mismos que llevan el control de calidad. */
const ROLES_QUE_DIGITAN = ['reviewer', 'admin'] as const;

const claveDe = (nombre: string) => normalizarNombre(nombre);
const dia = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : '');

/**
 * Control de calidad: lo que antes se llevaba en el Excel "CONTROL CALIDAD". Por año y por
 * jueces o empleados: el resumen de cada funcionario y, al elegir uno, sus providencias.
 */
export const load = (async ({ url, locals }) => {
	const periodos = await periodosConControl();
	const pedido = Number(url.searchParams.get('anio'));
	const anio =
		Number.isInteger(pedido) && pedido >= 2000 && pedido <= 2100 ? pedido : (periodos[0]?.periodo ?? new Date().getFullYear() - 1);
	const tipo = url.searchParams.get('tipo') === 'empleado' ? 'empleado' : 'juez';
	const buscar = (url.searchParams.get('buscar') ?? '').slice(0, 100);
	const elegido = url.searchParams.get('funcionario');

	const filas = await filasDelPeriodo(anio, tipo);

	// Resumen por funcionario (el nombre escrito igual, sin tildes ni espacios de sobra).
	const grupos = new Map<
		string,
		{ clave: string; nombres: Map<string, number>; juzgados: Set<string>; filas: number; cuentan: number; suma: number; pendientes: number }
	>();
	for (const f of filas) {
		const clave = claveDe(f.funcionario);
		const g = grupos.get(clave) ?? { clave, nombres: new Map(), juzgados: new Set(), filas: 0, cuentan: 0, suma: 0, pendientes: 0 };
		g.nombres.set(f.funcionario, (g.nombres.get(f.funcionario) ?? 0) + 1);
		if (f.juzgado) g.juzgados.add(f.juzgado);
		g.filas++;
		const estado = estadoCalidad(f);
		if (estado === 'cuenta') {
			g.cuentan++;
			g.suma += f.puntaje!;
		}
		if (estado === 'pendiente') g.pendientes++;
		grupos.set(clave, g);
	}
	const filtro = claveDe(buscar);
	const resumen = [...grupos.values()]
		.map((g) => ({
			clave: g.clave,
			nombre: [...g.nombres.entries()].sort((a, b) => b[1] - a[1])[0][0],
			juzgados: [...g.juzgados],
			filas: g.filas,
			cuentan: g.cuentan,
			suma: Math.round(g.suma * 100) / 100,
			pendientes: g.pendientes,
		}))
		.filter((g) => !filtro || g.clave.includes(filtro) || g.juzgados.some((j) => claveDe(j).includes(filtro)))
		.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

	const detalle = elegido
		? filas
				.filter((f) => claveDe(f.funcionario) === elegido)
				.map((f) => ({
					...f,
					actualizado: undefined,
					fechaProvidencia: dia(f.fechaProvidencia),
					estado: estadoCalidad(f),
				}))
		: null;

	return {
		periodos,
		anio,
		tipo,
		buscar,
		elegido: detalle?.length ? elegido : null,
		nombreElegido: resumen.find((r) => r.clave === elegido)?.nombre ?? grupos.get(elegido ?? '')?.nombres.keys().next().value ?? null,
		detalle: detalle?.length ? detalle : null,
		resumen,
		total: filas.length,
		// Para escribir igual que en lo ya digitado.
		funcionarios: [...new Set(filas.map((f) => f.funcionario))].sort((a, b) => a.localeCompare(b, 'es')),
		juzgadosDigitados: [...new Set(filas.map((f) => f.juzgado).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')),
		puedeEditar: ROLES_QUE_DIGITAN.some((r) => locals.user?.roles.includes(r)),
		maximo: MAXIMO_POR_FORMULARIO,
	};
}) satisfies PageServerLoad;

const formularioComoObjeto = (datos: FormData) => Object.fromEntries([...datos.entries()].filter(([, v]) => typeof v === 'string'));

export const actions = {
	/** Carga el Excel del control de calidad de un año: reemplaza lo que haya de ese año. */
	importar: async ({ request, locals }) => {
		const usuario = exigirRol(locals, ...ROLES_QUE_DIGITAN);
		const datos = await request.formData();
		const archivo = datos.get('archivo');
		const anio = Number(datos.get('anio'));
		const confirmado = datos.get('reemplazar') === 'si';
		if (!Number.isInteger(anio) || anio < 2000 || anio > 2100) return fail(400, { errorImportar: 'Escriba el año del control de calidad.' });
		if (!(archivo instanceof File) || archivo.size === 0) return fail(400, { errorImportar: 'Seleccione el archivo de control de calidad.' });
		if (!/\.xlsx?$/i.test(archivo.name)) return fail(400, { errorImportar: 'El archivo debe ser de Excel (.xlsx).' });
		if (archivo.size > TAMANO_MAXIMO_CONTROL_CALIDAD) return fail(400, { errorImportar: 'El archivo es demasiado grande (máximo 8 MB).' });
		let lectura;
		try {
			lectura = leerArchivoControlCalidad(await archivo.arrayBuffer());
		} catch {
			return fail(400, { errorImportar: 'No se pudo leer el archivo. Verifique que sea el Excel del control de calidad.' });
		}
		if (!lectura || !lectura.filas.length)
			return fail(400, {
				errorImportar: 'El archivo no tiene una hoja con las columnas FUNCIONARIO, JUZGADO, PUNTAJE y PENDIENTE, o no trae filas.',
			});
		if (lectura.periodo && lectura.periodo !== anio)
			return fail(400, {
				errorImportar: `La mayoría de las providencias del archivo son de ${lectura.periodo}, no de ${anio}. Verifique el año o el archivo.`,
			});
		const existentes = await db.providenciaCalidad.count({ where: { periodo: anio } });
		if (existentes && !confirmado)
			return fail(400, {
				errorImportar: `Ya hay ${existentes} filas del control de calidad de ${anio} en el sistema. Para cambiarlas por las del archivo, marque "Reemplazar" y vuelva a cargarlo. Lo digitado en el sistema de ese año se pierde.`,
				pedirReemplazo: true,
			});
		const { creadas } = await importarControlCalidad(anio, lectura.filas, usuario.username);
		return {
			importado: {
				anio,
				creadas,
				jueces: lectura.filas.filter((f) => f.tipo === 'juez').length,
				empleados: lectura.filas.filter((f) => f.tipo === 'empleado').length,
			},
		};
	},

	/** Agrega una providencia o guarda los cambios de una que ya está. */
	guardar: async ({ request, locals }) => {
		const usuario = exigirRol(locals, ...ROLES_QUE_DIGITAN);
		const datos = await request.formData();
		const id = String(datos.get('id') ?? '');
		if (id && !/^[0-9a-f]{24}$/.test(id)) return fail(400, { errorFila: 'La providencia no es válida.', id });
		const r = esquemaProvidencia.safeParse(formularioComoObjeto(datos));
		if (!r.success) return fail(400, { errorFila: primerError(r.error), id });
		const fila = filaDelFormulario(r.data);
		const actual = id ? await db.providenciaCalidad.findUnique({ where: { id }, select: { id: true, puntajeTexto: true } }) : null;
		if (id && !actual) return fail(404, { errorFila: 'La providencia ya no existe. Recargue la página.', id });
		// Un puntaje que no es un número de 0 a 42 se rechaza al digitarlo; si ya venía así del Excel, se deja.
		if (fila.puntajeTexto && fila.puntajeTexto !== actual?.puntajeTexto)
			return fail(400, {
				errorFila: `El puntaje debe ser un número de 0 a ${MAXIMO_POR_FORMULARIO}, con coma para los decimales. Déjelo vacío si el formulario no ha llegado.`,
				id,
			});
		if (id) {
			await db.providenciaCalidad.update({ where: { id }, data: { ...fila, actualizadoPor: usuario.username } });
		} else {
			const ultima = await db.providenciaCalidad.findFirst({ where: { periodo: fila.periodo }, orderBy: { orden: 'desc' }, select: { orden: true } });
			await db.providenciaCalidad.create({ data: { ...fila, orden: (ultima?.orden ?? -1) + 1, actualizadoPor: usuario.username } });
		}
		return { guardada: true, id, clave: claveDe(fila.funcionario) };
	},

	/** Borra una providencia digitada por error. */
	borrar: async ({ request, locals }) => {
		exigirRol(locals, ...ROLES_QUE_DIGITAN);
		const id = String((await request.formData()).get('id') ?? '');
		if (!/^[0-9a-f]{24}$/.test(id)) return fail(400, { errorFila: 'La providencia no es válida.', id });
		const borradas = await db.providenciaCalidad.deleteMany({ where: { id } });
		return { borrada: borradas.count > 0 };
	},
} satisfies Actions;
