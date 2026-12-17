// Manifeste de la porte Musiciens (§ 4.1) : mêmes couleurs que src/app/manifest.ts.
export function GET() {
  return Response.json(
    {
      name: "GCC Louange",
      short_name: "GCC Louange",
      description: "L'app des musiciens de l'église GCC",
      start_url: "/musiciens/", // avec la barre finale : sans elle, chaque lancement passe par une redirection 308
      scope: "/musiciens",
      display: "standalone",
      background_color: "#ffffff",
      theme_color: "#ffffff",
      // Icône T (F3, 17/12/2026) : « Louange » en Playfair Display 900 italique, doré en relief sur crème #f4ead8.
      // Pleine et sans transparence : le système l'arrondit lui-même, d'où `any maskable` (le mot tient dans la zone sûre).
      icons: [
        { src: "/icon-louange-180.png", sizes: "180x180", type: "image/png" },
        { src: "/icon-louange-192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
        { src: "/icon-louange-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json" } },
  );
}
