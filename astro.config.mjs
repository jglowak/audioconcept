import cloudflare from "@astrojs/cloudflare";
import { cacheCloudflare } from "@astrojs/cloudflare/cache";
import react from "@astrojs/react";
import { catalogoPlugin } from "@audioconcept/plugin-catalogo";
import { consultasPlugin } from "@audioconcept/plugin-consultas";
import { d1, r2 } from "@emdash-cms/cloudflare";
import { defineConfig } from "astro/config";
import emdash from "emdash/astro";

export default defineConfig({
	site: "https://audioconcept.com.ar",
	output: "server",
	trailingSlash: "ignore", // ver src/middleware.ts
	adapter: cloudflare(),
	// Caché de páginas en el Worker (Workers Cache, "cache.enabled" en wrangler.jsonc).
	// Las páginas registran tags de EmDash y el admin los purga al publicar: ver src/layouts/Base.astro.
	cache: { provider: cacheCloudflare() },
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	integrations: [
		react(),
		emdash({
			database: d1({ binding: "DB", session: "auto", coalesce: true }),
			storage: r2({ binding: "MEDIA" }),
			plugins: [catalogoPlugin(), consultasPlugin()],
			// En producción las migraciones corren en el deploy (npm run cf:deploy), no en la primera visita:
			// en Workers una migración larga dentro de un request puede cortarse y dejar el lock tomado.
			migrations: { runtime: "check", dev: "auto" },
		}),
	],
	devToolbar: { enabled: false },
});
