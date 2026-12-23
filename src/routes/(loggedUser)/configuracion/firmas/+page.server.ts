import { exigirRol } from '$lib/server/acceso';
import { db } from '$lib/server/db-client';
import { textoOficio } from '$lib/core/calificaciones/integral/oficio-escuela';
import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

/**
 * Quién firma los formatos de calificación integral: el consejero ponente de
 * cada despacho que califica y quien preside la sala; y, por despacho, quién
 * notifica por correo electrónico (con él, la notificación del formato sale
 * llena). Cada calificación toma lo configurado al guardarse.
 *
 * También el oficio de la Escuela Judicial de cada periodo: lo toman todas las
 * calificaciones del periodo que no tienen uno propio, sin digitarlo en cada una.
 */

const MAXIMO = 200;
const MAXIMO_CEDULA = 30;
const MAXIMO_OFICIO = 60;

/** Los periodos que tienen calificaciones, más los que ya tienen oficio configurado, del más reciente al más antiguo. */
async function periodos(configurados: number[]) {
	const conCalificacion = await db.calificacionPeriodo.findMany({ distinct: ['periodo'], select: { periodo: true } });
	return [...new Set([...conCalificacion.map((c) => c.periodo), ...configurados])].sort((a, b) => b - a);
}

/** Lo último que se digitó a mano en una calificación, para tenerlo a la vista al configurar por primera vez. */
async function ultimosUsados() {
	const recientes = await db.calificacionPeriodo.findMany({
		where: { integral: { isSet: true } },
		select: { despachoSeccionalId: true, integral: true },
		orderBy: { id: 'desc' },
		take: 100,
	});
	const ponente = (despachoSeccionalId: string) =>
		recientes.find((c) => c.despachoSeccionalId === despachoSeccionalId && c.integral?.ponente?.trim())?.integral?.ponente?.trim() ?? null;
	const presidente = recientes.find((c) => c.integral?.presidente?.trim())?.integral?.presidente?.trim() ?? null;
	return { ponente, presidente };
}

export const load = (async ({ locals }) => {
	exigirRol(locals, 'admin');
	const [despachos, firmas, usados] = await Promise.all([
		db.despachoSeccional.findMany({
			select: { id: true, nombre: true, numero: true, ponente: true, notifica: true },
			orderBy: { numero: 'asc' },
		}),
		db.firmasCalificacion.findFirst({ select: { presidente: true, oficiosEscuela: true } }),
		ultimosUsados(),
	]);
	const oficios = firmas?.oficiosEscuela ?? [];
	return {
		oficios: (await periodos(oficios.map((o) => o.periodo))).map((periodo) => {
			const o = oficios.find((x) => x.periodo === periodo);
			return {
				periodo,
				numero: o?.numero ?? '',
				fecha: o ? o.fecha.toISOString().slice(0, 10) : '',
				comoLoCita: o ? { despacho1: textoOficio(o, 'despacho1'), despacho2: textoOficio(o, 'despacho2') } : null,
			};
		}),
		maximoOficio: MAXIMO_OFICIO,
		despachos: despachos.map((d) => ({ ...d, ultimoUsado: d.ponente ? null : usados.ponente(d.id) })),
		presidente: firmas?.presidente ?? '',
		presidenteUltimoUsado: firmas?.presidente ? null : usados.presidente,
		maximo: MAXIMO,
	};
}) satisfies PageServerLoad;

const limpio = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

export const actions = {
	guardar: async ({ request, locals }) => {
		exigirRol(locals, 'admin');
		const datos = await request.formData();
		const presidente = limpio(datos.get('presidente'));
		// Los despachos salen de la base; del formulario solo se lee el campo de cada uno.
		const despachos = await db.despachoSeccional.findMany({ select: { id: true } });
		const ponentes = despachos.map((d) => ({
			id: d.id,
			ponente: limpio(datos.get(`ponente_${d.id}`)),
			notifica: {
				nombre: limpio(datos.get(`notificaNombre_${d.id}`)),
				cargo: limpio(datos.get(`notificaCargo_${d.id}`)),
				cedula: limpio(datos.get(`notificaCedula_${d.id}`)),
				expedicion: limpio(datos.get(`notificaExpedicion_${d.id}`)),
			},
		}));
		const largos = (p: (typeof ponentes)[number]) =>
			[p.ponente, p.notifica.nombre, p.notifica.cargo, p.notifica.expedicion].some((t) => t.length > MAXIMO) ||
			p.notifica.cedula.length > MAXIMO_CEDULA;
		if (presidente.length > MAXIMO || ponentes.some(largos))
			return fail(400, { error: `Cada campo admite máximo ${MAXIMO} caracteres (la cédula, ${MAXIMO_CEDULA}).` });
		if (ponentes.some((p) => !p.notifica.nombre && (p.notifica.cargo || p.notifica.cedula || p.notifica.expedicion)))
			return fail(400, { error: 'Para configurar quién notifica hace falta su nombre.' });

		// Oficio de la Escuela Judicial por periodo: los periodos salen de la base; número y fecha van juntos.
		const actual = await db.firmasCalificacion.findFirst({ select: { id: true, oficiosEscuela: true } });
		const oficiosEscuela: { periodo: number; numero: string; fecha: Date }[] = [];
		for (const periodo of await periodos((actual?.oficiosEscuela ?? []).map((o) => o.periodo))) {
			const numero = limpio(datos.get(`oficioNumero_${periodo}`));
			const textoFecha = limpio(datos.get(`oficioFecha_${periodo}`));
			if (!numero && !textoFecha) continue;
			const fecha = /^\d{4}-\d{2}-\d{2}$/.test(textoFecha) ? new Date(`${textoFecha}T00:00:00.000Z`) : null;
			if (!numero || !fecha || Number.isNaN(fecha.getTime()))
				return fail(400, { error: `El oficio de la Escuela Judicial de ${periodo} necesita el número y la fecha.` });
			if (numero.length > MAXIMO_OFICIO)
				return fail(400, { error: `El número del oficio admite máximo ${MAXIMO_OFICIO} caracteres.` });
			oficiosEscuela.push({ periodo, numero, fecha });
		}

		await db.$transaction([
			...ponentes.map((p) =>
				db.despachoSeccional.update({
					where: { id: p.id },
					data: {
						ponente: p.ponente || null,
						// Sin nombre, sin quién notifica: la notificación del formato sale en blanco.
						notifica: p.notifica.nombre
							? {
									nombre: p.notifica.nombre,
									cargo: p.notifica.cargo || null,
									cedula: p.notifica.cedula || null,
									expedicion: p.notifica.expedicion || null,
								}
							: null,
					},
				})
			),
			actual
				? db.firmasCalificacion.update({ where: { id: actual.id }, data: { presidente: presidente || null, oficiosEscuela } })
				: db.firmasCalificacion.create({ data: { presidente: presidente || null, oficiosEscuela } }),
		]);
		return {
			success: true,
			mensaje:
				'Firmas guardadas. Las calificaciones que aún no tienen firmas las toman de inmediato; las que ya tenían, cuando se vuelvan a guardar. ' +
				'El oficio de la Escuela Judicial lo toman de inmediato todas las calificaciones del periodo que no citan otro.',
		};
	},
} satisfies Actions;
