/**
 * Arma un seed de EmDash con el catálogo de WooCommerce.
 * Uso: node scripts/wp-import/armar-seed.mjs datos.json salida-seed.json
 * (datos.json sale de extraer.py)
 *
 * - Slugs tal cual WordPress (SEO).
 * - Orden manual = menu_order de WooCommerce (desempate por título, como Woo).
 * - Moneda: plugin "currency per product" (_alg_wc_cpp_currency) o moneda del producto; USD por defecto.
 * - Imágenes: referencias externas a /wp-content/uploads/ (se migran a R2 aparte).
 */
import { readFileSync, writeFileSync } from "node:fs";

import { gutenbergToPortableText, htmlToPortableText } from "@emdash-cms/gutenberg-to-portable-text";

const [, , entrada, salida] = process.argv;
const d = JSON.parse(readFileSync(entrada, "utf8"));
const base = JSON.parse(readFileSync(new URL("../../seed/seed.json", import.meta.url), "utf8"));

const ENTIDADES = { amp: "&", quot: '"', "#039": "'", apos: "'", lt: "<", gt: ">", nbsp: " ", "#8211": "–", "#8220": "“", "#8221": "”", "#8243": "″", "#8242": "′" };
const decodificar = (s) => (s || "").replace(/&(#?\w+);/g, (m, e) => ENTIDADES[e] ?? (e.startsWith("#") ? String.fromCodePoint(Number(e.slice(1))) : m));
const num = (v) => {
	if (v === null || v === undefined || String(v).trim() === "") return null;
	const n = Number(String(v).replace(",", "."));
	return Number.isFinite(n) ? n : null;
};
const media = (attId) => {
	const a = d.att[String(attId)];
	if (!a?.url) return null;
	return { $media: { url: a.url, alt: decodificar(a.alt || a.title || ""), filename: a.url.split("/").pop() } };
};
// Galerías del editor de WooCommerce ([gallery ids="<base64>"]): el sitio viejo no las muestra;
// las fotos de la ficha salen de _product_image_gallery. Los otros corchetes son texto real ([Hz], [dB]).
const sinGalerias = (html) => (html || "").replace(/\[gallery\b[^\]]*\](\s*&nbsp;)?/g, "");
const pt = (original) => {
	const html = sinGalerias(original);
	if (!html.trim()) return null;
	const blocks = html.includes("<!-- wp:") ? gutenbergToPortableText(html) : htmlToPortableText(html);
	return blocks.length ? blocks : null;
};
const textoPlano = (html) =>
	(html || "")
		.replace(/<[^>]+>/g, " ")
		.replace(/&nbsp;/g, " ")
		.replace(/\s+/g, " ")
		.trim();

// --- Taxonomías
const terms = (tax) => d.terms.filter((t) => t.tax === tax);
const marcas = terms("pa_marcas").map((t) => ({
	slug: t.slug,
	label: decodificar(t.name),
	...(t.desc ? { description: t.desc } : {}),
}));
const categorias = terms("product_cat")
	.filter((t) => t.slug !== "uncategorized" && t.slug !== "sin-categorizar")
	// Orden manual de WooCommerce (termmeta "order"): es el del menú lateral del catálogo.
	.sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0) || Number(a.id) - Number(b.id))
	.map((t) => ({ slug: t.slug, label: decodificar(t.name), ...(t.parent ? { parent: t.parent } : {}), ...(t.desc ? { description: textoPlano(t.desc) } : {}) }));
const catSlugs = new Set(categorias.map((c) => c.slug));

// Logos de marcas (termmeta "image" serializado de PHP con la URL)
const logos = {};
for (const t of terms("pa_marcas")) {
	const m = /"url";s:\d+:"([^"]+)"/.exec(t.image || "");
	if (m) logos[t.slug] = m[1];
}

// --- Productos
const publicados = d.prods.filter((p) => p.status === "publish");
const ordenados = [...publicados].sort(
	(a, b) => a.menu_order - b.menu_order || a.title.localeCompare(b.title, "es"),
);
const posicion = new Map(ordenados.map((p, i) => [p.id, (i + 1) * 10]));

const productos = publicados.map((p) => {
	const m = p.meta;
	const regular = num(m._regular_price);
	const oferta = num(m._sale_price);
	const moneda = (m._alg_wc_cpp_currency || m._product_currency || "USD").toUpperCase() === "ARS" ? "ARS" : "USD";
	const galeria = (m._product_image_gallery || "")
		.split(",")
		.map((id) => media(id.trim()))
		.filter(Boolean)
		.map((imagen) => ({ imagen }));
	const data = {
		title: decodificar(p.title),
		precio: oferta ?? regular,
		moneda,
		precio_anterior: oferta !== null && regular !== null && regular > oferta ? regular : null,
		estado_stock: m._stock_status === "outofstock" ? "sin_stock" : "disponible",
		destacado: false,
		orden: posicion.get(p.id),
		sku: m._sku || null,
		imagen: m._thumbnail_id ? media(m._thumbnail_id) : null,
		galeria,
		descripcion_corta: pt(p.excerpt),
		descripcion: pt(p.content),
	};
	for (const k of Object.keys(data)) if (data[k] === null) delete data[k];
	return {
		id: `producto-${p.id}`,
		slug: p.slug,
		status: "published",
		data,
		taxonomies: {
			marca: p.terms.filter(([t]) => t === "pa_marcas").map(([, s]) => s),
			categoria: p.terms.filter(([t, s]) => t === "product_cat" && catSlugs.has(s)).map(([, s]) => s),
		},
	};
});

// --- Páginas con contenido propio (las de WooCommerce/tema se redirigen)
const PAGINAS = ["nosotros", "servicios", "contacto"];
const paginas = d.pages
	.filter((p) => p.status === "publish" && PAGINAS.includes(p.slug))
	.map((p) => ({ id: `pagina-${p.id}`, slug: p.slug, status: "published", data: { title: decodificar(p.title), content: pt(p.content) ?? [] } }));

// --- Seed
const seed = structuredClone(base);
const prod = seed.collections.find((c) => c.slug === "productos");
prod.fields.find((f) => f.slug === "descripcion_corta").type = "portableText";
seed.taxonomies.find((t) => t.name === "marca").terms = marcas;
seed.taxonomies.find((t) => t.name === "categoria").terms = categorias;
seed.content = {
	ajustes: base.content.ajustes,
	pages: paginas,
	productos,
};
writeFileSync(salida, JSON.stringify(seed));
writeFileSync(new URL("../../src/data/marcas-logos.json", import.meta.url), JSON.stringify(logos, null, "\t") + "\n");

// --- SEO de Rank Math (no entra en el seed; se aplica aparte)
const seo = publicados
	.filter((p) => p.meta.rank_math_description || p.meta.rank_math_title)
	.map((p) => ({ slug: p.slug, title: p.meta.rank_math_title || null, description: p.meta.rank_math_description || null }));
writeFileSync(salida.replace(/\.json$/, "-seo.json"), JSON.stringify(seo, null, "\t"));

const monedas = productos.reduce((acc, p) => ((acc[p.data.moneda] = (acc[p.data.moneda] || 0) + 1), acc), {});
console.log(
	`${productos.length} productos (${JSON.stringify(monedas)}), ${marcas.length} marcas, ${categorias.length} categorías, ` +
		`${paginas.length} páginas, ${Object.keys(logos).length} logos, ${seo.length} con SEO propio`,
);
console.log("sin precio:", productos.filter((p) => p.data.precio === undefined).length,
	"sin marca:", productos.filter((p) => !p.taxonomies.marca.length).map((p) => p.slug).slice(0, 10),
	"sin imagen:", productos.filter((p) => !p.data.imagen).length);
