import type { ImageMetadata } from 'astro';

// Todas as fotos do repositório, encontradas durante a construção do site.
const todas = import.meta.glob<{ default: ImageMetadata }>(
  '/src/assets/fotos/**/*.{jpg,jpeg,png,webp,avif,gif,JPG,JPEG,PNG,WEBP,AVIF,GIF}',
  { eager: true },
);

const normalizar = (s: string) => s.normalize('NFC').toLowerCase();
const nomeFicheiro = (s: string) => normalizar(s.split('/').pop() ?? s);

const porCaminho = new Map<string, ImageMetadata>();
const porNome = new Map<string, ImageMetadata>();
for (const [caminho, modulo] of Object.entries(todas)) {
  porCaminho.set(normalizar(caminho.replace(/^\/src\/assets\/fotos\//, '')), modulo.default);
  porNome.set(nomeFicheiro(caminho), modulo.default);
}

/**
 * Encontra uma foto a partir do caminho gravado pelo editor
 * (ex.: "../../assets/fotos/pasta/foto.jpg"). Se a foto tiver mudado de
 * pasta, procura-a pelo nome do ficheiro. Devolve null se não existir,
 * em vez de fazer falhar a construção do site.
 */
export function encontrarFoto(caminho: string | undefined | null): ImageMetadata | null {
  if (!caminho) return null;
  let c = caminho.trim();
  try {
    c = decodeURIComponent(c);
  } catch {}
  const relativo = normalizar(c.replace(/^.*?assets\/fotos\//, ''));
  const foto = porCaminho.get(relativo) ?? porNome.get(nomeFicheiro(c)) ?? null;
  if (!foto) console.warn(`[fotos] Foto não encontrada: ${caminho}`);
  return foto;
}

export function encontrarFotos(caminhos: string[]): ImageMetadata[] {
  return caminhos.map(encontrarFoto).filter((f): f is ImageMetadata => f !== null);
}
