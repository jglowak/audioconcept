/**
 * Filtros del listado (sin dependencias de EmDash, testeable).
 * Mismos parámetros que el sitio WooCommerce para no cambiar URLs:
 *   filter_marcas = slugs de marca separados por coma (cualquiera de ellas) · per_page = productos por página · orderby = ver orden-front.ts
 * La categoría va siempre en la ruta: /categoria-producto/{padre}/{hija}/ o /marcas/{marca}/{categoria}/.
 */
import { parseOrden, type Orden } from "./orden-front.ts";

export const OPCIONES_POR_PAGINA = [9, 12, 18, 24];
/** Igual que en WooCommerce: así /page/{n}/ muestra los mismos productos que hoy. */
export const POR_PAGINA = 12;

export interface Filtros {
	orden: Orden;
	marcas: string[];
	porPagina: number;
}

export function parseFiltros(params: URLSearchParams): Filtros {
	const n = Number(params.get("per_page"));
	return {
		orden: parseOrden(params.get("orderby")),
		marcas: [...new Set((params.get("filter_marcas") ?? "").split(",").filter(Boolean))],
		porPagina: OPCIONES_POR_PAGINA.includes(n) ? n : POR_PAGINA,
	};
}

/** URL del listado con esos filtros; los valores por defecto no se escriben. */
export function urlListado(base: string, f: Filtros, pagina = 1): string {
	const qs = new URLSearchParams();
	if (f.marcas.length) qs.set("filter_marcas", f.marcas.join(","));
	if (f.orden !== "menu_order") qs.set("orderby", f.orden);
	if (f.porPagina !== POR_PAGINA) qs.set("per_page", String(f.porPagina));
	const query = qs.toString().replaceAll("%2C", ",");
	return (pagina > 1 ? `${base}page/${pagina}/` : base) + (query ? `?${query}` : "");
}

/** Agrega la marca si no está elegida, o la quita si ya lo está. */
export function alternarMarca(marcas: string[], slug: string): string[] {
	return marcas.includes(slug) ? marcas.filter((m) => m !== slug) : [...marcas, slug];
}

export interface NodoCategoria {
	slug: string;
	label: string;
	children?: NodoCategoria[];
}

export interface CategoriaConConteo {
	slug: string;
	label: string;
	cantidad: number;
	children: CategoriaConConteo[];
}

/** Slugs de una categoría y todas sus descendientes. */
export function slugsDeRama(nodo: NodoCategoria): Set<string> {
	return new Set([nodo.slug, ...(nodo.children ?? []).flatMap((h) => [...slugsDeRama(h)])]);
}

export function buscarCategoria<T extends NodoCategoria>(arbol: T[], slug: string): T | undefined {
	for (const n of arbol) {
		const encontrada = n.slug === slug ? n : buscarCategoria((n.children ?? []) as T[], slug);
		if (encontrada) return encontrada;
	}
	return undefined;
}

/** Camino desde la raíz hasta esa categoría: [bafles, columnas]. */
export function rutaDeCategoria<T extends NodoCategoria>(arbol: T[], slug: string): T[] | undefined {
	for (const n of arbol) {
		const resto = n.slug === slug ? [] : rutaDeCategoria((n.children ?? []) as T[], slug);
		if (resto) return [n, ...resto];
	}
	return undefined;
}

/**
 * Árbol reducido a las categorías con productos, con su cantidad (incluye subcategorías).
 * `porProducto` tiene los slugs de categoría de cada producto.
 */
export function contarCategorias(arbol: NodoCategoria[], porProducto: string[][]): CategoriaConConteo[] {
	return arbol.flatMap((n) => {
		const rama = slugsDeRama(n);
		const cantidad = porProducto.filter((slugs) => slugs.some((s) => rama.has(s))).length;
		if (cantidad === 0) return [];
		return [{ slug: n.slug, label: n.label, cantidad, children: contarCategorias(n.children ?? [], porProducto) }];
	});
}

type ConMarcas = { id: string; marcas: { slug: string }[] };

/** Productos de cualquiera de esas marcas; sin marcas, todos. */
export function filtrarPorMarcas<T extends ConMarcas>(productos: T[], marcas: string[]): T[] {
	return marcas.length ? productos.filter((p) => p.marcas.some((m) => marcas.includes(m.slug))) : productos;
}

/** Productos de una categoría o de sus subcategorías. */
export function filtrarPorCategoria<T extends { id: string }>(
	productos: T[],
	categoria: NodoCategoria,
	slugsDe: (id: string) => string[],
): T[] {
	const rama = slugsDeRama(categoria);
	return productos.filter((p) => slugsDe(p.id).some((s) => rama.has(s)));
}

/**
 * Árbol para la barra lateral: completo, o reducido a las categorías donde las marcas
 * elegidas tienen productos, para que ninguna combinación quede vacía.
 */
export function categoriasParaMarcas<C extends NodoCategoria>(
	arbol: C[],
	productos: ConMarcas[],
	marcas: string[],
	slugsDe: (id: string) => string[],
): C[] | CategoriaConConteo[] {
	if (!marcas.length) return arbol;
	return contarCategorias(arbol, filtrarPorMarcas(productos, marcas).map((p) => slugsDe(p.id)));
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
