/** Interacciones de la tienda: menú, buscador, solapas, galería, vista rápida, deseos y comparar. */
import { alternarEnLista, leerLista, type NombreLista } from "../lib/listas";

const $ = <T extends HTMLElement>(sel: string, raiz: Document | Element = document) => raiz.querySelector<T>(sel);
const $$ = <T extends HTMLElement>(sel: string, raiz: Document | Element = document) => [...raiz.querySelectorAll<T>(sel)];

// — Deseos y comparar: se guardan en el navegador del visitante —
const clave = (n: NombreLista) => `audioconcept:${n}`;
const enMemoria: Partial<Record<NombreLista, string>> = {};
function leer(n: NombreLista) {
	try {
		return leerLista(localStorage.getItem(clave(n)));
	} catch {
		return leerLista(enMemoria[n] ?? null); // navegador con el almacenamiento bloqueado
	}
}
function guardar(n: NombreLista, lista: string[]) {
	enMemoria[n] = JSON.stringify(lista);
	try {
		localStorage.setItem(clave(n), enMemoria[n]);
	} catch {
		/* queda en memoria */
	}
}
function pintarListas(raiz: Document | Element = document) {
	for (const n of ["deseos", "comparar"] as const) {
		const lista = leer(n);
		for (const el of $$(`[data-cuenta="${n}"]`)) el.textContent = String(lista.length);
		for (const b of $$(`[data-lista="${n}"]`, raiz)) b.setAttribute("aria-pressed", String(lista.includes(b.dataset.slug!)));
	}
}

const pagina = $("[data-lista-pagina]");
async function cargarPagina() {
	if (!pagina) return;
	const n = pagina.dataset.listaPagina as NombreLista;
	const lista = leer(n);
	const vacia = () => pagina.replaceChildren($<HTMLTemplateElement>("#lista-vacia")!.content.cloneNode(true));
	if (!lista.length) return vacia();
	try {
		const r = await fetch(`/parciales/productos/?vista=${n}&p=${lista.map(encodeURIComponent).join(",")}`);
		if (!r.ok) throw new Error(String(r.status));
		pagina.innerHTML = await r.text();
		if (!pagina.childElementCount) vacia();
		pintarListas(pagina);
	} catch {
		pagina.textContent = "No pudimos cargar la lista. Probá de nuevo en un momento.";
	}
}

// — Galería —
function irAFoto(galeria: HTMLElement, i: number) {
	const fotos = $(".fotos", galeria)!;
	fotos.scrollTo({ left: fotos.clientWidth * i });
}
function marcarFoto(fotos: HTMLElement) {
	const i = Math.round(fotos.scrollLeft / fotos.clientWidth);
	for (const m of $$("[data-foto]", fotos.parentElement!)) {
		if (Number(m.dataset.foto) === i) m.setAttribute("aria-current", "true");
		else m.removeAttribute("aria-current");
	}
}
document.addEventListener(
	"scroll",
	(e) => {
		if (e.target instanceof HTMLElement && e.target.matches(".fotos")) marcarFoto(e.target);
	},
	{ capture: true, passive: true },
);

// — Vista rápida: la ficha del producto dentro de un diálogo —
const vista = $<HTMLDialogElement>("#vista-rapida")!;
async function vistaRapida(url: string) {
	const contenido = $("[data-contenido]", vista)!;
	contenido.innerHTML = "<p>Cargando…</p>";
	vista.showModal();
	try {
		const r = await fetch(url);
		const ficha = new DOMParser().parseFromString(await r.text(), "text/html").querySelector("[data-ficha]");
		if (!r.ok || !ficha) throw new Error(String(r.status));
		const titulo = ficha.querySelector("h1");
		if (titulo) {
			const h2 = document.createElement("h2");
			h2.innerHTML = titulo.innerHTML;
			titulo.replaceWith(h2);
		}
		const mas = document.createElement("a");
		mas.href = url;
		mas.className = "boton oscuro";
		mas.textContent = "Ver ficha completa";
		ficha.querySelector(".datos")?.insertAdjacentElement("beforeend", mas);
		contenido.replaceChildren(document.adoptNode(ficha));
		pintarListas(contenido);
	} catch {
		location.href = url;
	}
}

function elegirSolapa(solapa: HTMLElement) {
	for (const s of $$('[role="tab"]', solapa.parentElement!)) {
		const elegida = s === solapa;
		s.setAttribute("aria-selected", String(elegida));
		s.tabIndex = elegida ? 0 : -1;
		document.getElementById(s.getAttribute("aria-controls")!)!.hidden = !elegida;
	}
}

document.addEventListener("click", (e) => {
	const t = e.target as HTMLElement;
	if (t instanceof HTMLDialogElement) return t.close(); // clic en el fondo
	const consultar = t.closest<HTMLElement>("[data-consultar]");
	const dialogo = consultar && $<HTMLDialogElement>(".dialogo-consulta", consultar.closest("[data-ficha]")!);
	if (dialogo) {
		e.preventDefault(); // sin JavaScript el enlace abre el correo
		return dialogo.showModal();
	}
	const b = t.closest<HTMLElement>("button");
	if (!b) return;
	if (b.dataset.lista) {
		const n = b.dataset.lista as NombreLista;
		guardar(n, alternarEnLista(leer(n), b.dataset.slug!, n));
		pintarListas();
		if (pagina?.dataset.listaPagina === n) cargarPagina();
	} else if (b.dataset.vistaRapida) vistaRapida(b.dataset.vistaRapida);
	else if ("cerrar" in b.dataset) b.closest("dialog")?.close();
	else if (b.dataset.foto) irAFoto(b.closest<HTMLElement>("[data-galeria]")!, Number(b.dataset.foto));
	else if ("ampliar" in b.dataset) {
		const grande = $<HTMLDialogElement>("#foto-grande")!;
		const origen = $<HTMLImageElement>("img", b)!;
		const img = $<HTMLImageElement>("img", grande)!;
		img.src = origen.currentSrc || origen.src;
		img.alt = origen.alt;
		grande.showModal();
	} else if (b.dataset.abrir) {
		const panel = document.getElementById(b.dataset.abrir)!;
		const abierto = b.getAttribute("aria-expanded") !== "true";
		b.setAttribute("aria-expanded", String(abierto));
		if (panel.id === "buscador") {
			panel.hidden = !abierto;
			if (abierto) $("input", panel)?.focus();
		} else panel.classList.toggle("abierto", abierto);
	} else if ("verMarcas" in b.dataset) {
		$("#grilla-marcas")!.classList.remove("plegada");
		b.remove();
	} else if (b.getAttribute("role") === "tab") elegirSolapa(b);
});
document.addEventListener("keydown", (e) => {
	const t = e.target as HTMLElement;
	if (t.getAttribute("role") !== "tab" || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
	const solapas = $$('[role="tab"]', t.parentElement!);
	const otra = solapas[(solapas.indexOf(t) + (e.key === "ArrowRight" ? 1 : -1) + solapas.length) % solapas.length]!;
	elegirSolapa(otra);
	otra.focus();
});

// — Formularios de consulta —
function marcarErrores(form: HTMLFormElement, errores: Record<string, string>) {
	for (const aviso of $$(".error", form)) aviso.textContent = "";
	let primero: HTMLElement | undefined;
	for (const campo of $$<HTMLInputElement>("[aria-describedby]", form)) {
		const error = errores[campo.name];
		campo.setAttribute("aria-invalid", String(Boolean(error)));
		if (!error) continue;
		campo.parentElement!.querySelector(".error")!.textContent = error;
		primero ??= campo;
	}
	primero?.focus();
}
document.addEventListener("submit", async (e) => {
	const form = e.target as HTMLFormElement;
	if (!("consulta" in form.dataset)) return;
	e.preventDefault();
	const estado = $(".estado", form)!;
	const boton = $<HTMLButtonElement>('[type="submit"]', form)!;
	estado.textContent = "Enviando…";
	boton.disabled = true;
	try {
		const r = await fetch(form.action, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(Object.fromEntries(new FormData(form))),
		});
		const { data, error } = (await r.json()) as {
			data?: { enviada: boolean; errores?: Record<string, string> };
			error?: { message: string };
		};
		marcarErrores(form, data?.errores ?? {});
		if (data?.enviada) {
			form.reset();
			estado.textContent = "¡Gracias! Recibimos tu consulta y te vamos a responder a la brevedad.";
		} else if (r.status === 429) estado.textContent = error!.message;
		else if (data?.errores) estado.textContent = "Revisá los datos marcados.";
		else throw new Error(String(r.status));
	} catch {
		estado.textContent = "No pudimos enviar la consulta. Probá de nuevo o escribinos por WhatsApp.";
	}
	boton.disabled = false;
});
window.addEventListener("storage", () => pintarListas());

pintarListas();
cargarPagina();
