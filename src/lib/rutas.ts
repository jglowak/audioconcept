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

/** Resto de una ruta de marca: "", "page/2", "dacs" o "dacs/page/2". */
export function parseRestoMarca(rest: string | undefined): { categoria: string; pagina: number } | null {
	const deMarca = parsePagina(rest);
	if (deMarca !== null) return { categoria: "", pagina: deMarca };
	const ruta = parseCategoria(rest);
	return ruta?.segmentos.length === 1 && ruta.segmentos[0] !== "page"
		? { categoria: ruta.segmentos[0]!, pagina: ruta.pagina }
		: null;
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
