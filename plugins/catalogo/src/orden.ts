/**
 * Lógica pura del orden manual, compartida por el plugin (admin) y el sitio.
 *
 * Cada producto guarda un entero `orden`. Menor = aparece antes.
 * Los productos sin `orden` (recién creados) van primero, del más nuevo al más viejo,
 * igual que en WooCommerce cuando un producto nuevo queda con menu_order 0.
 */

export interface OrdenItem {
	id: string;
	orden: number | null | undefined;
	createdAt: string | Date | null | undefined;
}

const time = (d: OrdenItem["createdAt"]) => (d ? new Date(d).getTime() : 0);

export function compararOrden(a: OrdenItem, b: OrdenItem): number {
	const ao = typeof a.orden === "number" ? a.orden : null;
	const bo = typeof b.orden === "number" ? b.orden : null;
	if (ao === null && bo !== null) return -1;
	if (bo === null && ao !== null) return 1;
	if (ao !== null && bo !== null && ao !== bo) return ao - bo;
	return time(b.createdAt) - time(a.createdAt);
}

export const PASO = 10;

/**
 * Aplica un nuevo orden para un subconjunto (por ejemplo, los productos de una marca)
 * sin mover al resto: los productos del subconjunto se reparten en los mismos
 * lugares que ya ocupaban dentro de la lista global.
 *
 * Devuelve el `orden` nuevo de cada producto que cambia.
 */
export function reordenar<T extends OrdenItem>(
	todos: T[],
	idsNuevoOrden: string[],
): Map<string, number> {
	const global = [...todos].sort(compararOrden);
	const subset = new Set(idsNuevoOrden);
	const conocidos = new Set(global.map((p) => p.id));
	const pedidos = idsNuevoOrden.filter((id) => conocidos.has(id));
	const porId = new Map(global.map((p) => [p.id, p]));

	let i = 0;
	const resultado = global.map((p) => (subset.has(p.id) ? porId.get(pedidos[i++]!)! : p));

	const cambios = new Map<string, number>();
	resultado.forEach((p, idx) => {
		const nuevo = (idx + 1) * PASO;
		if (p.orden !== nuevo) cambios.set(p.id, nuevo);
	});
	return cambios;
}
