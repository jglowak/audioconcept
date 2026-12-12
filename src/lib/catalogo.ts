import { env } from "cloudflare:workers";
import { getEmDashEntry, getTermsForEntries } from "emdash";

import type { ProductoOrdenable } from "./orden-front";

export interface Producto extends ProductoOrdenable {
	slug: string;
	titulo: string;
	precioAnterior: number | null;
	estadoStock: string | null;
	destacado: boolean;
	imagen: { id: string; src?: string; alt?: string } | null;
	marcas: { slug: string; label: string }[];
}

/** Tags de caché de los listados: EmDash los purga al editar productos, términos o ajustes. */
const TAGS_LISTADO = ["productos", "emdash:taxonomy:marca", "emdash:taxonomy:categoria"];

/**
 * Trae todos los productos publicados con sus marcas.
 * El catálogo es chico (cientos de productos), así que se ordena y filtra en memoria:
 * así se combinan orden manual, precios en dos monedas y filtro por marca.
 *
 * Consulta D1 directo y solo con las columnas de las tarjetas: getEmDashCollection trae
 * todos los campos (las descripciones pesan varios MB) en páginas de 100.
 */
export async function getProductos() {
	const db = (env as unknown as { DB: D1Database }).DB;
	const { results } = await db
		.prepare(
			`SELECT id, slug, title, precio, moneda, precio_anterior, estado_stock, destacado, orden,
			        imagen, created_at, published_at
			   FROM ec_productos
			  WHERE status = 'published' AND deleted_at IS NULL`,
		)
		.all<Record<string, any>>();

	const marcasPorId = await getTermsForEntries(
		"productos",
		results.map((r) => r.id),
		"marca",
	);

	const productos = results.map((d): Producto => ({
		id: d.id,
		slug: d.slug,
		titulo: d.title,
		precio: typeof d.precio === "number" ? d.precio : null,
		moneda: d.moneda ?? "USD",
		precioAnterior: typeof d.precio_anterior === "number" ? d.precio_anterior : null,
		estadoStock: d.estado_stock ?? null,
		destacado: Boolean(d.destacado),
		orden: typeof d.orden === "number" ? d.orden : null,
		createdAt: d.created_at ?? null,
		publishedAt: d.published_at ?? null,
		imagen: parseImagen(d.imagen),
		marcas: (marcasPorId.get(d.id) ?? []).map((t) => ({ slug: t.slug, label: t.label })),
	}));
	return { productos, cacheHints: [{ tags: TAGS_LISTADO }] };
}

function parseImagen(v: unknown): Producto["imagen"] {
	if (!v) return null;
	if (typeof v === "object") return v as Producto["imagen"];
	try {
		return JSON.parse(String(v));
	} catch {
		return null;
	}
}

/** Ajustes de la tienda (entrada "tienda" de la colección "ajustes"). */
export async function getAjustes() {
	const { entry } = await getEmDashEntry("ajustes", "tienda");
	const d = (entry?.data ?? {}) as Record<string, any>;
	return {
		cotizacion: typeof d.cotizacion === "number" ? d.cotizacion : 0,
		mostrarPrecios: d.mostrar_precios !== false,
	};
}

/** Cuánto vive una página en la caché si nadie edita nada (las ediciones la purgan antes). */
export const CACHE_MAX_AGE = 60 * 60 * 24;

/** Registra los cache hints de una consulta si el cache de Astro está activo. */
export function setCache(astro: { cache?: { enabled?: boolean; set: (h: any) => void } }, hints: unknown[]) {
	if (!astro.cache?.enabled) return;
	for (const h of hints) astro.cache.set(h);
}
