import { puntajeDe, type FilaControlCalidad } from '$lib/core/calificaciones/integral/control-calidad';
import { z } from 'zod';

const texto = (maximo: number) =>
	z
		.string()
		.max(maximo, `Máximo ${maximo} caracteres.`)
		.transform((x) => x.replace(/\s+/g, ' ').trim() || null)
		.nullable()
		.optional()
		.transform((x) => x ?? null);

/** Lo que llega del formulario de una providencia del control de calidad. */
export const esquemaProvidencia = z.object({
	periodo: z.coerce.number().int().min(2000).max(2100),
	tipo: z.enum(['juez', 'empleado']),
	funcionario: z
		.string()
		.transform((x) => x.replace(/\s+/g, ' ').trim())
		.pipe(z.string().min(3, 'Escriba el nombre del funcionario.').max(200)),
	juzgado: z
		.string()
		.transform((x) => x.replace(/\s+/g, ' ').trim())
		.pipe(z.string().min(3, 'Escriba el juzgado.').max(300)),
	categoria: texto(100),
	circuito: texto(100),
	numero: texto(20),
	proceso: texto(200),
	claseProceso: texto(300),
	providencia: texto(300),
	fechaProvidencia: z
		.string()
		.regex(/^(\d{4}-\d{2}-\d{2})?$/, 'La fecha de la providencia no es válida.')
		.optional()
		.transform((x) => (x ? new Date(`${x}T00:00:00Z`) : null)),
	fechaTexto: texto(60),
	calificador: texto(300),
	magistrado: texto(200),
	semestre: texto(20),
	sorteo: texto(20),
	recibido: texto(20),
	pendiente: texto(20),
	paraCorregir: texto(20),
	requerimiento: texto(200),
	lista: texto(100),
	puntaje: z.string().max(60).optional(),
	observacion: texto(2000),
	oficio: texto(200),
	requerimientoOficio: texto(200),
});

/** La fila para guardar: con fecha digitada, el texto de la fecha del Excel ya no hace falta. */
export function filaDelFormulario(d: z.infer<typeof esquemaProvidencia>): Omit<FilaControlCalidad, 'tipo'> & { tipo: 'juez' | 'empleado'; periodo: number } {
	const { puntaje, ...resto } = d;
	return {
		...resto,
		fechaTexto: d.fechaProvidencia ? null : d.fechaTexto,
		...puntajeDe(puntaje),
	};
}

/** El primer error del formulario, para mostrarlo. */
export const primerError = (e: z.ZodError) => e.issues[0]?.message ?? 'Los datos no son válidos.';
