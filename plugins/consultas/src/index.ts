import type { ResolvedPlugin, RouteContext, StorageCollection } from "emdash";
import { after, definePlugin, PluginRouteError } from "emdash";

import { armarCorreo, type Consulta, validarConsulta } from "./consulta.ts";

const DESTINO = "info@audioconcept.com.ar";
const MAX_POR_HORA = 5;

const consultas = (ctx: RouteContext) => ctx.storage.consultas as StorageCollection<Consulta>;
const idDe = (ctx: RouteContext) => {
	const id = (ctx.input as { id?: unknown } | null)?.id;
	if (typeof id !== "string" || !id) throw PluginRouteError.badRequest("Falta el id");
	return id;
};

async function avisar(ctx: RouteContext, id: string, c: Consulta) {
	let correo: Consulta["correo"] = "sin_configurar";
	if (ctx.email) {
		try {
			const to = (await ctx.settings.get<string>("destino")) || DESTINO;
			// Responder al aviso le escribe directo al visitante.
			await ctx.email.send({ to, replyTo: c.email, ...armarCorreo(c, ctx.site.url) });
			correo = "enviado";
		} catch (e) {
			correo = "fallo";
			ctx.log.error("No se pudo enviar el aviso de la consulta", { id, error: String(e) });
		}
	}
	await consultas(ctx).updateIf(id, { where: {}, set: { correo } });
}

export function createPlugin(): ResolvedPlugin {
	return definePlugin({
		id: "consultas",
		version: "0.1.0",
		capabilities: ["email:send"],
		storage: { consultas: { indexes: ["creada", "ip"] } },

		admin: {
			entry: "@audioconcept/plugin-consultas/admin",
			pages: [{ path: "/", label: "Consultas", icon: "inbox" }],
			settingsSchema: {
				destino: {
					type: "email",
					label: "Correo que recibe las consultas",
					default: DESTINO,
				},
			},
		},

		routes: {
			enviar: {
				public: true,
				methods: ["POST"],
				handler: async (ctx) => {
					// Campo trampa: invisible para las personas, los bots lo completan. Se les responde como si hubiera salido.
					if ((ctx.input as { sitio_web?: unknown } | null)?.sitio_web) return { enviada: true };

					const r = validarConsulta(ctx.input);
					if (!r.ok) return { enviada: false, errores: r.errores };

					const { ip } = ctx.requestMeta;
					if (ip) {
						const { items } = await consultas(ctx).query({ where: { ip }, orderBy: { creada: "desc" }, limit: MAX_POR_HORA });
						const haceUnaHora = Date.now() - 3_600_000;
						if (items.filter((i) => Date.parse(i.data.creada) > haceUnaHora).length >= MAX_POR_HORA) {
							throw new PluginRouteError("DEMASIADAS", "Recibimos varias consultas tuyas. Probá de nuevo más tarde.", 429);
						}
					}

					const id = crypto.randomUUID();
					const consulta: Consulta = { ...r.datos, creada: new Date().toISOString(), leida: false, ip, correo: "pendiente" };
					await consultas(ctx).put(id, consulta);
					after(() => avisar(ctx, id, consulta));
					return { enviada: true };
				},
			},

			lista: {
				permission: "content:edit_any",
				handler: async (ctx) => {
					const cursor = new URL(ctx.request.url).searchParams.get("cursor") ?? undefined;
					const r = await consultas(ctx).query({ orderBy: { creada: "desc" }, limit: 50, cursor });
					return {
						consultas: r.items.map(({ id, data: { ip: _, ...c } }) => ({ id, ...c })),
						cursor: r.hasMore ? r.cursor : undefined,
						correoListo: Boolean(ctx.email),
					};
				},
			},

			leida: {
				permission: "content:edit_any",
				methods: ["POST"],
				handler: async (ctx) => {
					const leida = (ctx.input as { leida?: unknown }).leida === true;
					const r = await consultas(ctx).updateIf(idDe(ctx), { where: {}, set: { leida } });
					return { aplicado: r.applied };
				},
			},

			borrar: {
				permission: "content:edit_any",
				methods: ["POST"],
				handler: async (ctx) => ({ borrada: await consultas(ctx).delete(idDe(ctx)) }),
			},
		},
	});
}

export default createPlugin;
