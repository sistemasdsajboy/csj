import { datosDelFuncionario, datosEficiencia } from '$lib/core/calificaciones/integral/datos';
import { redaccionDe, seDigitaIntegral, type EntradaDocumento, type Firmas, type Redaccion } from '$lib/core/calificaciones/integral/documento';
import { conOficioConfigurado, oficioDelPeriodo } from '$lib/core/calificaciones/integral/oficio-escuela';
import { db } from '$lib/server/db-client';
import { error } from '@sveltejs/kit';

/** Ponente y quién notifica del despacho que califica, y presidente, como están configurados hoy (Configuración → Firmas). */
export async function firmasConfiguradas(despachoSeccionalId: string | null | undefined): Promise<Firmas> {
	const [despacho, firmas] = await Promise.all([
		despachoSeccionalId
			? db.despachoSeccional.findFirst({ where: { id: despachoSeccionalId }, select: { ponente: true, notifica: true } })
			: null,
		db.firmasCalificacion.findFirst({ select: { presidente: true } }),
	]);
	return {
		ponente: despacho?.ponente?.trim() || null,
		presidente: firmas?.presidente?.trim() || null,
		notifica: despacho?.notifica?.nombre?.trim() ? despacho.notifica : null,
	};
}

/** El oficio de la Escuela Judicial configurado para el periodo, citado como lo cita el despacho (null si no hay). */
export async function oficioConfigurado(periodo: number, redaccion: Redaccion | null): Promise<string | null> {
	const firmas = await db.firmasCalificacion.findFirst({ select: { oficiosEscuela: true } });
	return oficioDelPeriodo(firmas?.oficiosEscuela, periodo, redaccion);
}

/**
 * Lo que necesita el formato de calificación integral de una calificación:
 * los datos del sistema (funcionario, factor eficiencia) y lo digitado.
 * Responde 404 si no existe y 400 si aún no tiene factor eficiencia generado.
 */
export async function cargarEntrada(calificacionId: string) {
	const cp = await db.calificacionPeriodo.findFirst({ where: { id: calificacionId }, include: { despachoSeccional: true } });
	if (!cp) error(404, 'Calificación no encontrada');
	if (!(await db.calificacionDespacho.count({ where: { calificacionId: cp.id } })))
		error(400, 'La calificación aún no se ha generado: no hay factor eficiencia para el formato.');

	const redaccion = redaccionDe(cp.despachoSeccional?.numero);
	const [funcionario, eficiencia, oficio] = await Promise.all([
		datosDelFuncionario(cp.funcionarioId),
		datosEficiencia(cp.id),
		oficioConfigurado(cp.periodo, redaccion),
	]);
	const entrada: EntradaDocumento = {
		periodo: cp.periodo,
		funcionario: { nombres: funcionario.nombres, apellidos: funcionario.apellidos, cedula: funcionario.cedula, genero: funcionario.genero },
		eficiencia,
		// Sin oficio propio, los textos citan el configurado para el periodo.
		integral: conOficioConfigurado(cp.integral, oficio),
		redaccion,
		// Mientras se puede digitar (revisión o aprobada), se compara con la configuración;
		// en otro estado, las firmas quedan como se guardaron.
		firmasConfiguradas: seDigitaIntegral(cp.estado) ? await firmasConfiguradas(cp.despachoSeccionalId) : undefined,
	};
	return { cp, funcionario, eficiencia, entrada, oficio };
}
