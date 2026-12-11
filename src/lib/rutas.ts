/**
 * Interpreta el resto de una ruta de listado: "" → página 1, "page/3" → página 3.
 * Devuelve null si no es una URL de listado válida (→ 404).
 */
export function parsePagina(rest: string | undefined): number | null {
	if (!rest) return 1;
	const m = /^page\/(\d+)\/?$/.exec(rest);
	if (!m) return null;
	const n = Number(m[1]);
	return n >= 1 ? n : null;
}

/** Separa "padre/hija/page/2" en segmentos de categoría y página. */
export function parseCategoria(path: string | undefined): { segmentos: string[]; pagina: number } | null {
	const partes = (path ?? "").split("/").filter(Boolean);
	let pagina = 1;
	if (partes.length >= 2 && partes.at(-2) === "page") {
		const n = Number(partes.at(-1));
		if (!Number.isInteger(n) || n < 1) return null;
		pagina = n;
		partes.splice(-2);
	}
	return partes.length ? { segmentos: partes, pagina } : null;
}
