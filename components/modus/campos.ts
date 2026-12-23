/**
 * O valor na hora de enviar vem do próprio campo: o Modus avisa a mudança com
 * um pequeno atraso, e quem digita e aperta Enter perderia as últimas letras.
 */
export const lerCampo = (id: string) => (document.getElementById(id) as HTMLInputElement | HTMLSelectElement).value;

export const valorDe = (e: CustomEvent<InputEvent>) => (e.detail.target as HTMLInputElement | HTMLSelectElement).value;
