import type { ResolvedPlugin } from "emdash";
import { definePlugin } from "emdash";

import { compararOrden, reordenar } from "./orden.ts";

const COLECCION = "productos";

interface ProductoAdmin {
	id: string;
	titulo: string;
	slug: string | null;
	estado: string;
	orden: number | null;
	createdAt: string;
	imagen: string | null;
	marcas: string[];
}

export function createPlugin(): ResolvedPlugin {
	return definePlugin({
		id: "catalogo",
		version: "0.1.0",
		capabilities: ["content:read", "content:write", "taxonomies:read"],

		admin: {
			entry: "@audioconcept/plugin-catalogo/admin",
			pages: [{ path: "/orden", label: "Orden del catálogo", icon: "list" }],
		},

		routes: {
			productos: {
				permission: "content:edit_any",
				handler: async (ctx) => {
					const content = ctx.content!;
					const taxonomies = ctx.taxonomies!;
					const items = [];
					let cursor: string | undefined;
					do {
						const page = await content.list(COLECCION, { limit: 100, cursor });
						items.push(...page.items);
						cursor = page.hasMore ? page.cursor : undefined;
					} while (cursor);

					const marcas = await taxonomies.getTerms("marca");
					const productos: ProductoAdmin[] = await Promise.all(
						items.map(async (item) => {
							const terms = await taxonomies.getEntryTerms(COLECCION, item.id, {
								taxonomy: "marca",
							});
							const img = item.data.imagen as { src?: string } | null | undefined;
							return {
								id: item.id,
								titulo: String(item.data.title ?? item.slug ?? item.id),
								slug: item.slug,
								estado: item.status,
								orden: typeof item.data.orden === "number" ? item.data.orden : null,
								createdAt: item.createdAt,
								imagen: img?.src ?? null,
								marcas: terms.map((t) => t.slug),
							};
						}),
					);
					productos.sort(compararOrden);
					return {
						productos,
						marcas: marcas.map((m) => ({ slug: m.slug, label: m.label })),
					};
				},
			},

			guardar: {
				permission: "content:edit_any",
				handler: async (ctx) => {
					const input = ctx.input as { ids?: unknown } | null;
					const ids = Array.isArray(input?.ids)
						? input.ids.filter((x): x is string => typeof x === "string")
						: [];
					if (ids.length === 0) return { actualizados: 0 };

					const content = ctx.content!;
					const items = [];
					let cursor: string | undefined;
					do {
						const page = await content.list(COLECCION, { limit: 100, cursor });
						items.push(...page.items);
						cursor = page.hasMore ? page.cursor : undefined;
					} while (cursor);

					const cambios = reordenar(
						items.map((i) => ({
							id: i.id,
							orden: typeof i.data.orden === "number" ? i.data.orden : null,
							createdAt: i.createdAt,
						})),
						ids,
					);
					for (const [id, orden] of cambios) {
						await content.update!(COLECCION, id, { orden });
					}
					return { actualizados: cambios.size };
				},
			},
		},
	});
}

export default createPlugin;
