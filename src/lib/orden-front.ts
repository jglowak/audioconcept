/**
 * Orden y filtros del front (sin dependencias de EmDash, testeable).
 * Parámetro `orderby` con los mismos valores que WooCommerce para no cambiar URLs:
 *   (vacío) / menu_order = orden manual · date = más recientes · price = menor precio · price-desc = mayor precio
 */
import { compararOrden } from "../../plugins/catalogo/src/orden.ts";

export type Orden = "menu_order" | "date" | "price" | "price-desc";
export const ORDENES: { value: Orden; label: string }[] = [
	{ value: "menu_order", label: "Orden por defecto" },
	{ value: "date", label: "Más recientes" },
	{ value: "price", label: "Precio: menor a mayor" },
	{ value: "price-desc", label: "Precio: mayor a menor" },
];

export function parseOrden(v: string | null | undefined): Orden {
	return ORDENES.some((o) => o.value === v) ? (v as Orden) : "menu_order";
}

export interface ProductoOrdenable {
	id: string;
	orden: number | null | undefined;
	createdAt: string | Date | null | undefined;
	publishedAt?: string | Date | null;
	precio: number | null | undefined;
	moneda: string | null | undefined;
}

/** Precio llevado a USD para poder comparar productos en pesos y en dólares. */
export function precioComparable(p: ProductoOrdenable, cotizacion: number): number | null {
	if (typeof p.precio !== "number") return null;
	if (p.moneda === "ARS") return cotizacion > 0 ? p.precio / cotizacion : p.precio;
	return p.precio;
}

export function ordenar<T extends ProductoOrdenable>(lista: T[], orden: Orden, cotizacion: number): T[] {
	const copia = [...lista];
	if (orden === "date") {
		const t = (p: T) => new Date(p.publishedAt ?? p.createdAt ?? 0).getTime();
		return copia.sort((a, b) => t(b) - t(a) || compararOrden(a, b));
	}
	if (orden === "price" || orden === "price-desc") {
		const dir = orden === "price" ? 1 : -1;
		return copia.sort((a, b) => {
			const pa = precioComparable(a, cotizacion);
			const pb = precioComparable(b, cotizacion);
			// Sin precio ("consultar") siempre al final.
			if (pa === null && pb === null) return compararOrden(a, b);
			if (pa === null) return 1;
			if (pb === null) return -1;
			return (pa - pb) * dir || compararOrden(a, b);
		});
	}
	return copia.sort(compararOrden);
}

export function formatearPrecio(precio: number | null | undefined, moneda: string | null | undefined): string {
	if (typeof precio !== "number") return "Consultar";
	const n = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(precio);
	return moneda === "ARS" ? `$ ${n}` : `USD $${n}`;
}

export const POR_PAGINA = 24;

export function paginar<T>(lista: T[], pagina: number) {
	const total = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
	return { items: lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA), total };
}
