import { useEffect, useRef } from "react";

/** `current` passe à vrai quand le composant n'est plus à l'écran : une réponse tardive n'écrit ni ne change de page. */
export function useParti() {
  const parti = useRef(false);
  useEffect(() => {
    parti.current = false;
    return () => { parti.current = true; };
  }, []);
  return parti;
}
