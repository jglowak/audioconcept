import { getEmDashCollection, getEmDashEntry, getTermsForEntries } from "emdash";

import type { ProductoOrdenable } from "./orden-front";

export interface Producto extends ProductoOrdenable {
	slug: string;
	titulo: string;
	precioAnterior: number | null;
	estadoStock: string | null;
	destacado: boolean;
	imagen: { id: string; src?: string; alt?: string } | null;
	descripcionCorta: string | null;
	marcas: { slug: string; label: string }[];
}

/**
 * Trae todos los productos publicados con sus marcas.
 * El catálogo es chico (cientos de productos), así que se ordena y filtra en memoria:
 * así se combinan orden manual, precios en dos monedas y filtro por marca.
 */
export async function getProductos() {
	const entries = [];
	const cacheHints = [];
	let cursor: string | undefined;
	do {
		const res = await getEmDashCollection("productos", { limit: 100, cursor });
		if (res.error) throw res.error;
		entries.push(...res.entries);
		cacheHints.push(res.cacheHint);
		cursor = res.nextCursor;
	} while (cursor);

	const marcasPorId = await getTermsForEntries(
		"productos",
		entries.map((e) => e.data.id),
		"marca",
	);

	const productos = entries.map((e): Producto => {
		const d = e.data as Record<string, any>;
		return {
			id: d.id,
			slug: e.id,
			titulo: d.title,
			precio: typeof d.precio === "number" ? d.precio : null,
			moneda: d.moneda ?? "USD",
			precioAnterior: typeof d.precio_anterior === "number" ? d.precio_anterior : null,
			estadoStock: d.estado_stock ?? null,
			destacado: Boolean(d.destacado),
			orden: typeof d.orden === "number" ? d.orden : null,
			createdAt: d.createdAt ?? null,
			publishedAt: d.publishedAt ?? null,
			imagen: d.imagen ?? null,
			descripcionCorta: d.descripcion_corta ?? null,
			marcas: (marcasPorId.get(d.id) ?? []).map((t) => ({ slug: t.slug, label: t.label })),
		};
	});
	return { productos, cacheHints };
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

/** Registra los cache hints de una consulta si el cache de Astro está activo. */
export function setCache(astro: { cache?: { enabled?: boolean; set: (h: any) => void } }, hints: unknown[]) {
	if (!astro.cache?.enabled) return;
	for (const h of hints) astro.cache.set(h);
}
