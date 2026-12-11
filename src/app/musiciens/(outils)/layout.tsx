import { BarreRetourLecteur } from "@/components/musiciens/BarreRetourLecteur";

// App Musiciens, T8 : Accords et Harmonie ouverts depuis Outils, avec les composants du site ; une barre en tête ramène
// au lecteur (le dernier chant ouvert).
export default function OutilsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BarreRetourLecteur />
      {children}
    </>
  );
}
