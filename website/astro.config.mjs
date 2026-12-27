import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import { readFileSync } from "node:fs";

const { pages } = JSON.parse(readFileSync(new URL("./src/generated/pages.json", import.meta.url), "utf8"));
const link = (path) => ({ label: pages.find((p) => p.path === path).nav, link: path });

export default defineConfig({
  site: "https://dayonekit.vishalg.in",
  trailingSlash: "always",
  build: { inlineStylesheets: "always" },
  integrations: [
    starlight({
      title: "DayOneKit",
      disable404Route: true,
      credits: false,
      head: [
        { tag: "link", attrs: { rel: "preload", href: "/fonts/mona.woff2", as: "font", type: "font/woff2", crossorigin: true } },
        { tag: "link", attrs: { rel: "icon", href: "/favicon-32.png", sizes: "32x32", type: "image/png" } },
        { tag: "link", attrs: { rel: "apple-touch-icon", href: "/apple-touch-icon.png" } },
        { tag: "link", attrs: { rel: "manifest", href: "/site.webmanifest" } },
        { tag: "meta", attrs: { name: "theme-color", content: "#f5f7f9", media: "(prefers-color-scheme: light)" } },
        { tag: "meta", attrs: { name: "theme-color", content: "#090c12", media: "(prefers-color-scheme: dark)" } },
      ],
      customCss: ["./src/styles/docs.css", "./src/styles/shell.css", "./src/styles/diagrams.css"],
      components: {
        Header: "./src/components/Header.astro",
        Footer: "./src/components/Footer.astro",
        PageTitle: "./src/components/PageTitle.astro",
        ThemeSelect: "./src/components/ThemeSwitch.astro",
      },
      sidebar: [
        { label: "Start", items: ["/start/", "/install/", "/how-it-works/", "/architecture/"].map(link) },
        { label: "What’s inside", items: ["/rules/", "/skills/", "/agents/", "/safety/"].map(link) },
        { label: "Your tool", items: [link("/tools/"), link("/setup/"), { label: "Setup pages", collapsed: true, items: pages.filter((p) => /^\/setup\/.+/.test(p.path)).map((p) => ({ label: p.heading.replace(/^The best (.*) setup$/, "$1"), link: p.path })) }] },
        { label: "Guides", items: pages.filter((p) => p.path.startsWith("/guides/")).map((p) => link(p.path)) },
        { label: "More", items: [link("/changelog/")] },
      ],
    }),
  ],
});
