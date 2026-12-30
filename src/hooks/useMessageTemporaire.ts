import { useCallback, useRef, useState } from "react";

/** Un message qui s'efface seul après `delai` ms (6 s par défaut), compté depuis le dernier. Rend `[message, montrer]`. */
export function useMessageTemporaire(delai = 6000): [string | null, (texte: string) => void] {
  const [message, setMessage] = useState<string | null>(null);
  const minuteur = useRef<number | undefined>(undefined);
  const montrer = useCallback(
    (texte: string) => {
      setMessage(texte);
      window.clearTimeout(minuteur.current);
      minuteur.current = window.setTimeout(() => setMessage(null), delai);
    },
    [delai]
  );
  return [message, montrer];
}
