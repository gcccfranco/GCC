import { contexteAudio } from "@/lib/audio/contexte";

/** Fréquence d'une note de l'octave du la 440 (do 4 à si 4), `index` = demi-tons depuis do. */
export const frequence = (index: number) => 440 * 2 ** ((index - 9) / 12);

const DUREE = 2.5;

/** Diapason (T7) : joue la note (son doux, attaque et extinction progressives) ; rend la fonction qui la coupe. */
export function jouerNote(index: number, onFin?: () => void): () => void {
  const ctx = contexteAudio();
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = frequence(index);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(0.35, t0 + 0.03);
  gain.gain.setValueAtTime(0.35, t0 + DUREE - 0.6);
  gain.gain.linearRampToValueAtTime(0, t0 + DUREE);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + DUREE);
  osc.onended = () => { gain.disconnect(); onFin?.(); };
  return () => {
    osc.onended = () => gain.disconnect(); // pas de onFin à l'arrêt voulu, mais le nœud se débranche
    const t = ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + 0.05);
    try { osc.stop(t + 0.06); } catch { /* déjà arrêté */ }
  };
}
