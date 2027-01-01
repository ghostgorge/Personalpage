import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// 后台会把没填的项存成空值，这里统一当作“没填”。
const blank = (v: unknown) => (v === '' || v === null ? undefined : v);
const text = z.preprocess(blank, z.coerce.string().optional());
const list = <T extends z.ZodTypeAny>(item: T) => z.preprocess((v) => v ?? [], z.array(item));

const works = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/works' }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string(),
    categories: list(z.string()),
    date: z.coerce.date(),
    featured: z.preprocess((v) => v ?? false, z.boolean()),
    order: z.preprocess((v) => blank(v) ?? 100, z.coerce.number()),
    draft: z.preprocess((v) => v ?? false, z.boolean()),
    cover: text,
    gallery: list(z.object({ image: text, alt: text })),
    links: list(z.object({ label: z.string(), url: z.url() })),
    repos: list(z.url()),
    downloads: list(
      z.object({ system: z.string(), version: text, size: text, url: z.url(), note: text }),
    ),
    posts: list(z.object({ title: z.string(), url: z.url() })),
    notice: text,
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/pages' }),
  schema: z.object({ title: z.string() }),
});

export const collections = { works, pages };
