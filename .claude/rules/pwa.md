---
paths:
  - "public/sw.js"
  - "public/manifest*"
---
# PWA et service worker

- Avant de toucher `sw.js` : `docs/reference-technique.md` § PWA et service worker.
- Le cache est versionné (`gcc-louange-v10`) : **changer la version à la main quand les stratégies changent**.
- Service worker, hors ligne et notifications se prouvent par un **essai réel sur build de production**
  (`scripts/rude-epreuve/README.md`), pas seulement par les tests simulés : le 24/10/2026, ils n'ont pas vu une
  setlist ouverte par un lien jamais gardée hors ligne.
