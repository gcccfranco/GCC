import type { ExtraitParoles as Extrait } from "@/lib/song/paroles";

/** Les paroles trouvées, sous le titre d'un chant : le passage cherché en gras. */
export function ExtraitParoles({ extrait, className }: { extrait: Extrait; className: string }) {
  return (
    <span data-extrait-paroles className={`block truncate ${className}`}>
      {extrait.avant}<strong className="font-semibold">{extrait.trouve}</strong>{extrait.apres}
    </span>
  );
}
