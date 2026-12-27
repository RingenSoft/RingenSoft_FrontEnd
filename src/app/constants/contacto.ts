/**
 * Datos públicos de contacto del negocio. El que quede vacío no se muestra en la página.
 * WhatsApp: solo dígitos y con código de país, por ejemplo '51999888777'.
 */
export const CONTACTO: { whatsapp: string; correo: string } = {
  whatsapp: '',
  correo: '',
};

/** Enlace que abre un chat de WhatsApp; a un celular peruano sin código le pone el 51. */
export function enlaceWhatsapp(telefono: string, texto = ''): string {
  const digitos = telefono.replace(/\D/g, '');
  const numero = digitos.length === 9 ? `51${digitos}` : digitos;
  return `https://wa.me/${numero}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`;
}
