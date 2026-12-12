// Copia imágenes de wp-content/uploads del sitio viejo al bucket R2, misma ruta.
// Uso: CLOUDFLARE_API_TOKEN=… node scripts/wp-import/subir-imagenes-r2.mjs urls.txt [hechas.txt]
// urls.txt: una URL absoluta por línea. hechas.txt guarda las ya subidas (permite reanudar).
import { readFileSync, appendFileSync, existsSync } from "node:fs";

const ACCOUNT = process.env.CF_ACCOUNT_ID ?? "196814e47e905d4b04bce3413f6c95fb";
const BUCKET = process.env.R2_BUCKET ?? "audioconcept-media";
const TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const [urlsFile, doneFile = "imagenes-hechas.txt"] = process.argv.slice(2);
if (!TOKEN || !urlsFile) throw new Error("Faltan CLOUDFLARE_API_TOKEN o urls.txt");

const done = new Set(existsSync(doneFile) ? readFileSync(doneFile, "utf8").split("\n").filter(Boolean) : []);
const urls = [...new Set(readFileSync(urlsFile, "utf8").split("\n").map((s) => s.trim()).filter(Boolean))].filter(
	(u) => !done.has(u),
);
console.error(`Pendientes: ${urls.length} (ya hechas: ${done.size})`);

const fallos = [];
let n = 0;
async function una(url) {
	const key = decodeURIComponent(new URL(url).pathname.replace(/^\//, ""));
	for (let intento = 1; intento <= 3; intento++) {
		try {
			const r = await fetch(url, { headers: { "User-Agent": "audioconcept-migracion" } });
			if (r.status === 404) throw Object.assign(new Error("404 en origen"), { final: true });
			if (!r.ok) throw new Error(`origen ${r.status}`);
			const body = Buffer.from(await r.arrayBuffer());
			const put = await fetch(
				`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/r2/buckets/${BUCKET}/objects/${key.split("/").map(encodeURIComponent).join("/")}`,
				{
					method: "PUT",
					headers: {
						Authorization: `Bearer ${TOKEN}`,
						"Content-Type": r.headers.get("content-type") ?? "application/octet-stream",
					},
					body,
				},
			);
			if (!put.ok) throw new Error(`R2 ${put.status} ${(await put.text()).slice(0, 200)}`);
			appendFileSync(doneFile, url + "\n");
			return;
		} catch (e) {
			if (e.final || intento === 3) {
				fallos.push(`${url}\t${e.message}`);
				return;
			}
			await new Promise((s) => setTimeout(s, 1000 * intento));
		}
	}
}

const cola = [...urls];
await Promise.all(
	Array.from({ length: Number(process.env.CONCURRENCIA ?? 6) }, async () => {
		while (cola.length) {
			await una(cola.shift());
			if (++n % 100 === 0) console.error(`${n}/${urls.length}`);
		}
	}),
);
console.error(`Listo. Fallos: ${fallos.length}`);
if (fallos.length) console.log(fallos.join("\n"));
