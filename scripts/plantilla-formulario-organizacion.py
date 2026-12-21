"""
Arma la plantilla del formulario del factor organización del trabajo (despacho 1) a
partir del formato de la consejera ponente con 11 puntos ("FORMATO OT 11 NO
DESBARATADO.docx", el que trae los campos de combinación sin datos de nadie).

No toca la estructura del formato: solo pone las marcas que llena docxtemplater en las
celdas que se diligencian (fecha de la evaluación, datos del evaluado, período, fecha
de la visita, puntaje de cada subfactor, total, motivación y presidente). Las celdas
de fecha de posesión ("xx") quedan en blanco para llenar a mano.

Uso (desde la raíz del proyecto, con python-docx instalado):
    python scripts/plantilla-formulario-organizacion.py "<FORMATO OT 11 NO DESBARATADO>.docx"
Escribe src/lib/server/formulario-organizacion/plantilla.docx y plantilla.ts (la misma
plantilla en base64, que es la que usa el servidor).
"""
import base64
import copy
import os
import sys

import docx
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

CARPETA = 'src/lib/server/formulario-organizacion'
SALIDA = f'{CARPETA}/plantilla.docx'
SALIDA_TS = f'{CARPETA}/plantilla.ts'


def celdas(filas, fila):
    """Las celdas reales de la fila (cada w:tc), sin repetir las combinadas."""
    return filas[fila].findall(qn('w:tc'))


def formato_de(p):
    """Las propiedades de letra del primer run con texto, o las de la marca de párrafo."""
    for r in p.findall(qn('w:r')):
        if r.find(qn('w:t')) is not None and r.find(qn('w:rPr')) is not None:
            return copy.deepcopy(r.find(qn('w:rPr')))
    ppr = p.find(qn('w:pPr'))
    if ppr is not None and ppr.find(qn('w:rPr')) is not None:
        return copy.deepcopy(ppr.find(qn('w:rPr')))
    return None


def vaciar(p):
    """Quita el contenido del párrafo (runs, campos de combinación, marcas de ortografía) y deja sus propiedades."""
    for hijo in list(p):
        if hijo.tag != qn('w:pPr'):
            p.remove(hijo)


def run(texto, rpr):
    r = OxmlElement('w:r')
    if rpr is not None:
        r.append(copy.deepcopy(rpr))
    t = OxmlElement('w:t')
    t.text = texto
    t.set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')
    r.append(t)
    return r


def escribir(p, texto):
    rpr = formato_de(p)
    vaciar(p)
    p.append(run(texto, rpr))


def poner(filas, fila, indice, texto, parrafo=0):
    escribir(celdas(filas, fila)[indice].findall(qn('w:p'))[parrafo], texto)


def sin_combinacion(ruta):
    """
    Quita la combinación de correspondencia del formato: los datos de los destinatarios
    (recipientData.xml), la conexión a la hoja de cálculo de origen y sus relaciones. La
    plantilla la llena el sistema y no debe llevar datos de nadie.
    """
    import re
    import zipfile

    with zipfile.ZipFile(ruta) as z:
        partes = {n: z.read(n) for n in z.namelist()}
    partes.pop('word/recipientData.xml', None)
    ajustes = partes['word/settings.xml'].decode('utf-8')
    ajustes = re.sub(r'<w:mailMerge>.*?</w:mailMerge>', '', ajustes, flags=re.S)
    partes['word/settings.xml'] = ajustes.encode('utf-8')
    if 'word/_rels/settings.xml.rels' in partes:
        rels = partes['word/_rels/settings.xml.rels'].decode('utf-8')
        rels = re.sub(r'<Relationship [^>]*(?:mailMergeSource|recipientData)[^>]*/>', '', rels)
        partes['word/_rels/settings.xml.rels'] = rels.encode('utf-8')
    tipos = partes['[Content_Types].xml'].decode('utf-8')
    tipos = re.sub(r'<Override [^>]*recipientData[^>]*/>', '', tipos)
    partes['[Content_Types].xml'] = tipos.encode('utf-8')
    with zipfile.ZipFile(ruta, 'w', zipfile.ZIP_DEFLATED) as z:
        for nombre, contenido in partes.items():
            z.writestr(nombre, contenido)


def main(origen):
    d = docx.Document(origen)
    filas = d.tables[0]._tbl.findall(qn('w:tr'))

    # Fecha de la evaluación (la de la sala, como el formato integral).
    for indice, marca in [(2, 'evalDia'), (4, 'evalMes'), (6, 'evalAnio')]:
        poner(filas, 0, indice, '{' + marca + '}')

    # Información del evaluado.
    poner(filas, 4, 1, '{apellidos}')
    poner(filas, 4, 3, '{nombres}')
    poner(filas, 4, 6, '{cedula}')
    poner(filas, 6, 1, '{despacho}')
    poner(filas, 6, 3, '{circuito}')
    poner(filas, 6, 6, '{municipio}')
    poner(filas, 8, 1, '{distrito}')
    for indice in (4, 6, 8):  # fecha de posesión: en blanco para llenar a mano
        poner(filas, 8, indice, '')
    poner(filas, 10, 1, '{despacho}')

    # Período de evaluación y fecha de la visita.
    for indice, marca in [
        (2, 'desdeDia'), (4, 'desdeMes'), (6, 'desdeAnio'),
        (10, 'hastaDia'), (12, 'hastaMes'), (14, 'hastaAnio'),
        (18, 'visitaDia'), (20, 'visitaMes'), (22, 'visitaAnio'),
    ]:
        poner(filas, 14, indice, '{' + marca + '}')

    # Puntaje de cada subfactor (1.a, 1.b, 2.a, 2.b, 2.c, 3.a, 3.b, 4 y 5) y el total.
    for n, fila in enumerate([19, 21, 24, 26, 28, 32, 36, 39, 45], start=1):
        poner(filas, fila, 3, '{s%d}' % n)
    poner(filas, 47, 3, '{total}')

    # Motivación: un párrafo por cada uno del texto, con una línea en blanco después, como el formato.
    tc = celdas(filas, 50)[0]
    parrafos = tc.findall(qn('w:p'))
    modelo = parrafos[0]
    rpr = formato_de(modelo)
    for p in parrafos:
        tc.remove(p)

    def nuevo(texto):
        p = OxmlElement('w:p')
        ppr = modelo.find(qn('w:pPr'))
        if ppr is not None:
            p.append(copy.deepcopy(ppr))
        if texto is not None:
            p.append(run(texto, rpr))
        tc.append(p)

    nuevo('{#parrafos}')
    nuevo('{t}')
    nuevo(None)
    nuevo('{/parrafos}')

    # Evaluador: el presidente configurado.
    poner(filas, 53, 1, 'PRESIDENTE: {presidente}', parrafo=1)

    os.makedirs(CARPETA, exist_ok=True)
    d.core_properties.last_modified_by = 'CSJ'
    d.save(SALIDA)
    sin_combinacion(SALIDA)
    # El servidor la lee como texto dentro del código: en Vercel no hay archivos sueltos que leer.
    with open(SALIDA, 'rb') as f:
        contenido = base64.b64encode(f.read()).decode('ascii')
    with open(SALIDA_TS, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// Generado por scripts/plantilla-formulario-organizacion.py a partir de plantilla.docx. No editar a mano.\n')
        f.write(f"export const PLANTILLA_BASE64 =\n\t'{contenido}';\n")
    print('plantilla escrita en', SALIDA, 'y', SALIDA_TS)


if __name__ == '__main__':
    main(sys.argv[1])
