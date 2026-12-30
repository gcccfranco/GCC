import {
  Document, Page, Text, View, StyleSheet,
} from "@react-pdf/renderer";
import type { FSSetlist } from "@/types/setList";
import type { SongIndexEntry } from "@/types/song";
import { formatDate } from "@/lib/utils/formatDate";
import { enAttente } from "@/lib/setlist/propositions";
import { policeDe } from "@/lib/pdf/polices";
import frTranslations from "@/locales/fr.json";
import zhTranslations from "@/locales/zh-CN.json";

const ORANGE = "#EA580C";
const BLUE   = "#2563EB";
const GRAY   = "#6b7280";
const LGRAY  = "#d1d5db";
const BLACK  = "#111827";

const s = StyleSheet.create({
  page:         { paddingTop: 44, paddingBottom: 50, paddingHorizontal: 52, backgroundColor: "#fff", fontFamily: "Inter" },
  header:       { marginBottom: 18, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: LGRAY },
  row:          { flexDirection: "row", alignItems: "center", paddingVertical: 7,
                  borderBottomWidth: 0.5, borderBottomColor: LGRAY },
  songInfo:     { flex: 1 },
  footer:       { position: "absolute", bottom: 20, left: 52, right: 52,
                  flexDirection: "row", justifyContent: "space-between" },
  footerText:   { fontSize: 7, color: GRAY, fontFamily: "LiberationSans" },
});

export function SetlistOverviewPDF({
  setlist,
  songsMap,
  language = "fr",
}: {
  setlist: FSSetlist;
  songsMap: Record<string, SongIndexEntry>;
  language?: string;
}) {
  const isUiZh = language === "zh-CN";
  // Titre de setlist en chinois → police CJK (SpaceGrotesk/LiberationSans n'ont pas de glyphes CJK).
  const titleIsZh = /[一-鿿㐀-䶿]/.test(setlist.title);
  const sorted = [...setlist.items].sort((a, b) => a.position - b.position);
  const locales = (isUiZh ? zhTranslations : frTranslations) as {
    common?: { header?: { songs?: string } };
    categories?: Record<string, string>;
  };
  const songsLabel = locales.common?.header?.songs ?? "Chants";
  const labelFont = isUiZh ? "SourceHanSansCN" : "SpaceGrotesk";
  // Champs libres (leader / notes) parfois en chinois → police CJK au besoin.
  const metaFont = (txt: string) => (/[一-鿿㐀-䶿]/.test(txt) ? "SourceHanSansCN" : labelFont);

  return (
    <Document title={setlist.title}>
      <Page size="A4" style={s.page}>
        {/* En-tête */}
        <View style={s.header}>
          <Text style={{ fontSize: 20, fontWeight: 700, color: BLACK, marginBottom: 3,
                         fontFamily: titleIsZh ? "KaiTi" : "SpaceGrotesk" }}>
            {setlist.title}
          </Text>
          <Text style={{ fontSize: 10, color: GRAY, fontFamily: labelFont, fontWeight: 300, marginBottom: 2 }}>
            {formatDate(setlist.date, language)}
          </Text>
          <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
            <Text style={{ fontSize: 9, color: GRAY, fontFamily: labelFont, fontWeight: 300 }}>
              {locales.categories?.[setlist.category] ?? setlist.category}
            </Text>
            {setlist.leader ? (
              <Text style={{ fontSize: 9, color: GRAY, fontFamily: metaFont(setlist.leader), fontWeight: 300 }}>— {setlist.leader}</Text>
            ) : null}
            {setlist.notes ? (
              <Text style={{ fontSize: 9, color: GRAY, fontFamily: metaFont(setlist.notes), fontWeight: 300 }}>{setlist.notes}</Text>
            ) : null}
          </View>
        </View>

        {/* Liste des chants */}
        <Text style={{ fontSize: 8, fontWeight: 700, color: ORANGE, letterSpacing: 1,
                       textTransform: "uppercase", marginBottom: 8, fontFamily: "SpaceGrotesk" }}>
          {songsLabel}
        </Text>
        {sorted.map((item, idx) => {
          // Même compte qu'à l'écran (ListView) : une transition n'a ni numéro ni tonalité.
          if (item.type === "transition") {
            return item.transitionText ? (
              <View key={`transition-${idx}`} style={s.row}>
                <Text style={{ width: 22 }} />
                <Text style={{ flex: 1, fontSize: 9, color: GRAY, fontFamily: policeDe(item.transitionText), fontWeight: 300 }}>
                  {"→ "}{item.transitionText}
                </Text>
              </View>
            ) : null;
          }
          const num = sorted.slice(0, idx + 1).filter((x) => x.type !== "transition").length;
          // Une fusion : les titres joints, la tonalité de chaque chant ; une proposition n'a pas encore de tonalité.
          const chants = item.type === "proposition" ? [] : item.type === "fusion" ? (item.fusionSongs ?? []) : [item];
          const titres = item.type === "proposition"
            ? [`${item.proposition?.titre ?? ""} — ${enAttente(language)}`]
            : chants.map((c) => songsMap[c.songSlug]?.title ?? c.songSlug);
          const song = item.type === "fusion" || item.type === "proposition" ? undefined : songsMap[item.songSlug];
          const displayKey = chants.map((c) => c.keyOverride ?? songsMap[c.songSlug]?.originalKey ?? "?").join(" / ");
          return (
            <View key={`${item.songSlug}-${idx}`} style={s.row}>
              <Text style={{ width: 22, fontSize: 9, color: GRAY, fontFamily: "SpaceGrotesk", fontWeight: 300 }}>
                {num}.
              </Text>
              <View style={s.songInfo}>
                <Text style={{ fontSize: 11, fontWeight: 700, color: BLACK }}>
                  {titres.map((titre, i) => (
                    <Text key={i} style={{ fontFamily: policeDe(titre) === "SpaceGrotesk" ? "SpaceGrotesk" : "KaiTi" }}>
                      {i > 0 ? " / " : ""}{titre}
                    </Text>
                  ))}
                </Text>
                {song?.titlePinyin ? (
                  <Text style={{ fontSize: 8, color: GRAY, fontFamily: "SourceHanSansCN", fontWeight: 300, marginTop: 1 }}>
                    {song.titlePinyin}
                  </Text>
                ) : null}
                {song?.artist ? (
                  <Text style={{ fontSize: 8, color: GRAY, fontFamily: policeDe(song.artist), fontWeight: 300 }}>
                    {song.artist}
                  </Text>
                ) : null}
                {item.notes ? (
                  <Text style={{ fontSize: 8, color: GRAY, marginTop: 1,
                                 ...(policeDe(item.notes) === "SourceHanSansCN" ? { fontFamily: "SourceHanSansCN", fontWeight: 300 } : { fontFamily: "Inter", fontStyle: "italic" }) }}>
                    {item.notes}
                  </Text>
                ) : null}
              </View>
              <Text style={{ fontSize: 10, fontWeight: 700, color: BLUE, fontFamily: "SpaceGrotesk",
                             minWidth: 28, textAlign: "right" }}>
                {displayKey}
              </Text>
            </View>
          );
        })}

        {/* Pied de page */}
        <View style={s.footer} fixed>
          <Text style={[s.footerText, { fontWeight: 700, color: ORANGE, letterSpacing: 1 }]}>GCC LOUANGE</Text>
          <Text style={[s.footerText, { fontWeight: 400, fontFamily: titleIsZh ? "SourceHanSansCN" : "LiberationSans" }]}>{setlist.title}</Text>
          <Text
            style={[s.footerText, { fontWeight: 400 }]}
            render={({ pageNumber, totalPages }) => `Page ${pageNumber} / ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
}
