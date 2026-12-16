import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FISHVERSE Aqua Marketplace",
    short_name: "FISHVERSE",
    description:
      "Fresh Dam & Sea fish delivered fast from verified local shops with live Google Maps ETA & instant bills.",
    start_url: "/",
    display: "standalone",
    background_color: "#F8FAFC",
    theme_color: "#FC8019",
    icons: [
      {
        src: "/images/fishverse-logo.jpg",
        sizes: "512x512",
        type: "image/jpeg",
        purpose: "any",
      },
    ],
  };
}
