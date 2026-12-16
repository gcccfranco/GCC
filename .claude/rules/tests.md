---
paths:
  - "tests/**"
  - "playwright.config.ts"
---
# Tests Playwright

- **Trois appareils, toujours** (Timothée, 14/09/2026) : ordinateur, téléphone et tablette, un projet par appareil dans
  `playwright.config.ts`, tous sous Chromium (WebKit écarté). Un test propre à un appareil le dit dans son titre.
- Une spec qui teste l'agencement d'une page s'ajoute à `SPECS_GRAND_ECRAN` (`playwright.config.ts`) : sans ça, elle
  ne tourne pas sur les cinq projets (quatre dispositions, `docs/spec-navigation-grand-ecran.md`, Q1).
- `tests/agencement-groupes.spec.ts` mesure marges, alignements, vides, coins et groupes invisibles sur une quinzaine
  de pages et reste vert : une exception s'écrit nommément, avec sa raison, dans `EXEMPTIONS`.
- Paramètres d'URL de la page chant en **JSON** (`?key=%22F%22`) ; viser `localhost`, jamais `127.0.0.1`.
- Aucune vraie base ni vraie notification : tout est simulé (`tests/helpers/fakeSession.ts`). Noms **fictifs**,
  inventés pour chaque test : les lignes de `src/lib/planning/data.ts` sont de vrais noms (dépôt public).
- Aucun test ne s'affaiblit pour passer au vert (ni `test.skip`, ni `test.fixme`, ni `retries`).
- **Playwright vide `test-results/` à chaque lancement** : rien à garder n'y va ; une capture à conserver se range hors du
  dépôt, dans `~/Site partitions/GCCLouange-captures/` (12/12/2026 : cent captures effacées ainsi).
- Serveurs, helpers et pièges : `docs/reference-technique.md` § Tests, à lire avant d'écrire une spec.
