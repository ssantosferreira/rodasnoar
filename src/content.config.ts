import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const aventuras = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/aventuras' }),
  schema: ({ image }) =>
    z.object({
      titulo: z.string(),
      data: z.coerce.date(),
      partida: z.string().optional(),
      chegada: z.string().optional(),
      capa: image().optional(),
      fotos: z.array(image()).default([]),
      gpx: z.string().optional(),
      videos: z.array(z.string()).default([]),
      ciclistas: z.array(z.string()).default([]),
      etiquetas: z.array(z.string()).default([]),
    }),
});

export const collections = { aventuras };
