/** Icônes de l'app Musiciens (planche « Pupitre de scène », bande 1) : nos dessins, trait de 1,7 sur 24 px. */
const TRACES = {
  chants: <><path d="M9 17.5V6l9.5-2v11.5" /><path d="M9 9.2l9.5-2" /><circle cx="6.7" cy="17.6" r="2.3" fill="currentColor" /><circle cx="16.2" cy="15.2" r="2.3" fill="currentColor" /></>,
  sections: <><path d="M7 3.5h10V20.5l-5-3.8-5 3.8z" /><path d="M7 7.5h10M7 10.8h10M7 14.1h10" /></>,
  setlists: <><circle cx="5.5" cy="7" r="1.8" fill="currentColor" /><circle cx="5.5" cy="12" r="1.8" /><circle cx="5.5" cy="17" r="1.8" /><path d="M10.5 7H20M10.5 12H20M10.5 17H20" /></>,
  options: <><rect x="4" y="4" width="7" height="7" rx="2.2" /><rect x="13" y="4" width="7" height="7" rx="2.2" /><rect x="4" y="13" width="7" height="7" rx="2.2" /><rect x="13" y="13" width="7" height="7" rx="2.2" /></>,
  annoter: <><path d="M5 19l.9-3.7L16.5 4.7a1.7 1.7 0 0 1 2.4 0l.4.4a1.7 1.7 0 0 1 0 2.4L8.7 18.1z" /><path d="M14.8 6.4l2.8 2.8" /></>,
  rechercher: <><circle cx="10.5" cy="10.5" r="5.5" /><path d="M15 15l5 5" /></>,
  metronome: <><path d="M9 20.5l2-16.5h2l2 16.5z" /><path d="M12 16l3.5-8" /><path d="M7.5 20.5h9" /></>,
  diapason: <path d="M9 4v8a3 3 0 0 0 6 0V4M12 15v5.5" />,
  outils: <><rect x="4.5" y="4" width="15" height="9.5" rx="1.8" /><path d="M8 8h8M8 11h8" /><path d="M12 13.5V20M8 20.5l4-3.4 4 3.4" /></>,
  chevron: <path d="M7 10l5 5 5-5" />,
  chevronDroite: <path d="M9.5 6l6 6-6 6" />,
  retour: <path d="M14.5 6l-6 6 6 6" />,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.2" /><circle cx="12" cy="7.9" r=".5" fill="currentColor" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  fermer: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  coche: <path d="M5.5 12.5l4.2 4.2L18.5 8" />,
  poignee: <path d="M5 8h14M5 12h14M5 16h14" />,
  dossier: <path d="M3.5 7.5a2 2 0 0 1 2-2H10l2 2.2h6.5a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />,
  tous: <><rect x="6" y="3.8" width="12" height="16.4" rx="2" /><path d="M9.2 9h5.6M9.2 12.5h5.6" /></>,
  recents: <><circle cx="12" cy="12" r="8" /><path d="M12 7.5V12l3 2" /></>,
  auteurs: <><circle cx="12" cy="8.3" r="3.4" /><path d="M5.5 19.5c.4-3.8 3-5.8 6.5-5.8s6.1 2 6.5 5.8" /></>,
  themes: <path d="M9.5 4L7.5 20M16.5 4l-2 16M4.5 9h15M4 15h15" />,
  langue: <><path d="M3.8 18l4-11 4 11M5.3 14.2h5" /><path d="M13 9h7M16.5 7.2V9M14 18c2.4-1.2 4-3.4 4.4-9M19 18c-2.6-.4-4.2-2.4-5-4.5" /></>,
  tonalite: <path d="M9.2 4v16M15 4v16M5.5 9.6l13-2.6M5.5 17l13-2.6" />,
  pages: <><rect x="2.5" y="4" width="19" height="16" rx="2.5" /><rect x="8.5" y="6.3" width="7" height="11.4" rx="1" /></>,
  defilement: <><rect x="2.5" y="4" width="19" height="16" rx="2.5" /><rect x="7.5" y="2.5" width="9" height="19" rx="1.2" /></>,
  deuxColonnes: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M12 5v14" /></>,
  demiPage: <><rect x="6.5" y="3" width="11" height="18" rx="2" /><path d="M6.5 12h11" /></>,
  theme: <><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" /></>,
  ordre: <><path d="M4 7h10M4 12h10M4 17h10" /><path d="M17 5v14M14.5 16.5L17 19l2.5-2.5" /></>,
  unique: <><rect x="5" y="4.5" width="14" height="6" rx="1.8" /><rect x="5" y="13.5" width="14" height="6" rx="1.8" strokeDasharray="2.4 2.4" /></>,
  structure: <><rect x="4.5" y="4" width="15" height="4" rx="1.4" /><rect x="4.5" y="10" width="15" height="4" rx="1.4" /><rect x="4.5" y="16" width="15" height="4" rx="1.4" /></>,
  harmonie: <path d="M5 18V8M10 18V5M15 18v-7M20 18V9" />,
  accords: <path d="M5 6h4v12H5zM10.5 6h3v7h-3zM15 6h4v12h-4z" />,
  theorie: <path d="M4 6.5C4 6.5 7 5 12 7v12c-5-2-8-.5-8-.5zM20 6.5S17 5 12 7v12c5-2 8-.5 8-.5z" />,
  rd2000: <><rect x="3" y="8" width="18" height="9" rx="1.5" /><path d="M7 17v-4M11 17v-4M15 17v-4M5 8V5h14v3" /></>,
  horsLigne: <path d="M12 4v10M8 10.5l4 4 4-4M5 19h14" />,
  reglages: <><circle cx="12" cy="12" r="3" /><path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2" /></>,
  idee: <path d="M9.5 18h5M10.5 21h3M12 3.5a5.6 5.6 0 0 0-3.4 10.1c.6.5 1 1.2 1 2V16h4.8v-.4c0-.8.4-1.5 1-2A5.6 5.6 0 0 0 12 3.5z" />,
  maVersion: <><path d="M6 4.5h12v16l-6-3.2-6 3.2z" /><path d="M12 8v5M9.5 10.5h5" /></>,
  maison: <path d="M4.5 11l7.5-6.5 7.5 6.5V19.5H4.5z" />,
  jouer: <path d="M8 5.5l11 6.5-11 6.5z" fill="currentColor" />,
} as const;

export type NomIcone = keyof typeof TRACES;

export function Icone({ nom, taille = 20, trait = 1.7, className }: { nom: NomIcone; taille?: number; trait?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={taille} height={taille} fill="none" stroke="currentColor" strokeWidth={trait} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`block shrink-0 ${className ?? ""}`}>
      {TRACES[nom]}
    </svg>
  );
}
