export const meta = {
  name: 'tranche',
  description: "Code une tranche déjà décidée : executant (Sonnet) → testeur (Haiku) → corrections (≤ 2) → conseil Fable si ça résiste ; relecteur (Fable) seulement avec relire: true (dernière tranche d'un lot). Ne commite pas.",
  whenToUse: "Outil, pas passage obligé (Timothée, 11/12/2026) : pour une tranche mécanique et bien décrite qu'il vaut mieux confier à Sonnet. Une tranche par appel ; la session lit le bilan et commite entre deux.",
  phases: [
    { title: 'Coder', detail: 'executant applique la consigne, se vérifie par tsc', model: 'sonnet' },
    { title: 'Tester', detail: 'tsc, lint, specs nommées sur les appareils du projet', model: 'haiku' },
    { title: 'Corriger', detail: 'executant reprend les échecs, deux tours au plus', model: 'sonnet' },
    { title: 'Conseil', detail: 'Fable diagnostique la cause si deux tours ne suffisent pas', model: 'fable' },
    { title: 'Relire', detail: 'relecteur, avec relire: true seulement : diff du lot contre spec et règles du CLAUDE.md', model: 'fable' },
  ],
}

// args : { spec: "docs/spec-x.md", tranche: "T2", consigne: "quoi, où, critères", tests: ["tests/x.spec.ts"], base: "<commit avant la tranche>",
//          echecsConnus?: ["tests/x.spec.ts:52 (rouge sur la base)"],
//          pages?: ["/evenements/salles"] (routes touchées, préchargées avant la première passe : serveur chaud),
//          preuve?: "essai réel à faire par le testeur, p. ex. banc horsligne sur build de production (scripts/rude-epreuve/README.md)",
//          relire?: true (dernière tranche du lot : le relecteur relit tout le lot depuis `base`) }
// `preuve` : obligatoire dès qu'une tranche touche le service worker, le hors ligne, les notifications ou les droits — les tests
// simulés n'ont pas vu, le 24/10/2026, une setlist ouverte par un lien jamais gardée hors ligne.
// Patron « orchestrateur-ouvriers » : la conversation principale (Opus) a décidé ; Sonnet code, Haiku lance
// les tests, Opus n'est rappelé qu'en conseiller quand ça résiste (stratégie « advisor »).
const A = args || {}
if (!A.spec || !A.tranche || !A.consigne || !A.base) {
  throw new Error('args attendus : { spec, tranche, consigne, tests: [...], base }')
}
const tests = (A.tests || []).join(' ')
// (validée par Timothée le 10/11/2026) De la spec, un ouvrier ne lit que la section de sa tranche : les specs font jusqu'à 180 000 caractères.
const SECTION = `de la spec, ne lis que la section de la tranche (\`grep -n '^#' ${A.spec}\` puis la plage par \`sed -n 'a,bp'\`), jamais le fichier entier ; la consigne ci-dessous fait foi`

const ECHECS = {
  type: 'object',
  properties: {
    commande: { type: 'string' },
    passes: { type: 'integer' },
    echecs: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          test: { type: 'string' }, projets: { type: 'string' }, erreur: { type: 'string' }, lieu: { type: 'string' },
          course: { type: 'boolean', description: 'rouge sur un appareil différent d une passe à l autre' },
        },
        required: ['test', 'projets', 'erreur', 'lieu', 'course'],
      },
    },
    captures: { type: 'array', items: { type: 'string' } },
  },
  required: ['commande', 'passes', 'echecs', 'captures'],
}
const VERDICT = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['bon', 'a_corriger', 'bloquant'] },
    points: { type: 'array', items: { type: 'string' }, description: 'chemin:ligne — ce qui cloche' },
    non_verifie: { type: 'array', items: { type: 'string' } },
  },
  required: ['verdict', 'points', 'non_verifie'],
}

// 03/11/2026 (Timothée, « oui pour 1, 2, 3, 4 ») : le testeur attend la fin de Playwright (le premier tour du lot CD
// rendait son bilan pendant que la suite tournait, et toute la suite repartait au tour 2) ; à partir du tour 2 il ne
// relance que les tests rouges, sur leur appareil (21/11/2026) ; les specs voisines se bornent à celles qui lisent un fichier du diff par texte, quatre
// au plus (la suite complète de fin de lot couvre le reste) ; `echecsConnus` (args) liste les échecs déjà rouges sur la
// base, qui ne comptent pas.
const connus = (A.echecsConnus || []).join(' ; ')
const tester = (n, rouges) => agent(
  `Tranche ${A.tranche} (${A.spec}). Avant tout : une \`playwright test\` restée d'une passe précédente (\`pgrep -af "playwright test"\`) s'arrête (\`pkill -f "playwright test"\`). **Serveur chaud** (Timothée, 21/11/2026) : un \`next dev\` déjà lancé sur 3100 (ou 3101) qui répond (\`curl -s -o /dev/null -w '%{http_code}' --max-time 30 http://localhost:3100/\` rend 200 ou 30x) se **garde** : Playwright le reprend, déjà compilé. Arrête-le (\`pkill -f "next dev"\`) seulement s'il ne répond pas. ` +
  (n === 1 && A.pages && A.pages.length
    ? `Si aucun serveur ne répond sur 3100, lance-le comme le fait playwright.config.ts (\`NEXT_PUBLIC_BACK_OFFICE=1 nohup npm run dev -- -p 3100 > "$(mktemp)" 2>&1 &\`), attends qu'il réponde, puis **précharge** une fois chaque page touchée (\`curl -s -o /dev/null --max-time 120 http://localhost:3100<route>\` pour ${A.pages.join(', ')}). `
    : '') +
  `Lance, dans l'ordre : \`npx tsc --noEmit\`, \`npm run lint\` (les avertissements ne comptent pas), puis ` +
  (rouges && rouges.length
    ? `**seulement les tests restés rouges, chacun sur son ou ses appareils** (pas la spec entière, pas les autres appareils) : une commande par appareil, \`npx playwright test <fichier:ligne> … --project=<appareil> --reporter=line\`. Tests rouges du tour précédent : ${JSON.stringify(rouges.map((e) => ({ lieu: e.lieu, projets: e.projets })))}.`
    : (tests ? `\`npx playwright test ${tests} --max-failures=15 --reporter=line\` (les projets de playwright.config.ts : trois appareils, cinq pour une spec d'agencement). Si la passe s'arrête sur \`--max-failures\`, dis-le dans \`commande\` : le code est cassé, inutile d'attendre le reste.` : 'aucune spec Playwright (rien de nommé).') +
      ` Ajoute à la passe les **specs voisines** : pour chaque fichier de \`git diff --name-only ${A.base}\`, les specs de tests/ qui le **lisent par texte** (readFileSync, fs, avec son chemin) — pas celles qui l'importent ou naviguent vers sa page. **Quatre au plus** ; liste-les dans \`commande\`, et dis celles que tu as laissées.`) +
  ` **Attends la fin de la commande Playwright** avant de rendre ton bilan (sortie dans un fichier, \`timeout\` long, puis lecture par \`grep\`/\`tail\`) : un bilan rendu pendant que la suite tourne est faux.` +
  (A.preuve ? ` Puis fais la preuve réelle demandée, et compte chaque écart comme un échec : ${A.preuve}` : '') +
  (connus ? ` Échecs déjà rouges sur la base, à ne PAS rendre comme échecs (cite-les dans \`commande\` s'ils réapparaissent) : ${connus}.` : '') +
  ` Rends chaque autre échec ; une erreur tsc ou lint compte comme un échec. Un échec qui passe quand tu relances sa spec seule est une course : marque-le \`course\`.`,
  { agentType: 'testeur', schema: ECHECS, label: `tester:${A.tranche}:${n}`, phase: 'Tester' })

phase('Coder')
const code = await agent(
  // (validée par Timothée le 10/11/2026) L'executant ne lance plus Playwright ni next dev : l'attente dépasse la durée de son cache et tout son
  // contexte se réécrit ; le testeur (Haiku) lance les specs tout de suite après.
  `Tranche ${A.tranche} de ${A.spec} : ${SECTION}.\n\nCONSIGNE DÉCIDÉE :\n${A.consigne}\n\nTests de la tranche : ${tests || 'aucun nommé'} (pour mémoire : ne les lance pas). Pour te vérifier, lance seulement \`npx tsc --noEmit\` (ou \`npm run validate\` si tu n'as touché que des .cho) ; jamais Playwright ni \`next dev\` : le testeur lance les specs juste après toi.`,
  { agentType: 'executant', label: `coder:${A.tranche}`, phase: 'Coder' })

let t = await tester(1)
let tours = 0
while (t && t.echecs.filter((e) => !e.course).length && tours < 2) {
  tours++
  await agent(
    `Tranche ${A.tranche} (${A.spec}). Les vérifications échouent :\n${JSON.stringify(t.echecs, null, 1)}\n\n` +
    `Corrige dans le périmètre de la consigne de départ :\n${A.consigne}\n\nUn échec marqué course, ou dans un test étranger à la tranche : n'y touche pas, rends-le en question. Ne désactive, n'ignore et n'affaiblis aucun test.`,
    { agentType: 'executant', label: `corriger:${A.tranche}:${tours}`, phase: 'Corriger' })
  t = await tester(tours + 1, t.echecs)
}

let conseil = null
if (t && t.echecs.filter((e) => !e.course).length) {
  // Conseiller : Fable (Timothée, 21/11/2026), lecture et diagnostic seulement.
  conseil = await agent(
    `Deux tours de correction n'ont pas suffi pour la tranche ${A.tranche} (${A.spec}). Échecs restants :\n${JSON.stringify(t.echecs, null, 1)}\n\n` +
    `Trouve la cause racine (git diff ${A.base}, le test, le composant), sans rien modifier. Méthode : le skill \`debugging-and-error-recovery\`. Puis, selon la cause probable, ouvre **un seul** de ces skills dormants (fichier \`.claude/skills/<nom>/SKILL.md\`, par section : \`grep -n '^#'\` puis la plage ; leurs renvois vers \`rules/\`, \`hooks/\` ou d'autres skills ne sont pas installés, ne les cherche pas) : \`click-path-audit\` (un bouton ou un geste ne produit pas l'état attendu alors que chaque fonction marche seule), \`e2e-testing\` (test instable, attente, sélecteur), \`react-patterns\` (hook, composant serveur ou client, formulaire), \`nextjs-turbopack\` (build, serveur de dev, proxy.ts), \`typescript-patterns\` (erreur de type). Aucune correction ne désactive, n'ignore ni n'affaiblit un test (ni \`test.fixme\`, ni \`test.skip\`, ni \`retries\`). Rends : la cause en deux phrases, la correction précise (fichier, ligne, quoi), et si l'échec ne vient pas de la tranche.`,
    { label: `conseil:${A.tranche}`, phase: 'Conseil', model: 'fable', effort: 'high' })
  await agent(
    `Applique exactement ce diagnostic pour la tranche ${A.tranche} (${A.spec}) :\n${conseil}`,
    { agentType: 'executant', label: `appliquer-conseil:${A.tranche}`, phase: 'Corriger' })
  t = await tester(tours + 2, t.echecs)
}

// Relecture une fois par lot, plus à chaque tranche (Timothée, 11/12/2026).
const relu = A.relire ? await agent(
  `Relis \`git diff ${A.base}\` (tranche ${A.tranche} de ${A.spec}) : ${SECTION}. Consigne qui a été donnée :\n${A.consigne}`,
  { agentType: 'relecteur', schema: VERDICT, label: `relire:${A.tranche}`, phase: 'Relire' }) : null

return { tranche: A.tranche, code, tests: t, tours, conseil, relu }
