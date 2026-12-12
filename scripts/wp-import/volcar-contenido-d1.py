"""Genera un .sql que reemplaza el contenido de la base D1 de producción por el de una base local.

Sirve cuando `emdash site import` no puede correr en producción (p. ej. plan Free de Workers:
cada paso del análisis supera el límite de CPU y da error 1102). Se importa el paquete en el
sitio local (`npm run dev`) y luego se vuelca con este script:

    python3 -I scripts/wp-import/volcar-contenido-d1.py local.sqlite salida.sql [ID_LOCAL=ID_PROD ...]
    npx wrangler d1 execute audioconcept --remote --file salida.sql

Copia esquema de contenido (colecciones, campos, taxonomías, menús), entradas, revisiones,
términos y la opción de título/descripción. No toca usuarios, sesiones, credenciales ni
configuración del sitio de producción. Los índices de búsqueda se rellenan solos por triggers.

Los triggers de producción (uso de medios) tienen fijos los ids de sus colecciones, así que hay
que mapear cada id de colección local al de producción (`select id, slug from _emdash_collections`).
"""
import sqlite3
import sys

# Orden de inserción (los borrados van al revés).
TABLAS = [
    "_emdash_collections",
    "_emdash_fields",
    "_emdash_taxonomy_defs",
    "_emdash_taxonomy_def_groups",
    "_emdash_menus",
    "_emdash_menu_items",
    "taxonomies",
    "revisions",
    "ec_ajustes",
    "ec_pages",
    "ec_productos",
    "content_taxonomies",
]
OPCIONES = ["site:title", "site:tagline"]


def lit(v):
    if v is None:
        return "NULL"
    if isinstance(v, (int, float)):
        return repr(v)
    if isinstance(v, bytes):
        return "X'" + v.hex() + "'"
    return "'" + str(v).replace("'", "''") + "'"


def main(origen, destino, mapa):
    c = sqlite3.connect(origen)
    out = open(destino, "w", encoding="utf-8")
    out.write("PRAGMA defer_foreign_keys = on;\n")
    for t in reversed(TABLAS):
        out.write(f'DELETE FROM "{t}";\n')
    for t in TABLAS:
        cols = [r[1] for r in c.execute(f'PRAGMA table_info("{t}")')]
        lista = ", ".join(f'"{x}"' for x in cols)
        for fila in c.execute(f'SELECT {lista} FROM "{t}"'):
            linea = f'INSERT INTO "{t}" ({lista}) VALUES ({", ".join(lit(v) for v in fila)});\n'
            for viejo, nuevo in mapa.items():
                linea = linea.replace(viejo, nuevo)
            out.write(linea)
    for k in OPCIONES:
        r = c.execute("SELECT value FROM options WHERE name = ?", (k,)).fetchone()
        if r:
            out.write(
                f"INSERT INTO options (name, value) VALUES ({lit(k)}, {lit(r[0])}) "
                f"ON CONFLICT(name) DO UPDATE SET value = excluded.value;\n"
            )
    out.close()


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], dict(a.split("=", 1) for a in sys.argv[3:]))
