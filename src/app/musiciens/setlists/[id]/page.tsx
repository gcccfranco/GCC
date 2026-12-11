"use client";

import { Suspense } from "react";
import { SetlistDetailClient } from "@/app/setlists/[id]/SetlistDetailClient";

export default function MusiciensSetlistPage() {
  return (
    <Suspense fallback={null}>
      <SetlistDetailClient app="musiciens" />
    </Suspense>
  );
}
