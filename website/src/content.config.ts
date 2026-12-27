import { docsLoader } from "@astrojs/starlight/loaders";
import { docsSchema } from "@astrojs/starlight/schema";
import { defineCollection } from "astro:content";

// Every page comes from src/generated/pages.json; Starlight still needs its collection to exist.
export const collections = { docs: defineCollection({ loader: docsLoader(), schema: docsSchema() }) };
