import assert from "node:assert/strict";
import { test } from "node:test";

import { compararOrden, reordenar } from "../plugins/catalogo/src/orden.ts";
import { ordenar } from "../src/lib/orden-front.ts";

const p = (id: string, orden: number | null, precio: number | null, moneda = "USD", createdAt = "2026-01-01") => ({
	id,
	orden,
	precio,
	moneda,
	createdAt,
});

test("orden manual: sin orden primero (más nuevo antes), luego ascendente", () => {
	const l = [p("a", 20, 1), p("b", 10, 1), p("c", null, 1, "USD", "2026-02-01"), p("d", null, 1, "USD", "2026-03-01")];
	assert.deepEqual([...l].sort(compararOrden).map((x) => x.id), ["d", "c", "b", "a"]);
});

test("reordenar subconjunto (marca) no mueve al resto", () => {
	const todos = [p("a", 10, 1), p("x", 20, 1), p("b", 30, 1), p("y", 40, 1), p("c", 50, 1)];
	const cambios = reordenar(todos, ["c", "a", "b"]); // marca con a, b, c
	const final = todos.map((t) => ({ ...t, orden: cambios.get(t.id) ?? t.orden })).sort(compararOrden);
	assert.deepEqual(final.map((t) => t.id), ["c", "x", "a", "y", "b"]);
});

test("reordenar normaliza productos nuevos sin orden", () => {
	const cambios = reordenar([p("a", 10, 1), p("n", null, 1)], ["a", "n"]);
	assert.equal(cambios.has("a"), false); // ya tenía 10
	assert.equal(cambios.get("n"), 20);
});

test("precio mezcla ARS y USD con cotización; sin precio al final", () => {
	const l = [p("usd100", 1, 100), p("ars200k", 2, 200000, "ARS"), p("consultar", 3, null), p("usd50", 4, 50)];
	assert.deepEqual(ordenar(l, "price", 1000).map((x) => x.id), ["usd50", "usd100", "ars200k", "consultar"]);
	assert.deepEqual(ordenar(l, "price-desc", 1000).map((x) => x.id), ["ars200k", "usd100", "usd50", "consultar"]);
});
