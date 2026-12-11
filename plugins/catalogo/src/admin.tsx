/**
 * Página de admin "Orden del catálogo": lista los productos y permite
 * reordenarlos arrastrando (o con los botones subir/bajar).
 * Con una marca seleccionada, solo se reordenan los productos de esa marca
 * dentro de los lugares que ya ocupan; el resto del catálogo no se mueve.
 */

import type { PluginAdminExports } from "emdash";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";
import * as React from "react";

const API = "/_emdash/api/plugins/catalogo";

interface ProductoAdmin {
	id: string;
	titulo: string;
	slug: string | null;
	estado: string;
	orden: number | null;
	imagen: string | null;
	marcas: string[];
}

interface Datos {
	productos: ProductoAdmin[];
	marcas: { slug: string; label: string }[];
}

function OrdenPage() {
	const [datos, setDatos] = React.useState<Datos | null>(null);
	const [lista, setLista] = React.useState<ProductoAdmin[]>([]);
	const [marca, setMarca] = React.useState("");
	const [busqueda, setBusqueda] = React.useState("");
	const [arrastrando, setArrastrando] = React.useState<number | null>(null);
	const [sucio, setSucio] = React.useState(false);
	const [mensaje, setMensaje] = React.useState<string | null>(null);
	const [guardando, setGuardando] = React.useState(false);

	const cargar = React.useCallback(async () => {
		const res = await apiFetch(`${API}/productos`);
		const d = await parseApiResponse<Datos>(res, "No se pudieron cargar los productos");
		setDatos(d);
		setSucio(false);
	}, []);

	React.useEffect(() => {
		cargar().catch((e: unknown) => setMensaje(String(e)));
	}, [cargar]);

	React.useEffect(() => {
		if (!datos) return;
		setLista(marca ? datos.productos.filter((p) => p.marcas.includes(marca)) : datos.productos);
		setSucio(false);
	}, [datos, marca]);

	const mover = (desde: number, hasta: number) => {
		if (hasta < 0 || hasta >= lista.length || desde === hasta) return;
		const nueva = [...lista];
		const [item] = nueva.splice(desde, 1);
		nueva.splice(hasta, 0, item!);
		setLista(nueva);
		setSucio(true);
		setMensaje(null);
	};

	const guardar = async () => {
		setGuardando(true);
		setMensaje(null);
		try {
			const res = await apiFetch(`${API}/guardar`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ ids: lista.map((p) => p.id) }),
			});
			const r = await parseApiResponse<{ actualizados: number }>(res, "No se pudo guardar");
			setMensaje(`Orden guardado (${r.actualizados} productos actualizados).`);
			await cargar();
		} catch (e) {
			setMensaje(e instanceof Error ? e.message : String(e));
		} finally {
			setGuardando(false);
		}
	};

	if (!datos) return <p className="p-4">{mensaje ?? "Cargando productos…"}</p>;

	const q = busqueda.trim().toLowerCase();

	return (
		<div className="space-y-4 p-4">
			<div>
				<h1 className="text-2xl font-semibold">Orden del catálogo</h1>
				<p className="text-sm text-kumo-subtle">
					Arrastrá los productos para definir el orden por defecto en “Productos”, los destacados de
					la home y las páginas de marca. Elegí una marca para ordenar solo sus productos.
				</p>
			</div>

			<div className="flex flex-wrap items-center gap-3">
				<label className="text-sm">
					Marca:{" "}
					<select
						value={marca}
						onChange={(e) => {
							if (sucio && !confirm("Hay cambios sin guardar. ¿Descartarlos?")) return;
							setMarca(e.target.value);
						}}
						className="rounded border px-2 py-1"
					>
						<option value="">Todo el catálogo</option>
						{datos.marcas.map((m) => (
							<option key={m.slug} value={m.slug}>
								{m.label}
							</option>
						))}
					</select>
				</label>
				<input
					type="search"
					placeholder="Resaltar producto…"
					value={busqueda}
					onChange={(e) => setBusqueda(e.target.value)}
					className="rounded border px-2 py-1 text-sm"
				/>
				<button
					type="button"
					onClick={guardar}
					disabled={!sucio || guardando}
					className="rounded bg-blue-600 px-4 py-1.5 text-sm font-medium text-white disabled:opacity-40"
				>
					{guardando ? "Guardando…" : "Guardar orden"}
				</button>
				{mensaje && <span className="text-sm">{mensaje}</span>}
			</div>

			<ol className="divide-y rounded border">
				{lista.map((p, i) => {
					const match = q && p.titulo.toLowerCase().includes(q);
					return (
						<li
							key={p.id}
							draggable
							onDragStart={() => setArrastrando(i)}
							onDragOver={(e) => e.preventDefault()}
							onDrop={() => {
								if (arrastrando !== null) mover(arrastrando, i);
								setArrastrando(null);
							}}
							onDragEnd={() => setArrastrando(null)}
							className={`flex cursor-grab items-center gap-3 px-3 py-2 ${
								arrastrando === i ? "opacity-40" : ""
							} ${match ? "bg-yellow-100 dark:bg-yellow-900/30" : ""}`}
						>
							<span className="w-8 text-right text-xs tabular-nums text-kumo-subtle">{i + 1}</span>
							<span aria-hidden className="select-none text-kumo-subtle">
								⠿
							</span>
							{p.imagen ? (
								<img src={p.imagen} alt="" className="h-10 w-10 rounded object-cover" />
							) : (
								<span className="h-10 w-10 rounded bg-kumo-tint" />
							)}
							<span className="flex-1">
								{p.titulo}
								{p.estado !== "published" && (
									<span className="ms-2 text-xs text-kumo-subtle">({p.estado})</span>
								)}
							</span>
							<button
								type="button"
								aria-label="Subir"
								onClick={() => mover(i, i - 1)}
								className="px-2 text-sm"
							>
								↑
							</button>
							<button
								type="button"
								aria-label="Bajar"
								onClick={() => mover(i, i + 1)}
								className="px-2 text-sm"
							>
								↓
							</button>
							<button
								type="button"
								aria-label="Mandar arriba de todo"
								onClick={() => mover(i, 0)}
								className="px-2 text-xs"
							>
								⤒
							</button>
						</li>
					);
				})}
			</ol>
			{lista.length === 0 && <p className="text-sm">No hay productos.</p>}
		</div>
	);
}

export const pages: PluginAdminExports["pages"] = {
	"/orden": OrdenPage,
};
