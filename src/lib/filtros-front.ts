/**
 * Filtros del listado (sin dependencias de EmDash, testeable).
 * Mismos parámetros que el sitio WooCommerce para no cambiar URLs:
 *   filter_marcas = slug de marca · per_page = productos por página · orderby = ver orden-front.ts
 */
import { parseOrden, type Orden } from "./orden-front.ts";

export const OPCIONES_POR_PAGINA = [9, 12, 18, 24];
/** Igual que en WooCommerce: así /page/{n}/ muestra los mismos productos que hoy. */
export const POR_PAGINA = 12;

export interface Filtros {
	orden: Orden;
	marca: string;
	porPagina: number;
}

export function parseFiltros(params: URLSearchParams): Filtros {
	const n = Number(params.get("per_page"));
	return {
		orden: parseOrden(params.get("orderby")),
		marca: params.get("filter_marcas") ?? "",
		porPagina: OPCIONES_POR_PAGINA.includes(n) ? n : POR_PAGINA,
	};
}

/** URL del listado con esos filtros; los valores por defecto no se escriben. */
export function urlListado(base: string, f: Filtros, pagina = 1): string {
	const qs = new URLSearchParams();
	if (f.marca) qs.set("filter_marcas", f.marca);
	if (f.orden !== "menu_order") qs.set("orderby", f.orden);
	if (f.porPagina !== POR_PAGINA) qs.set("per_page", String(f.porPagina));
	const query = qs.toString();
	return (pagina > 1 ? `${base}page/${pagina}/` : base) + (query ? `?${query}` : "");
}

export interface MarcaConConteo {
	slug: string;
	label: string;
	cantidad: number;
}

/** Marcas presentes en la lista, alfabéticas, con su cantidad de productos. */
export function contarMarcas(productos: { marcas: { slug: string; label: string }[] }[]): MarcaConConteo[] {
	const mapa = new Map<string, MarcaConConteo>();
	for (const m of productos.flatMap((p) => p.marcas)) {
		const actual = mapa.get(m.slug);
		if (actual) actual.cantidad++;
		else mapa.set(m.slug, { slug: m.slug, label: m.label, cantidad: 1 });
	}
	return [...mapa.values()].sort((a, b) => a.label.localeCompare(b.label, "es"));
}

export function paginar<T>(lista: T[], pagina: number, porPagina: number) {
	const total = Math.max(1, Math.ceil(lista.length / porPagina));
	return { items: lista.slice((pagina - 1) * porPagina, pagina * porPagina), total };
}

/** Números de página a mostrar: primera, última y las cercanas a la actual; null = "…". */
export function paginasVisibles(pagina: number, total: number): (number | null)[] {
	const visibles = Array.from({ length: total }, (_, i) => i + 1).filter(
		(n) => n === 1 || n === total || Math.abs(n - pagina) <= 2,
	);
	return visibles.flatMap((n, i) => (i > 0 && n - visibles[i - 1]! > 1 ? [null, n] : [n]));
}
