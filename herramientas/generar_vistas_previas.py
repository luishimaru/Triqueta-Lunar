#!/usr/bin/env python3
"""
Genera las vistas previas para compartir el catálogo por banda.

WhatsApp, Instagram, Facebook, etc. NO ejecutan JavaScript al crear la
miniatura de un enlace: solo leen las etiquetas <meta property="og:...">
del HTML. Por eso, para que el enlace de "Iron Maiden" muestre un collage
con sus pines, se genera de antemano:

  ver/img/<hash>.jpg              collage 1200x630 con los diseños de la banda
  ver/<catalogo>/<banda>.html     página mínima con las etiquetas og:
                                  que redirige al catálogo ya filtrado
  ver/indice.json                 índice que usa compartir-filtro.js para
                                  saber qué enlace usar al compartir

Se ejecuta solo con GitHub Actions cada vez que cambia pines.json o la
carpeta pines/ (ver .github/workflows/vistas-previas.yml). Para ejecutarlo
a mano:   pip install pillow && python3 herramientas/generar_vistas_previas.py
"""
import hashlib
import json
import math
import re
import shutil
import unicodedata
from html import escape
from pathlib import Path
from urllib.parse import quote

from PIL import Image, ImageDraw, ImageFilter, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / 'ver'
FUENTE = Path(__file__).resolve().parent / 'fuentes' / 'Oswald.ttf'
VERSION = '1'  # súbela si cambias el diseño del collage (fuerza imágenes nuevas)

# Catálogos que comparten pines.json. Precio = el de la unidad en cada página.
CATALOGOS = {
    'pines':    {'pagina': 'pines.html',    'singular': 'Pin',    'plural': 'Pines',    'precio': 10000},
    'llaveros': {'pagina': 'llaveros.html', 'singular': 'Llavero', 'plural': 'Llaveros', 'precio': 15000},
    'picks':    {'pagina': 'picks.html',    'singular': 'Pick',   'plural': 'Picks',    'precio': 5000},
}

# Palabras que no forman una "banda" por sí solas (The Cure / The Police...)
PALABRAS_VACIAS = {'the', 'los', 'las', 'la', 'el', 'my', 'a', 'de', 'del'}

ANCHO, ALTO = 1200, 630
MAX_TILES = 10


def normalizar(t):
    """Igual que normalizarTexto() en las páginas del catálogo."""
    t = unicodedata.normalize('NFD', (t or '').lower())
    t = re.sub('[̀-ͯ]', '', t)
    return re.sub('[^a-z0-9]', '', t)


def slug(t):
    t = unicodedata.normalize('NFD', t.lower())
    t = re.sub('[̀-ͯ]', '', t)
    return re.sub('[^a-z0-9]+', '-', t).strip('-')


def nombre_base(banda):
    """'IronMaiden_Trooper' -> 'Iron Maiden'; 'Behemoth (Logo clásico)' -> 'Behemoth'."""
    b = banda.split('_')[0]
    b = re.sub(r'\s*\(.*?\)\s*', ' ', b).strip()
    if ' ' not in b:
        b = re.sub(r'(?<=[a-z])(?=[A-Z])', ' ', b)
    if b == b.lower():
        b = ' '.join(p[:1].upper() + p[1:] for p in b.split())
    return re.sub(r'\s+', ' ', b)


def claves_de_busqueda(pines):
    """Nombres de banda para los que se genera enlace: cada nombre base y
    cada prefijo de palabras compartido por 2 o más nombres
    (p. ej. 'Judas Priest Classic Logo' + 'Judas Priest Hellion' -> 'Judas Priest')."""
    bases = sorted({nombre_base(p['banda']) for p in pines})
    prefijos = {}
    for b in bases:
        palabras = b.split()
        for k in range(1, len(palabras)):
            pre = ' '.join(palabras[:k])
            prefijos.setdefault(normalizar(pre), []).append(pre)
    claves = {}
    for b in bases:
        claves.setdefault(normalizar(b), b)
    de_bases = set(claves)
    for nk, nombres in prefijos.items():
        if len(nombres) >= 2 and nombres[0].lower() not in PALABRAS_VACIAS:
            claves.setdefault(nk, nombres[0])
    claves = {nk: nom for nk, nom in claves.items() if nk}

    # Un prefijo que muestra exactamente los mismos diseños que un nombre más
    # largo sobra ('Ángeles' / 'Ángeles del' -> 'Ángeles del Infierno').
    firma = {nk: tuple(p['imagen'] for p in coincidencias(pines, nk)) for nk in claves}
    for nk in [k for k in claves if k not in de_bases]:
        if any(o != nk and o.startswith(nk) and firma[o] == firma[nk] for o in claves):
            del claves[nk]
    return claves


def coincidencias(pines, nk):
    """Mismo criterio que el buscador del catálogo."""
    return [p for p in pines if nk in normalizar(p['banda'])]


# ---------------------------------------------------------------- collage

def fondo():
    img = Image.new('RGB', (ANCHO, ALTO), (8, 8, 8))
    brillo = Image.new('L', (ANCHO, ALTO), 0)
    ImageDraw.Draw(brillo).ellipse((ANCHO * 0.15, ALTO * 0.05, ANCHO * 0.85, ALTO * 1.1), fill=150)
    brillo = brillo.filter(ImageFilter.GaussianBlur(140))
    rojo = Image.new('RGB', (ANCHO, ALTO), (110, 18, 18))
    return Image.composite(rojo, img, brillo)


def mejor_cuadricula(n, w, h):
    mejor = None
    for cols in range(1, n + 1):
        filas = math.ceil(n / cols)
        celda = min(w / cols, h / filas)
        if not mejor or celda > mejor[0]:
            mejor = (celda, cols, filas)
    return mejor


def pegar_con_sombra(lienzo, pieza, x, y):
    sombra = Image.new('RGBA', lienzo.size, (0, 0, 0, 0))
    alfa = pieza.split()[-1].point(lambda a: int(a * 0.75))
    negro = Image.new('RGBA', pieza.size, (0, 0, 0, 255))
    negro.putalpha(alfa)
    sombra.paste(negro, (x + 4, y + 10), negro)
    sombra = sombra.filter(ImageFilter.GaussianBlur(9))
    lienzo.alpha_composite(sombra)
    lienzo.alpha_composite(pieza, (x, y))


def crear_collage(pines_banda, destino):
    lienzo = fondo().convert('RGBA')
    n = len(pines_banda)
    extra = 0
    if n > MAX_TILES:
        extra = n - (MAX_TILES - 1)
        pines_banda = pines_banda[:MAX_TILES - 1]
    tiles = len(pines_banda) + (1 if extra else 0)

    margen_x, arriba, abajo = 40, 30, 80
    area_w, area_h = ANCHO - 2 * margen_x, ALTO - arriba - abajo
    celda, cols, filas = mejor_cuadricula(tiles, area_w, area_h)
    celda = min(celda, area_h)
    pad = max(10, int(celda * 0.07))
    alto_total = filas * celda
    y0 = arriba + (area_h - alto_total) / 2

    for i in range(tiles):
        fila, col = divmod(i, cols)
        en_fila = min(cols, tiles - fila * cols)
        x0 = margen_x + (area_w - en_fila * celda) / 2
        cx, cy = x0 + col * celda, y0 + fila * celda
        caja = int(celda - 2 * pad)
        if i < len(pines_banda):
            ruta = RAIZ / 'pines' / pines_banda[i]['imagen']
            try:
                pieza = Image.open(ruta).convert('RGBA')
            except (OSError, ValueError):
                continue
            bbox = pieza.getbbox()
            if bbox:
                pieza = pieza.crop(bbox)
            pieza.thumbnail((caja, caja), Image.LANCZOS)
            px = int(cx + (celda - pieza.width) / 2)
            py = int(cy + (celda - pieza.height) / 2)
            pegar_con_sombra(lienzo, pieza, px, py)
        else:
            d = ImageDraw.Draw(lienzo)
            r = (int(cx + pad), int(cy + pad), int(cx + celda - pad), int(cy + celda - pad))
            d.rounded_rectangle(r, radius=int(caja * 0.12), fill=(20, 20, 20, 235), outline=(136, 34, 34), width=3)
            f1 = ImageFont.truetype(str(FUENTE), int(caja * 0.32))
            f1.set_variation_by_name('Bold')
            f2 = ImageFont.truetype(str(FUENTE), int(caja * 0.11))
            mx, my = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
            d.text((mx, my - caja * 0.05), f'+{extra}', font=f1, fill='white', anchor='mm')
            d.text((mx, my + caja * 0.22), 'DISEÑOS MÁS', font=f2, fill=(190, 190, 190), anchor='mm')

    # Logo abajo a la derecha
    logo = Image.open(RAIZ / 'logo.png').convert('RGBA')
    logo.thumbnail((150, 62), Image.LANCZOS)
    lienzo.alpha_composite(logo, (ANCHO - logo.width - 24, ALTO - logo.height - 12))

    lienzo.convert('RGB').save(destino, 'JPEG', quality=80, optimize=True)


# ---------------------------------------------------------------- páginas

def pagina_html(url_sitio, catalogo, cfg, nombre, n, url_img, ruta_pagina):
    destino = f"../../{cfg['pagina']}?buscar={quote(nombre)}"
    titulo = f"{cfg['plural']} de {nombre} | Triqueta Lunar"
    disenos = '1 diseño' if n == 1 else f'{n} diseños'
    precio = f"{cfg['precio']:,}".replace(',', '.')
    desc = (f"{disenos} de {nombre} disponibles. {cfg['singular']} a ${precio} COP. "
            "Envíos desde Bogotá a toda Colombia.")
    url_pagina = f'{url_sitio}/{ruta_pagina}'
    e = lambda s: escape(s, quote=True)
    return f"""<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{e(titulo)}</title>
<meta name="robots" content="noindex">
<meta name="description" content="{e(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Triqueta Lunar">
<meta property="og:locale" content="es_CO">
<meta property="og:url" content="{e(url_pagina)}">
<meta property="og:title" content="{e(titulo)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{e(url_img)}">
<meta property="og:image:secure_url" content="{e(url_img)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="{ANCHO}">
<meta property="og:image:height" content="{ALTO}">
<meta property="og:image:alt" content="{e(cfg['plural'] + ' de ' + nombre + ' | Triqueta Lunar')}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{e(titulo)}">
<meta name="twitter:description" content="{e(desc)}">
<meta name="twitter:image" content="{e(url_img)}">
<link rel="icon" href="../../favicon.ico">
<script>location.replace({json.dumps(destino)});</script>
</head>
<body style="background:#0a0a0a;color:#ccc;font-family:sans-serif;text-align:center;padding:3rem 1rem;">
<p>Abriendo el catálogo de {e(nombre)}…</p>
<p><a href="{e(destino)}" style="color:#ff4444;">Toca aquí si no se abre solo</a></p>
</body>
</html>
"""


def main():
    url_sitio = 'https://' + (RAIZ / 'CNAME').read_text().strip().strip('/')
    pines = json.loads((RAIZ / 'pines.json').read_text(encoding='utf-8'))
    pines_ordenados = sorted(pines, key=lambda p: p['banda'].lower())

    # Se regenera la carpeta completa para que no queden bandas eliminadas
    imagenes_previas = {p.name: p for p in (SALIDA / 'img').glob('*.jpg')} if (SALIDA / 'img').exists() else {}
    for cat in CATALOGOS:
        shutil.rmtree(SALIDA / cat, ignore_errors=True)
        (SALIDA / cat).mkdir(parents=True)
    (SALIDA / 'img').mkdir(parents=True, exist_ok=True)

    claves = claves_de_busqueda(pines)
    usados_slug, imagenes_usadas, indice = set(), set(), []
    for nk, nombre in sorted(claves.items(), key=lambda x: x[1].lower()):
        hits = coincidencias(pines_ordenados, nk)
        if not hits:
            continue
        s = slug(nombre) or nk
        base, i = s, 2
        while s in usados_slug:
            s, i = f'{base}-{i}', i + 1
        usados_slug.add(s)

        # La imagen se nombra por su contenido: si cambian los pines de la
        # banda cambia el nombre, y WhatsApp descarga la nueva.
        firma = VERSION + '|' + '|'.join(
            f"{p['imagen']}:{(RAIZ / 'pines' / p['imagen']).stat().st_size if (RAIZ / 'pines' / p['imagen']).exists() else 0}"
            for p in hits)
        nombre_img = hashlib.sha1(firma.encode()).hexdigest()[:12] + '.jpg'
        if nombre_img not in imagenes_usadas and nombre_img not in imagenes_previas:
            crear_collage(hits, SALIDA / 'img' / nombre_img)
        imagenes_usadas.add(nombre_img)

        for cat, cfg in CATALOGOS.items():
            ruta = f'ver/{cat}/{s}.html'
            (RAIZ / ruta).write_text(
                pagina_html(url_sitio, cat, cfg, nombre, len(hits), f'{url_sitio}/ver/img/{nombre_img}', ruta),
                encoding='utf-8')
        indice.append({'s': s, 'n': nombre, 'k': nk, 'i': sorted(p['imagen'] for p in hits)})

    for nombre_img, ruta in imagenes_previas.items():
        if nombre_img not in imagenes_usadas:
            ruta.unlink()

    (SALIDA / 'indice.json').write_text(
        json.dumps({'bandas': indice}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'{len(indice)} enlaces de banda, {len(imagenes_usadas)} collages')


if __name__ == '__main__':
    main()
