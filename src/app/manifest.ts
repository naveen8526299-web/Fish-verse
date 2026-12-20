import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Fisso — Fresh Dam & Sea Fish",
    short_name: "Fisso",
    description:
      "Fresh Dam & Sea fish delivered from trusted local shops in Gandhipuram, Coimbatore.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#031628",
    theme_color: "#031628",
    categories: ["food", "shopping"],
    prefer_related_applications: false,
    icons: [
      {
        src: "/icons/customer-icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/customer-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/customer-icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Browse Fresh Catch",
        short_name: "Fresh Catch",
        url: "/#fish-menu",
        icons: [{ src: "/icons/customer-icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Download Apps",
        short_name: "Get Apps",
        url: "/get-apps",
        icons: [{ src: "/icons/customer-icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
