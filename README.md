# Audioconcept (EmDash)

Sitio de [audioconcept.com.ar](https://audioconcept.com.ar) migrado de WooCommerce a [EmDash](https://github.com/emdash-cms/emdash) (Astro) sobre Cloudflare Workers (D1 + R2).

## Desarrollo

```bash
npm install
npm run dev     # http://localhost:4321  · admin: /_emdash/admin
npm test        # tests del orden del catálogo
npm run build
```

## Catálogo

- **Productos** (`/producto/{slug}/`): precio, moneda (USD o ARS, por producto), precio anterior, stock, destacado, imágenes, descripción.
- **Marcas** (`/marcas/`, `/marcas/{slug}/`) y **Categorías** jerárquicas (`/categoria-producto/{padre}/{hija}/`).
- **Listados** (`/productos/`, marca, categoría) con paginación `.../page/{n}/` y parámetros compatibles con WooCommerce:
  `?orderby=date|price|price-desc` y `?filter_marcas={slug},{slug}` (una o varias marcas) y `?per_page=9|12|18|24` (por defecto 12), como en WooCommerce.
  Marca y categoría se combinan en cualquier orden: `/categoria-producto/{ruta}/?filter_marcas={slug}`.
- **Categoría dentro de una marca**: `/marcas/{marca}/{categoria}/`, con título y canonical propios (si tiene los mismos
  productos que la marca, el canonical es la marca). `?filter_categoria={slug}` redirige ahí con 301.
- **Orden manual**: en el admin, *Plugins → Orden del catálogo*. Se arrastran los productos (o se usan ↑ ↓).
  Es el orden por defecto de "Productos", los destacados de la home y las páginas de marca y categoría.
  Con una marca elegida, solo se reordenan los productos de esa marca, sin mover al resto.
  Los productos nuevos aparecen primero hasta que se los ubica.
- **Ajustes de tienda** (colección *Ajustes de tienda*, entrada `tienda`): cotización ARS/USD (solo se usa para ordenar por precio cuando hay productos en las dos monedas) y mostrar/ocultar precios.

Las URLs públicas llevan siempre barra final (`src/middleware.ts` redirige con 301), como el sitio actual.

## Deploy

Cloudflare Workers Builds: comando de build `npm run build`, deploy `npx wrangler deploy`.
En el primer deploy Wrangler crea la base D1, el bucket R2 y el KV. Después entrar a `/_emdash/admin/` y completar el setup (el primero que lo complete queda como administrador).
Para el dominio propio, configurar `EMDASH_SITE_URL` antes del setup (las passkeys se atan al dominio).
