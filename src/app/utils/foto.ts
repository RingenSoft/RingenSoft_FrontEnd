const LADO_MAXIMO = 1280;

/**
 * Reduce la foto antes de enviarla: las del celular pesan más de lo que acepta el servidor.
 * Al volver a dibujarla también se pierde la ubicación GPS que guarda la cámara.
 */
export async function reducirFoto(archivo: File): Promise<File> {
  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  const ctx = lienzo.getContext('2d')!;
  ctx.fillStyle = '#fff'; // el JPEG no tiene transparencia
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();
  const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.82));
  if (!blob) throw new Error('No se pudo procesar la foto');
  return new File([blob], 'foto.jpg', { type: 'image/jpeg' });
}
