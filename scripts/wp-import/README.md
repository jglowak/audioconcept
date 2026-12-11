# Importación desde WordPress / WooCommerce

1. `python3 -I scripts/wp-import/extraer.py export.xml /tmp/datos.json`
2. `node scripts/wp-import/armar-seed.mjs /tmp/datos.json /tmp/seed-completo.json`
   (también regenera `src/data/marcas-logos.json`)
3. Con `npm run dev` corriendo y el setup local hecho:
   `npx emdash seed /tmp/seed-completo.json -d .wrangler/state/v3/d1/miniflare-D1DatabaseObject/<db>.sqlite --skip-media --on-conflict update`
4. `npx emdash site export --url http://localhost:4321 --output audioconcept.emdash`
5. Producción (sitio vacío): `npx emdash site import audioconcept.emdash --url <sitio> --analyze` y luego `--plan sha256:… --confirm`.

Las imágenes quedan como referencias externas a `https://audioconcept.com.ar/wp-content/uploads/…`; se migran a R2 manteniendo la misma ruta.
La exportación XML no se versiona (tiene emails de usuarios).
