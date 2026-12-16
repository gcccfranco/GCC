"use client";

import { Suspense } from "react";
import { FormulaireConnexion } from "@/components/auth/FormulaireConnexion";

export default function LoginPage() {
  return (
    <Suspense>
      <FormulaireConnexion />
    </Suspense>
  );
}
