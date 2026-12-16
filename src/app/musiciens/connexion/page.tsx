"use client";

import { Suspense } from "react";
import { FormulaireConnexion } from "@/components/auth/FormulaireConnexion";

// Connexion de l'app Musiciens, dans la portée de son manifeste (docs/spec-corrections-app-installee.md, B2) : le
// formulaire de `/login`. La garde du layout la laisse passer sans session (GardeMusiciens.tsx).
export default function ConnexionMusiciensPage() {
  return (
    <Suspense>
      <FormulaireConnexion app />
    </Suspense>
  );
}
