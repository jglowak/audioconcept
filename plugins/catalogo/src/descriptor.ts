import type { PluginDescriptor } from "emdash";

/** Plugin del catálogo: página de admin para ordenar productos con drag and drop. */
export function catalogoPlugin(): PluginDescriptor {
	return {
		id: "catalogo",
		version: "0.1.0",
		entrypoint: "@audioconcept/plugin-catalogo/plugin",
		options: {},
		adminEntry: "@audioconcept/plugin-catalogo/admin",
		adminPages: [{ path: "/orden", label: "Orden del catálogo", icon: "list" }],
	};
}
