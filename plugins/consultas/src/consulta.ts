/** Validación de lo que manda el visitante y armado del correo de aviso. */

export interface DatosConsulta {
	nombre: string;
	email: string;
	telefono: string;
	mensaje: string;
	/** Nombre y ruta del producto consultado; vacíos en el formulario de contacto. */
	producto: string;
	pagina: string;
}

export interface Consulta extends DatosConsulta {
	creada: string;
	leida: boolean;
	ip: string | null;
	/** Resultado del aviso por correo. "pendiente" si el envío no llegó a terminar. */
	correo: "pendiente" | "enviado" | "fallo" | "sin_configurar";
}

const MAXIMOS: Record<keyof DatosConsulta, number> = {
	nombre: 400,
	email: 254,
	telefono: 60,
	mensaje: 2000,
	producto: 300,
	pagina: 300,
};
const EMAIL = /^[^\s@<>",;:()[\]\\]+@[^\s@<>",;:()[\]\\]+\.[^\s@<>",;:()[\]\\]+$/;

export type Resultado = { ok: true; datos: DatosConsulta } | { ok: false; errores: Partial<Record<keyof DatosConsulta, string>> };

export function validarConsulta(entrada: unknown): Resultado {
	const e = (typeof entrada === "object" && entrada !== null ? entrada : {}) as Record<string, unknown>;
	const datos = {} as DatosConsulta;
	const errores: Partial<Record<keyof DatosConsulta, string>> = {};
	for (const campo of Object.keys(MAXIMOS) as (keyof DatosConsulta)[]) {
		const crudo = typeof e[campo] === "string" ? (e[campo] as string).trim() : "";
		// Solo el mensaje puede tener varias líneas: el resto termina en el asunto o en una línea del correo.
		datos[campo] = campo === "mensaje" ? crudo : crudo.replace(/\s+/g, " ");
		if (datos[campo].length > MAXIMOS[campo]) errores[campo] = `Máximo ${MAXIMOS[campo]} caracteres.`;
	}
	if (!datos.nombre) errores.nombre = "Escribí tu nombre.";
	if (!EMAIL.test(datos.email)) errores.email = "Escribí un correo válido.";
	if (!datos.producto && !/\d.*\d.*\d.*\d.*\d.*\d/.test(datos.telefono)) errores.telefono = "Escribí tu teléfono.";
	if (!/^\/[^/\\]/.test(datos.pagina)) datos.pagina = "";
	return Object.keys(errores).length > 0 ? { ok: false, errores } : { ok: true, datos };
}

export function armarCorreo(d: DatosConsulta, sitio: string) {
	const datos = [
		d.producto && `Producto: ${d.producto}`,
		d.producto && d.pagina && new URL(d.pagina, sitio).href,
		`Nombre: ${d.nombre}`,
		`Correo: ${d.email}`,
		d.telefono && `Teléfono: ${d.telefono}`,
	].filter(Boolean);
	return {
		subject: d.producto ? `Consulta por ${d.producto}` : `Consulta de ${d.nombre}`,
		text: `${datos.join("\n")}\n\n${d.mensaje || "(sin mensaje)"}\n`,
	};
}
