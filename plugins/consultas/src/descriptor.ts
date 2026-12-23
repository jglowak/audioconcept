import type { PluginDescriptor } from "emdash";

/** Consultas de los visitantes: ruta pública de envío y bandeja en el admin. */
export function consultasPlugin(): PluginDescriptor {
	return {
		id: "consultas",
		version: "0.1.0",
		entrypoint: "@audioconcept/plugin-consultas/plugin",
		options: {},
		capabilities: ["email:send"],
		storage: { consultas: { indexes: ["creada", "ip"] } },
		adminEntry: "@audioconcept/plugin-consultas/admin",
		adminPages: [{ path: "/", label: "Consultas", icon: "inbox" }],
	};
}
