import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const events = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/events' }),
  schema: z
    .object({
      title: z.string(),
      eventDate: z.coerce.date().optional(),
      time: z.string().optional(), // weekly events: write the schedule here
      location: z.string().default('At the church'),
      isWeeklyEvent: z.boolean().default(false),
      isActive: z.boolean().default(false), // off during breaks
    })
    .refine((e) => e.isWeeklyEvent || e.eventDate, {
      message: 'eventDate is required unless isWeeklyEvent is true',
      path: ['eventDate'],
    }),
});

const newsletter = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/newsletter' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    summary: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { events, newsletter };
