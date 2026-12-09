import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FFSorteios — Sorteio de contas Free Fire" },
      { name: "description", content: "Participe do FFSorteios e acompanhe o resgate de sua conta Free Fire." },
      { property: "og:title", content: "FFSorteios — Sorteio de contas Free Fire" },
      { property: "og:description", content: "Participe do FFSorteios e acompanhe o resgate de sua conta Free Fire." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ href: "/ffsorteios.html" });
  },
});
