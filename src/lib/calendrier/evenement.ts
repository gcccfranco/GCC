// Lot AY, C1 (docs/spec-navigation-2.md, § 6) : « Ajouter à mon calendrier » d'un évènement. Apple et Autre : un
// fichier `.ics` d'un seul évènement, fait dans le navigateur ; Google : le lien `calendar.google.com/…?action=TEMPLATE`.
// Rien côté serveur. Heures de Paris (`TZID=Europe/Paris`) ; un évènement sans heure dure la journée.

export type EvenementCalendrier = {
  id: string
  titre: string
  /** « AAAA-MM-JJ ». */
  date: string
  /** « AAAA-MM-JJ » ; vide = le même jour. */
  dateFin?: string
  /** « HH:MM » ; vide = toute la journée. */
  heure?: string
  heureFin?: string
  lieu?: string
  description?: string
  /** Adresse de la fiche, ajoutée à la description. */
  url?: string
}

const compact = (date: string) => date.replace(/-/g, "")
const heureCompacte = (h: string) => `${h.replace(":", "")}00`

/** Le lendemain d'une date « AAAA-MM-JJ » (fin exclusive d'un évènement d'une journée). */
function lendemain(date: string): string {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

/** Une heure de fin par défaut : une heure après le début (borné à 23:59). */
function uneHeureApres(h: string): string {
  const [hh, mm] = h.split(":").map(Number)
  const fin = Math.min(hh * 60 + mm + 60, 23 * 60 + 59)
  return `${String(Math.floor(fin / 60)).padStart(2, "0")}:${String(fin % 60).padStart(2, "0")}`
}

/** Début et fin au format iCalendar : `20261213T103000` (heure de Paris), ou `20261213` (journée entière). */
export function bornes(e: EvenementCalendrier): { debut: string; fin: string; journee: boolean } {
  let jourFin = e.dateFin || e.date
  if (!e.heure) return { debut: compact(e.date), fin: compact(lendemain(jourFin)), journee: true }
  const heureFin = e.heureFin || (jourFin === e.date ? uneHeureApres(e.heure) : e.heure)
  // « 20:00 – 01:00 » le même jour : la fin est le lendemain. Une fin avant le début est refusée ou rognée par l'agenda.
  if (jourFin === e.date && e.heureFin && e.heureFin <= e.heure) jourFin = lendemain(jourFin)
  return { debut: `${compact(e.date)}T${heureCompacte(e.heure)}`, fin: `${compact(jourFin)}T${heureCompacte(heureFin)}`, journee: false }
}

/** Texte iCalendar : `\`, `;`, `,` et les retours à la ligne échappés (RFC 5545, 3.3.11). */
const echapper = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n")

/** Lignes de 75 octets au plus, suite précédée d'une espace (RFC 5545, 3.1). */
function plier(ligne: string): string {
  const octets = new TextEncoder()
  const morceaux: string[] = []
  let courant = ""
  for (const c of ligne) {
    if (octets.encode(courant + c).length > (morceaux.length ? 74 : 75)) { morceaux.push(courant); courant = "" }
    courant += c
  }
  morceaux.push(courant)
  return morceaux.join("\r\n ")
}

const descriptionComplete = (e: EvenementCalendrier) => [e.description?.trim(), e.url].filter(Boolean).join("\n\n")

/** Le fichier `.ics` d'un évènement. `maintenant` : l'horodatage DTSTAMP (UTC). */
export function icsEvenement(e: EvenementCalendrier, maintenant: Date): string {
  const { debut, fin, journee } = bornes(e)
  const stamp = maintenant.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")
  const date = (cle: string, v: string) => (journee ? `${cle};VALUE=DATE:${v}` : `${cle};TZID=Europe/Paris:${v}`)
  const description = descriptionComplete(e)
  const lignes = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GCC//Evenements//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...(journee ? [] : [
      "BEGIN:VTIMEZONE",
      "TZID:Europe/Paris",
      "BEGIN:DAYLIGHT",
      "TZOFFSETFROM:+0100",
      "TZOFFSETTO:+0200",
      "TZNAME:CEST",
      "DTSTART:19700329T020000",
      "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
      "END:DAYLIGHT",
      "BEGIN:STANDARD",
      "TZOFFSETFROM:+0200",
      "TZOFFSETTO:+0100",
      "TZNAME:CET",
      "DTSTART:19701025T030000",
      "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
      "END:STANDARD",
      "END:VTIMEZONE",
    ]),
    "BEGIN:VEVENT",
    `UID:${e.id}@gcc-evenements`,
    `DTSTAMP:${stamp}`,
    date("DTSTART", debut),
    date("DTEND", fin),
    `SUMMARY:${echapper(e.titre)}`,
    ...(e.lieu?.trim() ? [`LOCATION:${echapper(e.lieu.trim())}`] : []),
    ...(description ? [`DESCRIPTION:${echapper(description)}`] : []),
    ...(e.url ? [`URL:${e.url}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ]
  return lignes.map(plier).join("\r\n") + "\r\n"
}

/** Le lien Google Agenda (création d'un évènement prérempli), mêmes champs que le `.ics`. */
export function lienGoogle(e: EvenementCalendrier): string {
  const { debut, fin, journee } = bornes(e)
  const p = new URLSearchParams({ action: "TEMPLATE", text: e.titre, dates: `${debut}/${fin}` })
  if (!journee) p.set("ctz", "Europe/Paris")
  if (e.lieu?.trim()) p.set("location", e.lieu.trim())
  const description = descriptionComplete(e)
  if (description) p.set("details", description)
  return `https://calendar.google.com/calendar/render?${p.toString()}`
}

/** Un nom de fichier sûr : « culte-de-noel.ics ». */
export function nomDuFichier(titre: string): string {
  const base = titre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
  return `${base || "evenement"}.ics`
}
