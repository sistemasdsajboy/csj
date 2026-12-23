import { describe, expect, it } from 'vitest';
import { esquemaProvidencia, filaDelFormulario } from './formulario';

describe('formulario de una providencia del control de calidad', () => {
	const base = { periodo: '2025', tipo: 'juez', funcionario: '  ANA  PÉREZ ', juzgado: 'JUZGADO 1 CIVIL MUNICIPAL DE TUNJA' };

	it('limpia los textos, convierte la fecha y el puntaje, y deja vacío lo que no se digitó', () => {
		const r = esquemaProvidencia.safeParse({ ...base, fechaProvidencia: '2025-03-10', puntaje: '38,5', proceso: ' ', fechaTexto: '1y2/11/2025' });
		expect(r.success).toBe(true);
		const f = filaDelFormulario(r.data!);
		expect(f).toMatchObject({ periodo: 2025, funcionario: 'ANA PÉREZ', proceso: null, puntaje: 38.5, puntajeTexto: null, fechaTexto: null });
		expect(f.fechaProvidencia).toEqual(new Date(Date.UTC(2025, 2, 10)));
	});

	it('sin fecha digitada conserva la del Excel; sin puntaje no cuenta', () => {
		const f = filaDelFormulario(esquemaProvidencia.parse({ ...base, fechaProvidencia: '', fechaTexto: '1y2/11/2025', puntaje: '' }));
		expect(f).toMatchObject({ fechaProvidencia: null, fechaTexto: '1y2/11/2025', puntaje: null, puntajeTexto: null });
	});

	it('rechaza lo que no es válido', () => {
		expect(esquemaProvidencia.safeParse({ ...base, funcionario: 'A' }).success).toBe(false);
		expect(esquemaProvidencia.safeParse({ ...base, tipo: 'otro' }).success).toBe(false);
		expect(esquemaProvidencia.safeParse({ ...base, periodo: '1990' }).success).toBe(false);
		expect(esquemaProvidencia.safeParse({ ...base, fechaProvidencia: '10/03/2025' }).success).toBe(false);
		expect(esquemaProvidencia.safeParse({ ...base, observacion: 'x'.repeat(2001) }).success).toBe(false);
	});
});
