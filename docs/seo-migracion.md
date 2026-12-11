# Migración SEO: audioconcept.com.ar (WooCommerce → EmDash)

Relevamiento del 11/12/2026. Objetivo: **cero URLs perdidas**. La regla principal es mantener las mismas URLs en EmDash, así casi no hacen falta redirecciones.

> Inventario completo pendiente: el sitio limita los rastreos (robots.txt con `Crawl-delay: 60` y `Request-rate` de 3–6 páginas por hora) y la red de este entorno no llega al dominio. Se pudo leer la home y el índice de sitemaps. Para completar la lista se usa `scripts/seo/inventario-urls.mjs` (ver al final).

## 1. Situación actual

| Ítem | Valor |
|---|---|
| CMS | WordPress + WooCommerce |
| Plugin SEO | Rank Math (sitemap y robots meta) |
| Title | `{Título} - Audioconcept` (home: `Audioconcept`) |
| Robots meta | `index, follow, max-snippet:-1, max-video-preview:-1, max-image-preview:large` |
| Canonical | Autorreferente (home: `https://audioconcept.com.ar/`) |
| Barra final | Sí, todas las URLs terminan en `/` |
| JSON-LD en home | No se detectó (confirmar en el sitio) |
| Meta description home | Distribuidor oficial de Bose, B&W, KEF, Focal, Marantz y más de 20 marcas, con envíos a todo el país |

### Sitemaps (Rank Math)
`/sitemap_index.xml` contiene:
- `page-sitemap.xml` (páginas)
- `product-sitemap1.xml`, `product-sitemap2.xml`, `product-sitemap3.xml` (productos, probablemente 300 a 600 URLs)
- `product_cat-sitemap.xml` (categorías)
- `pa_marcas-sitemap.xml` (marcas, atributo `pa_marcas`)
- `local-sitemap.xml` (Local SEO de Rank Math, KML de la ubicación)

### robots.txt actual
Bloquea `?` (URLs con parámetros), `/?s=`, `wp-admin`, plugins y temas, más restos de Joomla. Tiene `Crawl-delay` y `Request-rate`, que Google ignora pero frenan a Bing y otras herramientas. **En EmDash conviene un robots.txt limpio** (ver sección 5).

## 2. Patrones de URL

| Tipo | Patrón actual | Ejemplos | Ruta en EmDash (Astro) |
|---|---|---|---|
| Home | `/` | | `src/pages/index.astro` |
| Páginas | `/{slug}/` | `/nosotros/`, `/servicios/`, `/contacto/` | `src/pages/[slug].astro` |
| Todos los productos | `/productos/` | | `src/pages/productos/[...page].astro` |
| Producto | `/producto/{slug}/` | `/producto/quad-3/`, `/producto/monitor-audio-fx-7g/` | `src/pages/producto/[slug].astro` |
| Categoría | `/categoria-producto/{padre}/{hija}/` | `/categoria-producto/hi-fi-stereo/amplificadores-integrados/` | `src/pages/categoria-producto/[...path].astro` |
| Índice de marcas | `/marcas/` | | `src/pages/marcas/index.astro` |
| Marca | `/marcas/{slug}/` | `/marcas/bowers-wilkins/`, `/marcas/kef/` | `src/pages/marcas/[slug].astro` |
| Paginación | `{listado}/page/{n}/` | `/productos/page/2/` | mismo patrón |
| Imágenes | `/wp-content/uploads/AAAA/MM/archivo.jpg` | | ver sección 4 |

Importante:
- **Respetar los slugs tal cual**, aunque no coincidan con el nombre (ej. "Monitor Audio Silver FX 7G" usa `monitor-audio-fx-7g`). Importar el slug desde WordPress, nunca regenerarlo desde el título.
- **Barra final siempre**: 301 de la versión sin barra a la versión con barra por middleware (`trailingSlash: 'always'` de Astro rompe el admin de EmDash).
- 54 marcas visibles en el menú (arcam … wiim). Categorías padre: `hi-fi-stereo`, `home-theater`, `bafles`, `accesorios`, `video`.
- `auriculares` aparece bajo `hi-fi-stereo` y bajo `accesorios`. En WooCommerce un slug es único, así que es una sola categoría enlazada en dos menús. Verificar su URL real (con qué padre) y usar solo esa.

## 3. Elementos SEO a migrar por URL

Exportar desde WordPress (postmeta y termmeta de Rank Math) y guardar en campos de EmDash:

| Campo Rank Math | Campo en EmDash |
|---|---|
| `rank_math_title` | `seo.title` (si está vacío, usar la plantilla `{título} - Audioconcept`) |
| `rank_math_description` | `seo.description` |
| `rank_math_robots` | `seo.robots` |
| `rank_math_canonical_url` | `seo.canonical` (vacío = autorreferente) |
| `rank_math_focus_keyword` | solo referencia |
| `_wp_attachment_image_alt` | `alt` de cada imagen |

Además, en cada plantilla:
- **Producto**: JSON-LD `Product` con `brand`, `image`, `sku` y `offers` (`price`, `priceCurrency` **ARS o USD según lo que elija el dueño para ese producto**, `availability`), más `BreadcrumbList`.
- **Categoría y marca**: H1, texto descriptivo del término (si existe), `BreadcrumbList`, `rel=next/prev` no es necesario pero sí canonical autorreferente en cada página paginada.
- **Home**: `Organization` o `LocalBusiness` (dirección, teléfono, horarios del Local SEO actual).
- Open Graph y Twitter cards (título, descripción, imagen).
- Mismos H1 que hoy.

## 4. Plan de redirecciones 301

Con URLs idénticas, las 301 se limitan a URLs técnicas de WordPress:

| Origen | Destino | Nota |
|---|---|---|
| `/sitemap_index.xml`, `/*-sitemap*.xml` | `/sitemap-index.xml` (o servir el nuevo en la misma ruta) | Lo más simple: generar el sitemap nuevo en `/sitemap_index.xml` |
| `/local-sitemap.xml` | `/` o 410 | |
| `/?p={id}`, `/?product={slug}`, `/?page_id={id}` | URL final | Requiere mapa id → slug del export |
| `/?product_cat={slug}` | `/categoria-producto/.../` | |
| `/?pa_marcas={slug}`, `/?filter_marcas={slug}` | `/marcas/{slug}/` | |
| `/feed/`, `/*/feed/`, `/comments/feed/` | `/` o el listado padre | |
| `/producto/{slug}/attachment/...` y páginas de adjunto | el producto | |
| `/wishlist/`, `/compare/` | `/productos/` | Solo si no se replican en EmDash. Hoy no deben indexarse |
| `/tienda/`, `/shop/` (si existen) | `/productos/` | |
| `/carrito/`, `/finalizar-compra/`, `/mi-cuenta/` | `/productos/` o `/contacto/` | Solo si el sitio nuevo no tiene carrito |
| `/wp-content/uploads/*` | nueva URL de la imagen (R2) | **Mejor mantener la misma ruta** sirviendo desde R2, para no perder tráfico de Google Imágenes |
| Productos discontinuados (si no se migran) | su marca o categoría | Nunca a la home |
| Sin barra final | con barra final | Regla general |

Implementación sugerida: middleware de Astro que primero aplica reglas por patrón y luego busca en una tabla de redirecciones (D1 o JSON generado en el build). Para listas grandes y estáticas también sirve Cloudflare Bulk Redirects.

## 5. robots.txt propuesto

```
User-agent: *
Disallow: /admin/
Disallow: /_emdash/
Disallow: /*?orderby=
Disallow: /*?s=
Disallow: /wishlist/
Disallow: /compare/

Sitemap: https://audioconcept.com.ar/sitemap_index.xml
```

Ajustar la ruta del panel de EmDash cuando esté definida. Los filtros del front (orden por precio, recientes, marca) deben usar parámetros `?` con `noindex` o canonical a la URL limpia, para no generar contenido duplicado.

## 6. Checklist de lanzamiento

Antes:
1. Correr `scripts/seo/inventario-urls.mjs` contra el sitio actual y guardar `docs/seo/urls-actuales.csv`.
2. Exportar de Google Search Console las páginas con clics (últimos 16 meses) y cruzarlas con el inventario.
3. En staging, verificar que **cada** URL del inventario responda 200 o 301 a un destino 200 (el mismo script en modo `--check`).
4. Comparar title, description, canonical y H1 de una muestra (top 50 de GSC).
5. Confirmar orden custom en `/productos/`, home y `/marcas/{slug}/`.

Día del cambio:
1. Mismo dominio, mismo protocolo (https) y sin `www` (como hoy).
2. Enviar el sitemap nuevo en Search Console y Bing Webmaster Tools.
3. Mantener el WordPress viejo accesible en un subdominio privado (con `noindex`) por al menos 30 días.

Después (4 semanas):
- Revisar a diario el informe de páginas (404, "rastreada sin indexar") y el rendimiento en GSC.
- Corregir cada 404 con una 301 en la tabla.

## 7. Datos que faltan

- Inventario completo de URLs (productos, categorías, marcas). Se obtiene con el script o con un export desde WordPress.
- Confirmar si existen carrito, checkout y cuenta de usuario en el sitio actual.
- Confirmar el plugin que hoy guarda el orden custom por marca (para exportar ese orden).
- Ver un producto y una página de marca completos para confirmar el schema y los metas actuales.
