/** Página de admin "Consultas": bandeja con lo que escriben los visitantes. */

import type { PluginAdminExports } from "emdash";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";
import * as React from "react";

import type { Consulta } from "./consulta.ts";

const API = "/_emdash/api/plugins/consultas";
type Fila = Omit<Consulta, "ip"> & { id: string };
interface Datos {
	consultas: Fila[];
	cursor?: string;
	correoListo: boolean;
}

const fecha = new Intl.DateTimeFormat("es-AR", {
	dateStyle: "short",
	timeStyle: "short",
	timeZone: "America/Argentina/Buenos_Aires",
});

function ConsultasPage() {
	const [filas, setFilas] = React.useState<Fila[] | null>(null);
	const [cursor, setCursor] = React.useState<string>();
	const [correoListo, setCorreoListo] = React.useState(true);
	const [error, setError] = React.useState<string | null>(null);

	const cargar = async (desde?: string) => {
		try {
			const res = await apiFetch(`${API}/lista${desde ? `?cursor=${encodeURIComponent(desde)}` : ""}`);
			const d = await parseApiResponse<Datos>(res, "No se pudieron cargar las consultas");
			setFilas((f) => (desde ? [...(f ?? []), ...d.consultas] : d.consultas));
			setCursor(d.cursor);
			setCorreoListo(d.correoListo);
		} catch (e) {
			setError(e instanceof Error ? e.message : String(e));
		}
	};
	React.useEffect(() => void cargar(), []);

	const accion = async (ruta: string, cuerpo: { id: string; leida?: boolean }, aplicar: (f: Fila[]) => Fila[]) => {
		setError(null);
		try {
			const res = await apiFetch(`${API}/${ruta}`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(cuerpo),
			});
			await parseApiResponse(res, "No se pudo guardar el cambio");
			setFilas((f) => aplicar(f ?? []));
		} catch (e) {
			setError(e instanceof Error ? e.message : String(e));
		}
	};

	return (
		<div className="space-y-4 p-4">
			<div>
				<h1 className="text-2xl font-semibold">Consultas</h1>
				<p className="text-sm text-kumo-subtle">Lo que escriben los visitantes desde Contacto y desde cada producto.</p>
			</div>
			{!correoListo && (
				<p className="rounded border px-3 py-2 text-sm">
					El aviso por correo todavía no está configurado (Settings → Email). Las consultas se guardan acá igual.
				</p>
			)}
			{error && <p role="alert" className="text-sm">{error}</p>}
			{!filas && !error && <p className="text-sm">Cargando…</p>}
			{filas?.length === 0 && <p className="text-sm">Todavía no hay consultas.</p>}
			<ul className="divide-y rounded border">
				{filas?.map((c) => (
					<li key={c.id} className="space-y-2 px-4 py-3">
						<div className="flex flex-wrap items-baseline gap-x-3">
							<strong className={c.leida ? "font-normal" : "font-semibold"}>
								{!c.leida && "● "}
								{c.nombre}
							</strong>
							<span className="text-xs text-kumo-subtle">{fecha.format(new Date(c.creada))}</span>
							{c.correo === "fallo" && <span className="text-xs">No se pudo avisar por correo</span>}
						</div>
						{c.producto && (
							<p className="text-sm">
								Producto:{" "}
								{c.pagina ? <a href={c.pagina} target="_blank" rel="noreferrer" className="underline">{c.producto}</a> : c.producto}
							</p>
						)}
						<p className="text-sm">
							{c.email}
							{c.telefono && ` · ${c.telefono}`}
						</p>
						{c.mensaje && <p className="whitespace-pre-wrap text-sm">{c.mensaje}</p>}
						<div className="flex flex-wrap gap-4 text-sm">
							<a
								className="underline"
								href={`mailto:${c.email}?subject=${encodeURIComponent(c.producto ? `Consulta por ${c.producto}` : "Tu consulta en Audioconcept")}`}
							>
								Responder
							</a>
							<button
								type="button"
								className="underline"
								onClick={() =>
									accion("leida", { id: c.id, leida: !c.leida }, (f) => f.map((x) => (x.id === c.id ? { ...x, leida: !c.leida } : x)))
								}
							>
								{c.leida ? "Marcar como no leída" : "Marcar como leída"}
							</button>
							<button
								type="button"
								className="underline"
								onClick={() => {
									if (confirm(`¿Borrar la consulta de ${c.nombre}?`)) void accion("borrar", { id: c.id }, (f) => f.filter((x) => x.id !== c.id));
								}}
							>
								Borrar
							</button>
						</div>
					</li>
				))}
			</ul>
			{cursor && (
				<button type="button" className="rounded border px-4 py-1.5 text-sm" onClick={() => cargar(cursor)}>
					Ver más
				</button>
			)}
		</div>
	);
}

export const pages: PluginAdminExports["pages"] = {
	"/": ConsultasPage,
};
