import { NextResponse } from "next/server";
import { getSongSlugs, loadSong } from "@/lib/content/loadSongs";

// Le contenu d'un chant ne change qu'au déploiement : écrit au build, servi sans fonction (audit, lot 5, n° 193).
export const dynamic = "force-static";
export function generateStaticParams() {
  return getSongSlugs().map((slug) => ({ slug }));
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  try {
    const song = loadSong(slug);
    return NextResponse.json(song);
  } catch (err) {
    console.error(`[song] slug not found: ${slug}`, err);
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}