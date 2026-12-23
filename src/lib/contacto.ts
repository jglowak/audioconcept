/** Datos de contacto que se repiten en el pie, la barra del celular y la ficha de producto. */
export const EMAIL = "info@audioconcept.com.ar";
export const TELEFONO = "11-2627-4590";
export const WHATSAPP = "5491126274590";

export const REDES = [
	{ icono: "facebook", nombre: "Facebook", url: "https://www.facebook.com/audioconcept.ar" },
	{ icono: "instagram", nombre: "Instagram", url: "https://www.instagram.com/audioconceptar" },
	{ icono: "whatsapp", nombre: "WhatsApp", url: `https://wa.me/${WHATSAPP}` },
	{ icono: "telegram", nombre: "Telegram", url: "https://t.me/audioconcept_ar" },
] as const;

export const urlWhatsApp = (texto: string) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`;
