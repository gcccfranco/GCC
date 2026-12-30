"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { SectionStructureEditor } from "@/components/setlists/SetlistFormRows";
import { useStandaloneScrollLock } from "@/hooks/useStandaloneScrollLock";
import { ordreJoue } from "@/lib/chordpro/structure";
import type { FormSectionItem } from "@/lib/setlist/formItems";
import type { ChordProAST } from "@/types/chordPro";
import type { SectionSummary } from "@/types/song";

// Feuille « Sections » de ma version (docs/spec-version-perso.md, V2) : les
// sections à voir et leur ordre, pour moi seul. Réutilise l'éditeur de
// structure de l'éditeur de setlist, sans notes ni « Dernière phrase ».

export type MyStructureTarget = {
  /** Chant tel qu'affiché (ma version d'accords et paroles si elle existe). */
  ast: ChordProAST;
  /** Ma structure ; `null` = celle de la présidence. */
  structure: string[] | null;
  /** Structure de la présidence ; `null` = toutes les sections du chant. */
  presidency: string[] | null;
  /** Chant ouvert seul dans GCC Louange : ni culte ni présidence, l'aide n'en parle pas. */
  chantSeul?: boolean;
};

type Props = {
  target: MyStructureTarget | null;
  saving: boolean;
  onClose: () => void;
  /** `null` = revenir à la structure de la présidence. */
  onSave: (structure: string[] | null) => void;
  /** App Musiciens (« Ma version », menu du chant) : la feuille s'ouvre par-dessus le lecteur plein écran. */
  surLecteur?: boolean;
};

export function MyStructureSheet({ target, saving, onClose, onSave, surLecteur }: Props) {
  useStandaloneScrollLock(!!target);
  return (
    <Drawer open={!!target} onOpenChange={(o) => !o && onClose()}>
      <DrawerContent className={`max-h-[88vh] md:max-w-3xl md:mx-auto ${surLecteur ? "z-[10011]" : ""}`} overlayClassName={surLecteur ? "z-[10010]" : undefined}>
        {target && <SheetBody key={target.ast.metadata.title} target={target} saving={saving} onSave={onSave} />}
      </DrawerContent>
    </Drawer>
  );
}

function sectionsOf(ast: ChordProAST): SectionSummary[] {
  return ast.sections.map((s, index) => ({
    id: s.id,
    name: s.name || s.type,
    type: s.type,
    uid: `${s.id}-${index}`,
    number: s.number,
    suffix: s.suffix,
  }));
}

function toItems(sections: SectionSummary[], structure: string[] | null): FormSectionItem[] {
  const ordered = ordreJoue(sections, structure);
  return ordered.map((s, index) => ({
    uid: `${s.id}-${index}`,
    sectionId: s.id,
    name: s.name,
    note: "",
    transition: "",
    nuanceTags: [],
    nuanceNote: "",
    keyChange: "",
  }));
}

function SheetBody({ target, saving, onSave }: Omit<Props, "onClose" | "target"> & { target: MyStructureTarget }) {
  const { t } = useTranslation();
  const allSections = sectionsOf(target.ast);
  const [items, setItems] = useState(() => toItems(allSections, target.structure ?? target.presidency));
  const presidencyIds = toItems(allSections, target.presidency).map((i) => i.sectionId);

  function save() {
    const ids = items.map((i) => i.sectionId);
    // Identique à la présidence : rien à garder pour moi.
    // Avec le rang de chaque passage : deux refrains au même nom ne se distinguaient plus (« Seulement ce passage »).
    onSave(JSON.stringify(ids) === JSON.stringify(presidencyIds) ? null : ids.map((id, i) => `${id}-${i}`));
  }

  return (
    <>
      <DrawerHeader className="pb-1">
        <DrawerTitle>{t("setlists.myVersion.sections")}</DrawerTitle>
        <DrawerDescription>{t(target.chantSeul ? "setlists.myVersion.sectionsHintSeul" : "setlists.myVersion.sectionsHint")}</DrawerDescription>
      </DrawerHeader>
      <div className="overflow-y-auto px-1">
        <SectionStructureEditor allSections={allSections} sectionItems={items} onChange={setItems} hideNotes />
      </div>
      <DrawerFooter className="flex-row justify-end gap-2">
        <Button variant="outline" disabled={saving} onClick={() => onSave(null)}>
          {t("setlists.myVersion.reset")}
        </Button>
        <Button disabled={saving} onClick={save}>
          {saving ? "…" : t("setlists.myVersion.save")}
        </Button>
      </DrawerFooter>
    </>
  );
}
