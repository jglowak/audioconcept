import assert from "node:assert/strict";
import { test } from "node:test";
import { armarCorreo, validarConsulta } from "../plugins/consultas/src/consulta.ts";

const base = { nombre: "Ana", email: "ana@example.com", telefono: "11 5555-1234" };

test("contacto exige nombre, correo y teléfono; en un producto el teléfono no hace falta", () => {
	const vacia = validarConsulta({});
	assert.deepEqual(!vacia.ok && Object.keys(vacia.errores), ["nombre", "email", "telefono"]);
	assert.equal(validarConsulta(base).ok, true);
	assert.equal(validarConsulta({ ...base, telefono: "", producto: "QUAD 3" }).ok, true);
	assert.equal(validarConsulta(null).ok, false);
});

test("rechaza correos con más de un destinatario o nombres adentro", () => {
	for (const email of ["a@b.com,c@d.com", '"X"<a@b.com>', "a@b", "a b@c.com"]) assert.equal(validarConsulta({ ...base, email }).ok, false, email);
});

test("los saltos de línea no llegan al asunto y la página tiene que ser del sitio", () => {
	const r = validarConsulta({ ...base, producto: "QUAD\r\nBcc: x@y.com", pagina: "//malo.com/", mensaje: "uno\ndos" });
	assert.ok(r.ok);
	assert.equal(r.datos.pagina, "");
	const c = armarCorreo(r.datos, "https://audioconcept.com.ar");
	assert.equal(c.subject, "Consulta por QUAD Bcc: x@y.com");
	assert.match(c.text, /uno\ndos/);
});

test("el correo enlaza al producto consultado", () => {
	const r = validarConsulta({ ...base, producto: "QUAD 3", pagina: "/producto/quad-3/" });
	assert.ok(r.ok);
	assert.match(armarCorreo(r.datos, "https://audioconcept.com.ar").text, /https:\/\/audioconcept\.com\.ar\/producto\/quad-3\//);
});
