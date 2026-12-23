import PizZip from 'pizzip';
import { describe, expect, it } from 'vitest';
import { filasAgenda } from '$lib/core/calificaciones/integral/agenda';
import { generarAgenda } from './generar';
import { PLANTILLA_BASE64 } from './plantilla';

const xmlDe = (b: Buffer, archivo = 'word/document.xml') => new PizZip(b).file(archivo)?.asText() ?? '';
const texto = (xml: string) => xml.replace(/<[^>]+>/g, '');

const filas = filasAgenda(
	['ZOILA DE PRUEBA', 'ANA DE PRUEBA'].map((nombre) => ({
		nombre,
		genero: 'femenino' as const,
		periodo: 2025,
		integral: { cargoCarrera: { cargo: 'PROMISCUO MUNICIPAL', municipio: 'MUNICIPIO DE PRUEBA', distrito: 'TUNJA' } },
		juzgado: null,
		numeroDespacho: 1,
	}))
);

describe('agenda de la sesión de Sala en Word', () => {
	const xml = xmlDe(generarAgenda(filas));

	it('una fila de la tabla por calificación, con sus dos columnas', () => {
		const tr = xml.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g) ?? [];
		expect(tr).toHaveLength(2);
		expect(texto(tr[0]!)).toContain('Calificación de servicios de la doctora Ana de Prueba');
		expect(texto(tr[0]!)).toContain(
			'El Consejo Seccional aprueba, por unanimidad, la calificación integral de servicios de la doctora Ana de Prueba'
		);
		expect(texto(tr[1]!)).toContain('Zoila de Prueba');
		expect(texto(xml)).not.toMatch(/[{}]/);
	});

	it('conserva la hoja horizontal y la tabla de la plantilla', () => {
		expect(xml).toContain('w:orient="landscape"');
		expect(xml).toContain('<w:gridCol w:w="5240"/><w:gridCol w:w="6379"/>');
	});

	it('la plantilla no trae datos de la combinación de correspondencia ni de quien la hizo', () => {
		const zip = new PizZip(Buffer.from(PLANTILLA_BASE64, 'base64'));
		expect(zip.file('word/recipientData.xml')).toBeNull();
		expect(zip.file('word/settings.xml')!.asText()).not.toContain('mailMerge');
		expect(zip.file('word/document.xml')!.asText()).not.toContain('MERGEFIELD');
		expect(zip.file('docProps/core.xml')!.asText()).toContain('<dc:creator>CSJ</dc:creator>');
	});
});
