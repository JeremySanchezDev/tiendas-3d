/** Copia un texto y dice si pudo. Fuera de una página segura (en casa, `http` por el wifi) no existe el portapapeles moderno: queda la orden de antes, que copia lo seleccionado. */
export async function copiarTexto(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return comoAntes(texto);
  }
}
function comoAntes(texto: string): boolean {
  const foco = document.activeElement as HTMLElement | null,
    campo = document.createElement("textarea");
  campo.value = texto;
  campo.readOnly = true;
  campo.style.cssText = "position: fixed; inset-block-start: 0; opacity: 0";
  // con una ventana abierta, lo que está fuera de ella no se puede seleccionar
  (document.querySelector("dialog[open]") ?? document.body).append(campo);
  campo.focus({ preventScroll: true });
  campo.setSelectionRange(0, texto.length);
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    campo.remove();
    foco?.focus({ preventScroll: true });
  }
}
