import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";

/**
 * Sirve las imágenes migradas de WordPress desde R2 con la misma URL que tenían
 * (https://audioconcept.com.ar/wp-content/uploads/AAAA/MM/archivo.jpg).
 * Así siguen funcionando las referencias del catálogo y lo indexado en Google Imágenes.
 */
export const GET: APIRoute = async ({ params, request }) => {
	const key = `wp-content/uploads/${params.path ?? ""}`;
	if (key.includes("..")) return new Response("Not found", { status: 404 });

	const bucket = (env as unknown as { MEDIA: R2Bucket }).MEDIA;
	const obj = await bucket.get(key, { onlyIf: request.headers });
	if (!obj) return new Response("Not found", { status: 404 });

	const headers = new Headers();
	obj.writeHttpMetadata(headers);
	headers.set("etag", obj.httpEtag);
	headers.set("cache-control", "public, max-age=31536000, immutable");

	// onlyIf no cumplido (If-None-Match coincide): el objeto vuelve sin cuerpo.
	if (!("body" in obj) || !obj.body) return new Response(null, { status: 304, headers });
	return new Response(obj.body, { headers });
};
