import assert from "node:assert/strict";
import { test } from "node:test";
import { alternarEnLista, leerLista } from "../src/lib/listas.ts";

test("leerLista tolera datos rotos", () => {
	assert.deepEqual(leerLista(null), []);
	assert.deepEqual(leerLista("{mal"), []);
	assert.deepEqual(leerLista('["a",3]'), ["a"]);
});

test("alternarEnLista agrega, quita y limita la comparación a 4", () => {
	assert.deepEqual(alternarEnLista(["a"], "b", "deseos"), ["a", "b"]);
	assert.deepEqual(alternarEnLista(["a", "b"], "a", "deseos"), ["b"]);
	assert.deepEqual(alternarEnLista(["a", "b", "c", "d"], "e", "comparar"), ["b", "c", "d", "e"]);
});
