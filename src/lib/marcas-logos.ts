/**
 * Logo de cada marca. Los de src/assets/marcas están emparejados (mismo lienzo 320×150, fondo blanco);
 * una marca nueva sin versión emparejada usa el original que vino de WordPress, si hay.
 */
import originales from "../data/marcas-logos.json";

const emparejados = import.meta.glob<{ default: ImageMetadata }>("../assets/marcas/*.webp", { eager: true });

export function logoDeMarca(slug: string): string | undefined {
	return emparejados[`../assets/marcas/${slug}.webp`]?.default.src ?? (originales as Record<string, string>)[slug];
}
