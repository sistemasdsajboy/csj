import PizZip from 'pizzip';
import { describe, expect, it } from 'vitest';
import { generarFormularioOrganizacion } from './generar';
import { PLANTILLA_BASE64 } from './plantilla';

const xmlDe = (b: Buffer, archivo = 'word/document.xml') => new PizZip(b).file(archivo)?.asText() ?? '';
const texto = (xml: string) => xml.replace(/<w:p[ >]/g, '\n<w:p ').replace(/<[^>]+>/g, '');

const datos = {
	evalDia: '13',
	evalMes: '11',
	evalAnio: '2026',
	apellidos: 'APELLIDO DE PRUEBA',
	nombres: 'NOMBRE DE PRUEBA',
	cedula: '123456',
	despacho: 'JUZGADO 001 CIVIL DE PRUEBA',
	circuito: 'CIRCUITO DE PRUEBA',
	municipio: 'MUNICIPIO DE PRUEBA',
	distrito: 'DISTRITO DE PRUEBA',
	desdeDia: '01',
	desdeMes: '01',
	desdeAnio: '2025',
	hastaDia: '31',
	hastaMes: '12',
	hastaAnio: '2025',
	visitaDia: '24',
	visitaMes: '07',
	visitaAnio: '2026',
	...Object.fromEntries([1, 1, 2, 1, 0, 1, 1, 2, 2].map((v, n) => [`s${n + 1}`, String(v)])),
	total: '11',
	parrafos: [{ t: 'Primer párrafo de la motivación.' }, { t: 'Segundo párrafo de la motivación.' }],
	presidente: 'PRESIDENTE DE PRUEBA',
};

describe('formulario de organización del trabajo en Word', () => {
	const salida = generarFormularioOrganizacion(datos);
	const t = texto(xmlDe(salida));

	it('llena todas las marcas y no deja ninguna sin reemplazar', () => {
		for (const valor of ['APELLIDO DE PRUEBA', 'NOMBRE DE PRUEBA', '123456', 'JUZGADO 001 CIVIL DE PRUEBA', 'CIRCUITO DE PRUEBA']) {
			expect(t).toContain(valor);
		}
		expect(t).toContain('MUNICIPIO DE PRUEBA');
		expect(t).toContain('DISTRITO DE PRUEBA');
		expect(t).toContain('PRESIDENTE: PRESIDENTE DE PRUEBA');
		expect(t).not.toMatch(/[{}]/);
	});

	it('un párrafo por cada párrafo de la motivación', () => {
		const lineas = t.split('\n');
		const uno = lineas.findIndex((l) => l.includes('Primer párrafo de la motivación.'));
		const dos = lineas.findIndex((l) => l.includes('Segundo párrafo de la motivación.'));
		expect(uno).toBeGreaterThan(0);
		expect(dos).toBeGreaterThan(uno);
	});

	it('la plantilla no trae datos de la combinación de correspondencia ni de quien la hizo', () => {
		const zip = new PizZip(Buffer.from(PLANTILLA_BASE64, 'base64'));
		expect(zip.file('word/recipientData.xml')).toBeNull();
		expect(zip.file('word/settings.xml')!.asText()).not.toContain('mailMerge');
		const todo = Object.keys(zip.files)
			.filter((n) => n.endsWith('.xml') || n.endsWith('.rels'))
			.map((n) => zip.file(n)!.asText())
			.join('\n');
		expect(todo).not.toMatch(/file:\/\/\/|OneDrive|\\Users\\/i);
	});
});
