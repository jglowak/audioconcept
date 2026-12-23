import assert from "node:assert/strict";
import { test } from "node:test";

import { alternarMarca, categoriasParaMarcas, contarCategorias, contarMarcas, paginar, paginasVisibles, parseFiltros, rutaDeCategoria, urlListado } from "../src/lib/filtros-front.ts";
import { parseRestoMarca } from "../src/lib/rutas.ts";

const leer = (qs: string) => parseFiltros(new URLSearchParams(qs));

test("parámetros de WooCommerce; valores inválidos caen al defecto", () => {
	assert.deepEqual(leer("filter_marcas=bose&orderby=price&per_page=24"), { marcas: ["bose"], orden: "price", porPagina: 24 });
	assert.deepEqual(leer("orderby=popularity&per_page=1000"), { marcas: [], orden: "menu_order", porPagina: 12 });
});

test("la URL conserva los filtros y omite los valores por defecto", () => {
	assert.equal(urlListado("/productos/", leer("")), "/productos/");
	assert.equal(urlListado("/productos/", leer(""), 3), "/productos/page/3/");
	assert.equal(
		urlListado("/productos/", leer("per_page=24&orderby=date&filter_marcas=kef"), 2),
		"/productos/page/2/?filter_marcas=kef&orderby=date&per_page=24",
	);
});

test("cuenta productos por marca en orden alfabético", () => {
	const kef = { slug: "kef", label: "KEF" };
	const bose = { slug: "bose", label: "BOSE" };
	assert.deepEqual(contarMarcas([{ marcas: [kef] }, { marcas: [bose] }, { marcas: [kef] }, { marcas: [] }]), [
		{ ...bose, cantidad: 1 },
		{ ...kef, cantidad: 2 },
	]);
});

test("paginación", () => {
	assert.deepEqual(paginar([1, 2, 3, 4, 5], 2, 2), { items: [3, 4], total: 3 });
	assert.deepEqual(paginasVisibles(1, 47), [1, 2, 3, null, 47]);
	assert.deepEqual(paginasVisibles(10, 47), [1, null, 8, 9, 10, 11, 12, null, 47]);
	assert.deepEqual(paginasVisibles(1, 1), [1]);
});

test("varias marcas a la vez: se agregan, se quitan y van separadas por coma", () => {
	const f = leer("filter_marcas=kef,focal,kef");
	assert.deepEqual(f.marcas, ["kef", "focal"]);
	assert.equal(urlListado("/productos/", f), "/productos/?filter_marcas=kef,focal");
	assert.deepEqual(alternarMarca(f.marcas, "bose"), ["kef", "focal", "bose"]);
	assert.deepEqual(alternarMarca(f.marcas, "kef"), ["focal"]);
});

test("categorías de una marca: solo las que tienen productos, sin contar dos veces", () => {
	const arbol = [
		{ slug: "bafles", label: "Bafles", children: [{ slug: "columnas", label: "Columnas" }, { slug: "atmos", label: "Atmos" }] },
		{ slug: "video", label: "Video" },
	];
	assert.deepEqual(contarCategorias(arbol, [["bafles", "columnas"], ["columnas"], ["bafles"]]), [
		{
			slug: "bafles",
			label: "Bafles",
			cantidad: 3,
			children: [{ slug: "columnas", label: "Columnas", cantidad: 2, children: [] }],
		},
	]);
});

test("con marcas elegidas, el árbol queda con las categorías donde tienen productos", () => {
	const arbol = [{ slug: "bafles", label: "Bafles" }, { slug: "video", label: "Video" }];
	const productos = [
		{ id: "1", marcas: [{ slug: "kef" }] },
		{ id: "2", marcas: [{ slug: "sony" }] },
	];
	const slugsDe = (id: string) => (id === "1" ? ["bafles"] : ["video"]);
	assert.equal(categoriasParaMarcas(arbol, productos, [], slugsDe), arbol);
	assert.deepEqual(categoriasParaMarcas(arbol, productos, ["kef"], slugsDe), [
		{ slug: "bafles", label: "Bafles", cantidad: 1, children: [] },
	]);
});

test("rutas de marca: página, categoría o ambas", () => {
	assert.deepEqual(parseRestoMarca(undefined), { categoria: "", pagina: 1 });
	assert.deepEqual(parseRestoMarca("page/2"), { categoria: "", pagina: 2 });
	assert.deepEqual(parseRestoMarca("dacs"), { categoria: "dacs", pagina: 1 });
	assert.deepEqual(parseRestoMarca("dacs/page/3"), { categoria: "dacs", pagina: 3 });
	for (const mala of ["page", "page/0", "dacs/page/x", "hi-fi-stereo/dacs"]) assert.equal(parseRestoMarca(mala), null);
});

test("rutaDeCategoria devuelve el camino completo", () => {
	const arbol = [{ slug: "bafles", label: "Bafles", children: [{ slug: "columnas", label: "Columnas" }] }];
	assert.deepEqual(rutaDeCategoria(arbol, "columnas")?.map((c) => c.slug), ["bafles", "columnas"]);
	assert.equal(rutaDeCategoria(arbol, "no-existe"), undefined);
});
