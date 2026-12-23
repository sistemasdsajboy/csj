import PizZip from 'pizzip';
import { describe, expect, it } from 'vitest';
import { datosDocumento, type EntradaDocumento } from '$lib/core/calificaciones/integral/documento';
import { disposicionArchivo, estiloParrafoDespacho1, generarFormatoIntegral } from './generar';

const fecha = (s: string) => new Date(`${s}T00:00:00Z`);
const textoDelDocx = (b: Buffer) => {
	const xml = new PizZip(b).file('word/document.xml')!.asText();
	return xml.replace(/<w:p[ >]/g, '\n<w:p ').replace(/<[^>]+>/g, '');
};

const integral = {
	fechaSala: fecha('2026-11-13'),
	cargoCarrera: { cargo: 'Juez Administrativo', municipio: 'Municipio de Prueba', distrito: 'Distrito de Prueba' },
	provisionalidad: [],
	calidadFormularios: 13,
	calidadSuma: 512,
	calidadArticulo29: null,
	organizacionFechaVisita: fecha('2026-07-24'),
	organizacionOpcion: 'sinArl',
	organizacionPuntaje: null,
	oficioEscuela: null,
	circuito: null,
	formularioOrganizacion: null,
	juzgados: [],
	publicacionesPuntaje: 0,
	calidadMotivacion: null,
	organizacionMotivacion: null,
	publicacionesMotivacion: null,
	eficienciaMotivacion: null,
	descuentosEditados: [],
	plantillasEficiencia: [],
	motivacionLibre: null,
	periodoDesde: null,
	periodoHasta: null,
	ponente: 'Consejera Ponente: NOMBRE DE PRUEBA',
	presidente: 'NOMBRE DE PRUEBA',
	notifica: null,
	iniciales: 'AAA/BBB/',
};

const entrada = (over: Partial<EntradaDocumento> = {}): EntradaDocumento => ({
	periodo: 2025,
	funcionario: { nombres: 'Nombre De Prueba', apellidos: 'Apellido Prueba', cedula: '12345678', genero: 'femenino' },
	eficiencia: {
		ponderada: 21.35,
		despachos: [
			{
				nombre: 'JUZGADO 001 ADMINISTRATIVO DE PRUEBA',
				desde: fecha('2025-01-01'),
				hasta: fecha('2025-12-31'),
				diasHabilesDespacho: 228,
				diasLaborables: 228,
				diasLaborados: 225,
				descuentos: null,
				cargaEfectivaTotal: 754,
				egresoEfectivoTotal: 263,
				capacidad: 652,
				conEscritos: false,
				oral: { cargaDespacho: 714, cargaFuncionario: 714, cargaProporcional: 704.6, egreso: 263, total: 16.35, desglose: null },
				escrito: null,
				garantias: null,
				audiencias: { programadas: 41, atendidas: 41, ajenas: 0, justificadas: 0, noJustificadas: 0, puntaje: 5 },
				oralMasAudiencias: 21.35,
				total: 21.35,
			},
		],
	},
	integral,
	redaccion: 'despacho2',
	...over,
});

describe('generarFormatoIntegral', () => {
	it('llena las celdas y no deja ninguna marca sin reemplazar', () => {
		const texto = textoDelDocx(generarFormatoIntegral(datosDocumento(entrada())));
		expect(texto).not.toMatch(/[{}]/);
		expect(texto).toContain('APELLIDO PRUEBA');
		expect(texto).toContain('12345678');
		expect(texto).toContain('JUEZ ADMINISTRATIVO');
		expect(texto).toContain('1. FACTOR CALIDAD.');
		expect(texto).toContain('3. FACTOR EFICIENCIA O RENDIMIENTO');
		expect(texto).toContain('se notifica personalmente a la doctora Nombre de Prueba Apellido Prueba, identificada');
		expect(texto).toContain('AAA/BBB/ Aprobada en Sesión del 13 de noviembre de 2026.');
		expect(texto).toContain('La notificada,');
		expect(texto).not.toContain('notificado (a)');
	});

	it('la nota integral y la X de la categoría: 39,38 + 21,35 + 11 + 0 = 72, buena', () => {
		const d = datosDocumento(entrada());
		expect(d).toMatchObject({
			calidad: '39,38',
			eficiencia: '21,35',
			organizacion: '11',
			publicaciones: '0',
			integral: '72',
			xBuena: 'X',
			xExcelente: '',
		});
	});

	it('las dos filas de cargo en provisionalidad van siempre, como en el formato; con un cargo, se llena la primera', () => {
		const sin = textoDelDocx(generarFormatoIntegral(datosDocumento(entrada())));
		expect(sin.match(/CARGO EN PROVISIONALIDAD/g)).toHaveLength(2);
		const con = textoDelDocx(
			generarFormatoIntegral(
				datosDocumento(
					entrada({ integral: { ...integral, provisionalidad: [{ cargo: 'Juez Civil', municipio: 'Tunja', distrito: 'Tunja' }] } })
				)
			)
		);
		expect(con.match(/CARGO EN PROVISIONALIDAD/g)).toHaveLength(2);
		expect(con).toContain('JUEZ CIVIL');
	});

	it('la resolución de exclusión solo aparece si la calificación es insatisfactoria', () => {
		const buena = textoDelDocx(generarFormatoIntegral(datosDocumento(entrada())));
		expect(buena).not.toContain('RESUELVE');
		expect(buena).not.toContain('Sólo para calificaciones insatisfactorias');
		const mala = textoDelDocx(generarFormatoIntegral(datosDocumento(entrada({ integral: { ...integral, calidadSuma: 13 } }))));
		expect(mala).toContain('RESUELVE');
		expect(mala).toContain('Sólo para calificaciones insatisfactorias');
		expect(mala).not.toMatch(/[{}]/);
	});

	it('la fecha de la sala es la de la calificación y se repite en la notificación y al final', () => {
		const texto = textoDelDocx(generarFormatoIntegral(datosDocumento(entrada())));
		expect(texto).toContain(
			'el presente acto administrativo proferido por el Consejo Seccional de la Judicatura de Boyacá y Casanare, ' +
				'el día trece (13) del mes de noviembre (11) de dos mil veintiséis (2026).'
		);
		expect(datosDocumento(entrada())).toMatchObject({ salaDia: '13', salaMes: '11', salaAnio: '2026' });
		// El periodo a calificar es el año calificado completo.
		expect(datosDocumento(entrada())).toMatchObject({
			desdeDia: '01',
			desdeMes: '01',
			desdeAnio: '2025',
			hastaDia: '31',
			hastaMes: '12',
			hastaAnio: '2025',
		});
		// El día 1 se escribe "primero".
		const primero = datosDocumento(entrada({ integral: { ...integral, fechaSala: fecha('2027-03-01') } }));
		expect(primero).toMatchObject({ proferidoDia: 'primero', proferidoDiaNum: '1', proferidoMes: 'marzo', proferidoAnio: 'veintisiete' });
		// Sin fecha de sala, los espacios quedan en blanco como en el formato oficial.
		const sinSala = textoDelDocx(generarFormatoIntegral(datosDocumento(entrada({ integral: { ...integral, fechaSala: null } }))));
		expect(sinSala).toContain('el día _______________ (______) del mes de _____________________ (_______) de dos mil _________ (_______).');
		expect(sinSala).not.toMatch(/[{}]/);
	});

	it('lo que falta por digitar sale entre corchetes en el borrador', () => {
		const texto = textoDelDocx(generarFormatoIntegral(datosDocumento(entrada({ integral: null }))));
		expect(texto).toContain('[Pendiente: digitar el número de formularios');
		expect(texto).not.toMatch(/[{}]/);
	});

	it('despacho sin textos predeterminados: la motivación digitada a mano', () => {
		const docx = generarFormatoIntegral(
			datosDocumento(entrada({ redaccion: null, integral: { ...integral, motivacionLibre: 'Primer párrafo.\n\nSegundo párrafo.' } }))
		);
		const texto = textoDelDocx(docx);
		expect(texto).toContain('Primer párrafo.');
		expect(texto).toContain('Segundo párrafo.');
		expect(texto).not.toContain('1. FACTOR CALIDAD.');
		// Sin título no queda una línea vacía arriba: el primer párrafo de la celda de
		// la motivación es el texto digitado.
		const xml = new PizZip(docx).file('word/document.xml')!.asText();
		const texto1 = xml.indexOf('Primer párrafo.');
		const celda = Math.max(xml.lastIndexOf('<w:tc>', texto1), xml.lastIndexOf('<w:tc ', texto1));
		expect(texto1).toBeLessThan(xml.indexOf('</w:p>', celda));
	});

	it('la marca de borrador sale solo mientras está en revisión, y sin ella no queda línea de más', () => {
		const xml = (b: Buffer) => new PizZip(b).file('word/document.xml')!.asText();
		const con = generarFormatoIntegral({ ...datosDocumento(entrada()), borrador: true });
		const sin = generarFormatoIntegral({ ...datosDocumento(entrada()), borrador: false });
		expect(textoDelDocx(con)).toContain('BORRADOR – CALIFICACIÓN EN REVISIÓN, SIN APROBAR');
		expect(textoDelDocx(sin)).not.toContain('BORRADOR');
		// Con la marca hay exactamente un párrafo más: el del aviso.
		const parrafos = (x: string) => (x.match(/<w:p[ >]/g) ?? []).length;
		expect(parrafos(xml(con)) - parrafos(xml(sin))).toBe(1);
	});

	it('sin quién notifica, la notificación queda en blanco como en el formato oficial', () => {
		const texto = textoDelDocx(generarFormatoIntegral(datosDocumento(entrada())));
		expect(texto).toContain('En ___________________________ a los  _______________  (____)  días del mes de noviembre');
		expect(texto).toContain('C.C. No. ________________ de ___________________');
		expect(texto).toContain('C.C. No. ________________ de ___________________');
		expect(texto).toContain('ante el Consejo Seccional de la Judicatura y el de apelación');
		expect(texto).not.toContain('Tunja,');
		expect(texto).not.toContain('Por Correo Electrónico');
	});

	it('despacho 1 con quién notifica: la notificación sale llena, como en su formato', () => {
		const notifica = { nombre: 'NOMBRE DE QUIEN NOTIFICA', cargo: 'Secretaria', cedula: '1000000', expedicion: 'Tunja - Boyacá' };
		const texto = textoDelDocx(
			generarFormatoIntegral(datosDocumento(entrada({ redaccion: 'despacho1', integral: { ...integral, notifica } })))
		);
		expect(texto).not.toMatch(/[{}]/);
		// Al pie de la letra de sus formatos: "del año", "a la doctora NOMBRE- cédula..." y el día en cifras.
		expect(texto).toMatch(
			/En Tunja, a los \(ver correo electrónico\) días del mes de noviembre del año dos mil veintiséis \(2026\), se notifica personalmente (al doctor|a la doctora|al \(a la\) doctor \(a\)) NOMBRE DE PRUEBA APELLIDO PRUEBA- cédula de ciudadanía No\. 12345678, el presente acto administrativo proferido por el Consejo Seccional de la Judicatura de Boyacá y Casanare, el día 13 del mes de noviembre de dos mil veintiséis \(2026\)\./
		);
		expect(texto).not.toContain('identificad');
		expect(texto).toContain('ante el Consejo Seccional de la Judicatura de Boyacá y Casanare y el de apelación');
		expect(texto).toContain('C.C. No. 12345678__ de _______________');
		expect(texto).toContain('NOMBRE DE QUIEN NOTIFICA – SECRETARIA - (Por Correo Electrónico)');
		expect(texto).toContain('C.C. No. 1000000 de Tunja - Boyacá');
		expect(texto).toContain('Nombre: NOMBRE DE PRUEBA APELLIDO PRUEBA');
		expect(texto).toContain('Nombre: NOMBRE DE QUIEN NOTIFICA - Secretaria');
		expect(texto).toContain('AAA/BBB/ Aprobada en sesión del día 13 del mes de noviembre de 2026');
	});

	it('la motivación del despacho 1 sale con la letra y los espacios de sus formatos; el resto no cambia', () => {
		const datos = datosDocumento(entrada({ redaccion: 'despacho1' }));
		const xmlDe = (b: Buffer) => new PizZip(b).file('word/document.xml')!.asText();
		const normal = xmlDe(generarFormatoIntegral(datos));
		const d1 = xmlDe(generarFormatoIntegral(datos, { despacho1: true }));
		const marcados = (xml: string, sz: number) => xml.split(`<w:w w:val="100"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>`).length - 1;
		expect(marcados(normal, 20)).toBeGreaterThan(0);
		// Garamond 8, sin rastro de Arial 10 en la motivación.
		expect(marcados(d1, 16)).toBe(marcados(normal, 20));
		expect(marcados(d1, 20)).toBe(0);
		expect(d1).toContain('<w:rFonts w:ascii="Garamond" w:hAnsi="Garamond" w:cs="Arial"/><w:w w:val="100"/>');
		// Justificado, a renglón seguido y 6 puntos antes de cada párrafo.
		expect(d1).toContain('<w:spacing w:before="120" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="both"/>');
		expect(d1).not.toContain('w:line="264"');
		// La ponente, centrada.
		const ponente = d1.slice(d1.lastIndexOf('<w:p ', d1.indexOf('Consejera Ponente')), d1.indexOf('Consejera Ponente'));
		expect(ponente).toContain('<w:jc w:val="center"/>');
		// Fuera de la motivación y la línea de la ponente, todo igual.
		const fuera = (xml: string) => xml.replace(/<w:p[ >](?:(?!<\/w:p>)[\s\S])*?(<w:w w:val="100"\/>|Consejera Ponente)[\s\S]*?<\/w:p>/g, '');
		expect(fuera(d1)).toBe(fuera(normal));
	});

	it('despacho 1: los espacios y centrados de cada párrafo, como en sus formatos', () => {
		const e = (t: string, a = '') => estiloParrafoDespacho1(t, a);
		expect(e('FACTOR CALIDAD')).toEqual({ antes: 120, centrado: false, tamano: 16, subrayado: false });
		expect(e('Total subfactores RESPUESTA EFECTIVA: 28,48.').antes).toBe(240);
		expect(e('TOTAL FACTOR EFICIENCIA O RENDIMIENTO: 39,20.').antes).toBe(240);
		// Un juzgado solo: el encabezado con su período va justificado, como un título más.
		expect(e('JUZGADO 002 CIVIL MUNICIPAL DE CHIQUINQUIRÁ: Período 01/01/2025 - 31/12/2025')).toMatchObject({ centrado: false, tamano: 16 });
		// Varios juzgados.
		expect(e('SITUACIONES ADMINISTRATIVAS')).toMatchObject({ centrado: true, tamano: 18 });
		expect(e('Durante el período a evaluar la funcionaria…', 'SITUACIONES ADMINISTRATIVAS').antes).toBe(240);
		expect(e('JUZGADO 002 CIVIL MUNICIPAL DE CHIQUINQUIRÁ:')).toMatchObject({ antes: 360, centrado: true, tamano: 18 });
		expect(e('Período 01/09/2023 - 31/12/2023')).toMatchObject({ antes: 0, centrado: true, tamano: 18 });
		expect(e('FACTOR CALIDAD', 'Período 01/09/2023 - 31/12/2023').antes).toBe(240);
		// Los subfactores en mayúscula no son juzgados: van justificados.
		expect(e('SUBFACTOR CONTROL DE GARANTÍAS:')).toMatchObject({ antes: 120, centrado: false, tamano: 16 });
		expect(e('PUNTAJE PONDERADO FACTORES:')).toMatchObject({ antes: 240, centrado: true, tamano: 16 });
		expect(e('PUNTAJE PONDERADO FACTOR CALIDAD: 40,44')).toMatchObject({ antes: 240, subrayado: true });
	});
});

describe('disposicionArchivo', () => {
	it('da un nombre ASCII seguro y el nombre con tildes en UTF-8', () => {
		const d = disposicionArchivo(`Calificacion integral 2025 - PÉREZ "x"\r\nO'NEIL (borrador).docx`);
		expect(d).toMatch(/^attachment; filename="[A-Za-z0-9 ._()-]+"; filename\*=UTF-8''[A-Za-z0-9%._~!-]+$/);
		expect(d).toContain('PEREZ');
		expect(d).toContain('P%C3%89REZ');
		expect(d).not.toMatch(/[\r\n]/);
	});
});
