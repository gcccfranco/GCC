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
      // Icône à pastille : à dessiner (décision Q2) ; en attendant, celles du site.
      icons: [
        { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
        { src: "/icon.png", sizes: "256x256", type: "image/png", purpose: "any" },
        { src: "/icon.png", sizes: "256x256", type: "image/png", purpose: "maskable" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json" } },
  );
}
