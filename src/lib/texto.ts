/** Texto plano a partir de HTML (para meta descriptions). */
export function textoPlano(html: string): string {
	return html
		.replace(/<[^>]+>/g, " ")
		.replace(/&nbsp;/g, " ")
		.replace(/&amp;/g, "&")
		.replace(/\s+/g, " ")
		.trim();
}

/** Primeros caracteres de texto de un valor Portable Text, para meta descriptions. */
export function textoDePortableText(value: unknown, max = 160): string {
	if (!Array.isArray(value)) return typeof value === "string" ? value.slice(0, max) : "";
	const partes: string[] = [];
	for (const b of value as any[]) {
		if (b?._type === "block" && Array.isArray(b.children)) partes.push(b.children.map((c: any) => c.text ?? "").join(""));
		if (partes.join(" ").length > max) break;
	}
	const t = partes.join(" ").replace(/\s+/g, " ").trim();
	return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}
