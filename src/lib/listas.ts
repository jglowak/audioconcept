/** Listas del visitante (deseos y comparar), sin dependencias del navegador para poder probarlas. */
export const MAX_COMPARAR = 4;
export type NombreLista = "deseos" | "comparar";

export function leerLista(guardado: string | null): string[] {
	try {
		const v = JSON.parse(guardado ?? "[]");
		return Array.isArray(v) ? v.filter((s) => typeof s === "string") : [];
	} catch {
		return [];
	}
}

/** Agrega o quita el producto. En "comparar", al pasar el máximo sale el más viejo. */
export function alternarEnLista(lista: string[], slug: string, nombre: NombreLista): string[] {
	if (lista.includes(slug)) return lista.filter((s) => s !== slug);
	const nueva = [...lista, slug];
	return nombre === "comparar" ? nueva.slice(-MAX_COMPARAR) : nueva;
}
