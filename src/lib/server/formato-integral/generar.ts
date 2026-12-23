import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';
import { PLANTILLA_BASE64 } from './plantilla';

/**
 * Los runs de la motivación vienen marcados en la plantilla con la escala de caracteres al
 * 100 % (sin efecto visible) justo antes del tamaño: Arial 10 (20 medios puntos).
 */
const MARCA_MOTIVACION = '<w:w w:val="100"/>';

/**
 * Llena la plantilla del formato de calificación integral (ver
 * scripts/plantilla-formato-integral.py) con el contenido que arma
 * `datosDocumento`. Devuelve el .docx listo para descargar.
 *
 * `despacho1`: la motivación sale con la letra y los espacios de los formatos del despacho 1
 * (ver `estiloDespacho1`). El despacho 2 la deja en Arial 10, como el resto del formulario.
 */
export function generarFormatoIntegral(datos: Record<string, unknown>, o: { despacho1?: boolean } = {}): Buffer {
	const zip = new PizZip(Buffer.from(PLANTILLA_BASE64, 'base64'));
	const doc = new Docxtemplater(zip, {
		// Las marcas de bloque ({#secciones}, {#parrafos}) van solas en su párrafo y se quitan.
		paragraphLoop: true,
		linebreaks: true,
		// Un dato que falte deja la celda vacía, como en el formato en blanco.
		nullGetter: () => '',
	});
	doc.render(datos);
	const salida = doc.getZip();
	if (o.despacho1) {
		const xml = salida.file('word/document.xml')!.asText();
		salida.file('word/document.xml', estiloDespacho1(xml));
	}
	return salida.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
}

type Estilo = { antes: number; centrado: boolean; tamano: number; subrayado: boolean };

/**
 * Cómo va cada párrafo de la motivación en los formatos del despacho 1: Garamond 8,
 * justificado, a renglón seguido, con 6 puntos antes de cada párrafo. Lo que cambia:
 * - "Total subfactores…" y "TOTAL FACTOR EFICIENCIA…" llevan una línea de aire antes.
 * - Con varios juzgados (modelo de dos despachos): SITUACIONES ADMINISTRATIVAS y el nombre
 *   y período de cada juzgado van centrados en 9; "PUNTAJE PONDERADO FACTORES:" centrado;
 *   cada "PUNTAJE PONDERADO FACTOR …" subrayado; con una línea de aire donde ella la deja.
 */
export function estiloParrafoDespacho1(texto: string, anterior: string): Estilo {
	const e: Estilo = { antes: 120, centrado: false, tamano: 16, subrayado: false };
	const t = texto.trim();
	if (t === 'SITUACIONES ADMINISTRATIVAS') return { ...e, centrado: true, tamano: 18 };
	if (/^Período \d{2}\/\d{2}\/\d{4} - \d{2}\/\d{2}\/\d{4}$/.test(t)) return { ...e, antes: 0, centrado: true, tamano: 18 };
	if (t === 'PUNTAJE PONDERADO FACTORES:') return { ...e, antes: 240, centrado: true };
	// El nombre del juzgado, solo en su línea ("JUZGADO 002 CIVIL MUNICIPAL DE CHIQUINQUIRÁ:").
	if (/^JUZGADO [^a-z[]+:$/.test(t)) return { ...e, antes: 360, centrado: true, tamano: 18 };
	if (/^PUNTAJE PONDERADO FACTOR /.test(t)) return { ...e, antes: 240, subrayado: true };
	if (/^(Total subfactores|TOTAL FACTOR EFICIENCIA|Total días laborables:)/.test(t)) return { ...e, antes: 240 };
	const prev = anterior.trim();
	if (prev === 'SITUACIONES ADMINISTRATIVAS' || /^Período \d{2}\//.test(prev)) return { ...e, antes: 240 };
	return e;
}

const desescapar = (x: string) =>
	x.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const textoDe = (p: string) => desescapar([...p.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join(''));

/** Aplica `estiloParrafoDespacho1` a los párrafos de la motivación y centra la línea de la ponente. */
export function estiloDespacho1(xml: string): string {
	let anterior = '';
	return xml.replace(/<w:p[ >][\s\S]*?<\/w:p>/g, (p) => {
		const texto = textoDe(p);
		if (!p.includes(MARCA_MOTIVACION)) {
			// "Consejera Ponente: …" va centrada en sus formatos.
			if (texto.startsWith('Consejera Ponente:')) return centrar(p);
			return p;
		}
		// Los párrafos vacíos que dejan los bloques no cuentan como el anterior.
		if (!texto.trim()) return p;
		const e = estiloParrafoDespacho1(texto, anterior);
		anterior = texto;
		const espacio = `<w:spacing w:before="${e.antes}" w:after="0" w:line="240" w:lineRule="auto"/>`;
		const jc = `<w:jc w:val="${e.centrado ? 'center' : 'both'}"/>`;
		let r = p.replace(/<w:spacing [^>]*\/>/, espacio).replace(/<w:jc [^>]*\/>/, jc);
		r = r.replace(/<w:rPr>([\s\S]*?)<\/w:rPr>/g, (rpr, dentro: string) => {
			if (!dentro.includes(MARCA_MOTIVACION)) return rpr;
			let d = dentro
				.replace(/<w:rFonts [^>]*\/>/, '<w:rFonts w:ascii="Garamond" w:hAnsi="Garamond" w:cs="Arial"/>')
				.replace(/<w:sz w:val="\d+"\/><w:szCs w:val="\d+"\/>/, `<w:sz w:val="${e.tamano}"/><w:szCs w:val="${e.tamano}"/>`);
			if (e.subrayado && !d.includes('<w:u ')) d = d.replace(/(<w:szCs w:val="\d+"\/>)/, '$1<w:u w:val="single"/>');
			return `<w:rPr>${d}</w:rPr>`;
		});
		return r;
	});
}

function centrar(p: string): string {
	if (/<w:jc [^>]*\/>/.test(p)) return p.replace(/<w:jc [^>]*\/>/, '<w:jc w:val="center"/>');
	if (/<w:pPr>/.test(p)) {
		// El jc va antes del rPr del párrafo, si lo tiene.
		return p.replace(/<w:pPr>([\s\S]*?)(<w:rPr>[\s\S]*?<\/w:rPr>)?<\/w:pPr>/, (_m, a: string, b = '') => `<w:pPr>${a}<w:jc w:val="center"/>${b}</w:pPr>`);
	}
	return p.replace(/^<w:p([ >])/, (_m, c: string) => (c === '>' ? '<w:p><w:pPr><w:jc w:val="center"/></w:pPr>' : '<w:p ')).replace(/^(<w:p [^>]*>)(?!<w:pPr>)/, '$1<w:pPr><w:jc w:val="center"/></w:pPr>');
}

/** Nombre del archivo para Content-Disposition: versión ASCII y versión UTF-8 (RFC 6266). */
export function disposicionArchivo(nombre: string): string {
	const ascii = nombre
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^A-Za-z0-9 ._()-]/g, '_');
	const utf8 = encodeURIComponent(nombre).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
	return `attachment; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}
