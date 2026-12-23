import { describe, expect, it } from 'vitest';
import { filasCuadro } from './cuadro-sala';

const sala = new Date(Date.UTC(2026, 11, 22));
const vacio = { calidadFormularios: null, calidadSuma: null, organizacionOpcion: null, organizacionPuntaje: null, juzgados: [] };

describe('cuadro de datos para la calificación', () => {
	it('un juzgado: una fila con calidad, organización, su observación y el texto de la agenda', () => {
		const [f] = filasCuadro([
			{
				fechaSala: sala,
				nombre: 'CLARA INES VARGAS RUEDA',
				agenda: 'Calificación de servicios de la doctora Clara Inés Vargas Rueda. Despacho I.\u00a0\u00a0',
				juzgados: [{ despachoId: 'a', nombre: 'JUZGADO 003 CIVIL MUNICIPAL DE TUNJA' }],
				integral: { ...vacio, calidadFormularios: 25, calidadSuma: 988, organizacionOpcion: 'sinEscuela' },
			},
		]);
		expect(f).toEqual([
			sala,
			1,
			'CLARA INES VARGAS RUEDA',
			25,
			39.52,
			10,
			'No participó en las actividades de la EJRLB',
			'Calificación de servicios de la doctora Clara Inés Vargas Rueda. Despacho I.',
		]);
	});

	it('varios juzgados: una fila por juzgado, con su nombre en la observación y la agenda solo en la primera', () => {
		const filas = filasCuadro([
			{
				fechaSala: sala,
				nombre: 'RUTH ELENA MORA DIAZ',
				agenda: 'Calificación de servicios de la doctora Ruth Elena Mora Díaz.',
				juzgados: [
					{ despachoId: 'g', nombre: 'JUZGADO 001 PROMISCUO DE FAMILIA DEL CIRCUITO DE GARAGOA' },
					{ despachoId: 't', nombre: 'JUZGADO 002 DE FAMILIA DE TUNJA' },
				],
				integral: {
					...vacio,
					juzgados: [
						{
							...vacio,
							despachoId: 't',
							calidadFormularios: 6,
							calidadSuma: 205,
							organizacionOpcion: 'sinAmbos',
							calidadArticulo29: null,
							organizacionFechaVisita: null,
							circuito: null,
							formularioOrganizacion: null,
						},
					],
				},
			},
		]);
		expect(filas.map((f) => [f[1], f[3], f[4], f[5], f[6], !!f[7]])).toEqual([
			[1, null, null, null, 'Juzgado 001 Promiscuo de Familia del Circuito de Garagoa', true],
			[1, 6, 34.17, 9, 'Juzgado 002 de Familia de Tunja. No participó en las actividades de la ARL ni de la EJRLB', false],
		]);
	});
});
