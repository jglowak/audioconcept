import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import { catalogoPlugin } from "@audioconcept/plugin-catalogo";
import { d1, r2 } from "@emdash-cms/cloudflare";
import { defineConfig } from "astro/config";
import emdash from "emdash/astro";

export default defineConfig({
	site: "https://audioconcept.com.ar",
	output: "server",
	trailingSlash: "ignore", // ver src/middleware.ts
	adapter: cloudflare(),
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	integrations: [
		react(),
		emdash({
			database: d1({ binding: "DB", session: "auto", coalesce: true }),
			storage: r2({ binding: "MEDIA" }),
			plugins: [catalogoPlugin()],
		}),
	],
	devToolbar: { enabled: false },
});
