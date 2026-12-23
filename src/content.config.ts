import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";

const projects = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "./src/content/projects" }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string(),
    description: z.string(),
    // Caption of the picture from src/lib/art.ts
    figure: z.string(),
    year: z.number(),
    inProgress: z.boolean().optional(),
    // replaces the default status line, e.g. "Suspended, 2026"
    status: z.string().optional(),
    tags: z.array(z.string()),
    links: z.array(z.object({ label: z.string(), href: z.url() })),
    featured: z.boolean(),
    order: z.number(),
  }),
});

export const collections = { projects };