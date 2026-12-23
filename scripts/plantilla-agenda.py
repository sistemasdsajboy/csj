"""
Arma la plantilla de la agenda de la sesión de Sala (despacho 1) a partir de la plantilla de
combinación de correspondencia de la consejera ponente ("AGENDA 2025.docx": una tabla de dos
columnas con una fila, en hoja horizontal).

No toca la estructura: la fila se repite una vez por calificación (docxtemplater repite la
fila porque el ciclo empieza en la primera celda y termina en la segunda) y el texto de cada
celda lo arma el sistema (src/lib/core/calificaciones/integral/agenda.ts) al pie de la letra
de la plantilla.

Uso (desde la raíz del proyecto, con python-docx instalado):
    python scripts/plantilla-agenda.py "<AGENDA 2025>.docx"
Escribe src/lib/server/agenda/plantilla.docx y plantilla.ts (la misma plantilla en base64,
que es la que usa el servidor).
"""
import base64
import copy
import os
import re
import sys
import zipfile

import docx
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

CARPETA = 'src/lib/server/agenda'
SALIDA = f'{CARPETA}/plantilla.docx'
SALIDA_TS = f'{CARPETA}/plantilla.ts'


def formato_de(p):
    """Las propiedades de letra del primer run con texto, o las de la marca de párrafo."""
    for r in p.findall(qn('w:r')):
        if r.find(qn('w:t')) is not None and r.find(qn('w:rPr')) is not None:
            rpr = copy.deepcopy(r.find(qn('w:rPr')))
            for no in rpr.findall(qn('w:noProof')):
                rpr.remove(no)
            return rpr if len(rpr) else None
    return None


def escribir(p, texto):
    """Deja el párrafo con sus propiedades y un solo texto (sin campos de combinación)."""
    rpr = formato_de(p)
    for hijo in list(p):
        if hijo.tag != qn('w:pPr'):
            p.remove(hijo)
    r = OxmlElement('w:r')
    if rpr is not None:
        r.append(rpr)
    t = OxmlElement('w:t')
    t.text = texto
    t.set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')
    r.append(t)
    p.append(r)


def sin_combinacion(ruta):
    """
    Quita la combinación de correspondencia: los datos de los destinatarios
    (recipientData.xml), la conexión a la hoja de cálculo de origen y sus relaciones. La
    plantilla la llena el sistema y no debe llevar datos de nadie.
    """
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
    if len(filas) != 1:
        raise SystemExit(f'Se esperaba la plantilla de una sola fila y tiene {len(filas)}.')
    izquierda, derecha = filas[0].findall(qn('w:tc'))
    escribir(izquierda.findall(qn('w:p'))[0], '{#filas}{izquierda}')
    escribir(derecha.findall(qn('w:p'))[0], '{derecha}{/filas}')

    os.makedirs(CARPETA, exist_ok=True)
    d.core_properties.author = 'CSJ'
    d.core_properties.last_modified_by = 'CSJ'
    d.save(SALIDA)
    sin_combinacion(SALIDA)
    # El servidor la lee como texto dentro del código: en Vercel no hay archivos sueltos que leer.
    with open(SALIDA, 'rb') as f:
        contenido = base64.b64encode(f.read()).decode('ascii')
    with open(SALIDA_TS, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// Generado por scripts/plantilla-agenda.py a partir de plantilla.docx. No editar a mano.\n')
        f.write(f"export const PLANTILLA_BASE64 =\n\t'{contenido}';\n")
    print('plantilla escrita en', SALIDA, 'y', SALIDA_TS)


if __name__ == '__main__':
    main(sys.argv[1])
