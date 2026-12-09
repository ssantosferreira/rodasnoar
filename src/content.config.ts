import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const aventuras = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/aventuras' }),
  schema: () =>
    z.object({
      titulo: z.string(),
      data: z.coerce.date(),
      partida: z.string().optional(),
      chegada: z.string().optional(),
      // Guardadas como texto e resolvidas em src/lib/fotos.ts, para uma foto
      // movida ou apagada não fazer falhar a construção do site.
      capa: z.string().nullish(),
      // O editor pode gravar a lista de fotos dentro de outra lista: achatamos.
      fotos: z.preprocess(
        (v) => (Array.isArray(v) ? v.flat(Infinity).filter(Boolean) : v ?? []),
        z.array(z.string()),
      ),
      gpx: z.string().optional(),
      videos: z.preprocess((v) => (Array.isArray(v) ? v.flat(Infinity).filter(Boolean) : v ?? []), z.array(z.string())),
      ciclistas: z.array(z.string()).default([]),
      etiquetas: z.array(z.string()).default([]),
    }),
});

export const collections = { aventuras };
