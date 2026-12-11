import { defineMiddleware } from "astro:middleware";

/**
 * URLs públicas siempre con barra final, igual que el sitio WordPress actual
 * (/producto/x/, /marcas/y/). Las URLs sin barra redirigen con 301.
 *
 * No usamos `trailingSlash: "always"` de Astro porque rompe rutas internas
 * del admin de EmDash (/_emdash/...), que se llaman sin barra.
 */
export const onRequest = defineMiddleware((context, next) => {
	const { pathname, search } = context.url;
	const method = context.request.method;
	if (
		(method === "GET" || method === "HEAD") &&
		!pathname.endsWith("/") &&
		!pathname.startsWith("/_") &&
		!/\.[a-z0-9]+$/i.test(pathname.split("/").pop() ?? "")
	) {
		return context.redirect(`${pathname}/${search}`, 301);
	}
	return next();
});
