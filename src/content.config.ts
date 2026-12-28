import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// Every visible text exists in both languages: a missing translation fails the build.
const localized = z.object({ fr: z.string().min(1), en: z.string().min(1) });

const profile = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/profile' }),
  schema: z.object({
    firstName: z.string(),
    lastName: z.string(),
    role: localized,
    shortRole: localized,
    status: localized,
    summary: localized,
    email: z.string().email(),
    linkedin: z.string().url(),
    github: z.string().url(),
    siteRepo: z.string().url(),
    spokenLanguages: z.array(localized),
    marquee: z.array(localized)
  })
});

const education = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/education' }),
  schema: z.object({
    order: z.number(),
    years: z.string(),
    school: localized,
    degree: localized,
    city: z.string()
  })
});

const experiences = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/experiences' }),
  schema: z.object({
    order: z.number(),
    year: z.number(),
    period: localized,
    company: z.string(),
    post: localized,
    place: z.string(),
    bullets: z.array(localized).min(1),
    stack: z.array(z.string()),
    project: z.string().optional()
  })
});

const skills = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/skills' }),
  schema: z.object({
    order: z.number(),
    position: z.enum(['tl', 'tc', 'tr', 'ml', 'mr', 'bl', 'bc', 'br']),
    name: localized,
    items: z.array(z.object({ name: z.string(), logo: z.string() })).min(1)
  })
});

const certifications = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/certifications' }),
  schema: z.object({
    order: z.number(),
    name: localized,
    issuer: z.string(),
    partner: z.string().optional(),
    date: localized.optional(),
    skills: z.array(z.string()),
    verifyUrl: z.string().url()
  })
});

// One folder per project: project.json for the facts, fr.md / en.md for the description.
const projects = defineCollection({
  loader: glob({ pattern: '*/project.json', base: './src/projects', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: ({ image }) => z.object({
    order: z.number(),
    published: z.boolean(),
    featured: z.boolean().default(false),
    type: z.enum(['stage', 'personnel', 'academique']),
    company: z.string().optional(),
    pair: z.boolean().default(false),
    period: localized,
    title: localized,
    shortTitle: localized,
    card: z.object({ title: localized, summary: localized, stack: z.array(z.string()) }).optional(),
    repo: z.string().url().nullable(),
    /** Repository of the Claude skill made from the project, if there is one. */
    skill: z.string().url().optional(),
    stack: z.array(z.string()).min(1),
    hasDemo: z.boolean().default(false),
    /** A picture of the demo, shown on the cards and the projects list. */
    thumbnail: image().optional(),
    /** The demo page: what the project is about, and the annotated screenshots shown on phones instead of the demo. */
    detail: z.object({
      problem: localized,
      does: localized,
      role: localized,
      /** The teammates of a group project, each shown under "My role" with a GitHub button and, when given, a mail button. */
      teammates: z.array(z.object({ name: z.string(), url: z.string().url(), email: z.string().email().optional() })).default([]),
      gallery: z.array(z.object({ image: image(), title: localized, text: localized })).min(1)
    }).optional()
  }).refine(p => !p.hasDemo || p.detail, { message: 'A project with a demo needs its "detail" block' })
});

const localizedList = z.object({ fr: z.array(z.string()), en: z.array(z.string()) });

// The architecture page of a project with a demo: architecture.json next to project.json.
const architectures = defineCollection({
  loader: glob({ pattern: '*/architecture.json', base: './src/projects', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: z.object({
    overview: z.object({
      width: z.number(),
      height: z.number(),
      nodeHeight: z.number().default(100),
      nodeWidth: z.number().default(200),
      nodes: z.array(z.object({ id: z.string(), x: z.number(), y: z.number(), logo: z.string(), title: localized, subtitle: localized,
        /** part of my own work, on a project built with others */
        mine: z.boolean().default(false) })),
      /** a dashed frame around nodes that live in the same place (the tables of one database) */
      group: z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number(), logo: z.string(), label: localized }).optional(),
      /** legend for the highlighted nodes */
      mineLabel: localized.optional(),
      /** replaces the generic caption under the overview */
      caption: localized.optional(),
      wires: z.array(z.object({
        from: z.string(), to: z.string(), path: z.string(),
        label: localized, labelX: z.number(), labelY: z.number(), once: z.boolean().default(false)
      }))
    }),
    stack: z.array(z.object({ name: localized, items: z.array(z.object({ name: z.string(), logo: z.string(), note: localized.optional() })) })),
    diagrams: z.array(z.object({ id: z.string(), title: localized, caption: localized })),
    choices: z.array(z.object({ title: localized, why: localized, alternative: localized, tradeoff: localized })),
    limits: localizedList,
    next: localizedList,
    /** Where the project comes from, when it follows a tutorial or a published problem. */
    credits: localizedList.optional()
  })
});

const projectTexts = defineCollection({
  loader: glob({ pattern: '*/{fr,en}.md', base: './src/projects' }),
  schema: z.object({})
});

export const collections = { profile, education, experiences, skills, certifications, projects, projectTexts, architectures };
