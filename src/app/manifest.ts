import type { MetadataRoute } from "next";

/** Lets people add Easerp to a phone's home screen with its own icon and no browser bars. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Easerp",
    short_name: "Easerp",
    description: "Payroll, billing and expenses for your business.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0f766e",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
