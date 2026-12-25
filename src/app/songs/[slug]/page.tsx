import { getSongSlugs, loadSong } from "@/lib/content/loadSongs";
import { SongDetailClient } from "./SongDetailClient";
import { notFound } from "next/navigation";
import { Suspense } from "react"
export function generateStaticParams() {
  return getSongSlugs().map((slug) => ({ slug }));
}

interface Props {
  params: Promise<{ slug: string }>;
}

export default async function SongPage({ params }: Props) {
  const { slug } = await params;

  try {
    const song = loadSong(slug);
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-background flex items-center justify-center">
            <p className="text-sm text-muted-foreground">…</p>
          </div>
        }
      >
        <SongDetailClient song={song} />
      </Suspense>
    );
  } catch {
    notFound();
  }
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  try {
    const song = loadSong(slug);
    return {
      title: `${song.title} — ${song.artist} | GCC Louange`,
    };
  } catch {
    return { title: "Chant introuvable | GCC Louange" };
  }
}
