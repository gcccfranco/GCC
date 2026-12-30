import { Document } from "@react-pdf/renderer";
import "@/lib/pdf/polices";
import { SongPDFPage, type SongPDFProps } from "@/components/pdf/song/pages";

export type { PdfSectionStyle } from "@/components/pdf/song/lignes";
export { CompactStrip, compactStripHeight } from "@/components/pdf/song/sections";
export { SongPDFPage, FusionPDFPage, TransitionPDFPage, JianpuPDFPage, type FusionPDFSong } from "@/components/pdf/song/pages";

// ─── Document ─────────────────────────────────────────────────────────────────

export function SongPDF(props: SongPDFProps) {
  const { title, artist } = props.ast.metadata;
  return (
    <Document title={title} author={artist ?? ""}>
      <SongPDFPage {...props} />
    </Document>
  );
}
