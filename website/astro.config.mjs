import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import { readFileSync } from "node:fs";

const { pages } = JSON.parse(readFileSync(new URL("./src/generated/pages.json", import.meta.url), "utf8"));
const link = (path) => ({ label: pages.find((p) => p.path === path).nav, link: path });

export default defineConfig({
  site: "https://agentengineeringkit.vishalg.in",
  trailingSlash: "always",
  build: { inlineStylesheets: "always" },
  integrations: [
    starlight({
      title: "Agent Engineering Kit",
      disable404Route: true,
      credits: false,
      head: [{ tag: "link", attrs: { rel: "preload", href: "/fonts/mona.woff2", as: "font", type: "font/woff2", crossorigin: true } }],
      customCss: ["./src/styles/docs.css"],
      components: {
        Header: "./src/components/Header.astro",
        Footer: "./src/components/Footer.astro",
        PageTitle: "./src/components/PageTitle.astro",
        ThemeSelect: "./src/components/ThemeSwitch.astro",
      },
      sidebar: [
        { label: "Start", items: ["/start/", "/install/", "/how-it-works/"].map(link) },
        { label: "What’s inside", items: ["/rules/", "/skills/", "/agents/", "/safety/"].map(link) },
        { label: "Your tool", items: [link("/tools/"), link("/setup/"), { label: "Setup pages", collapsed: true, items: pages.filter((p) => /^\/setup\/.+/.test(p.path)).map((p) => ({ label: p.heading.replace(/^The best (.*) setup$/, "$1"), link: p.path })) }] },
        { label: "Guides", items: pages.filter((p) => p.path.startsWith("/guides/")).map((p) => link(p.path)) },
        { label: "More", items: [link("/changelog/")] },
      ],
    }),
  ],
});
