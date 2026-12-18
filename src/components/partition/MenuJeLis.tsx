import type { OptionLecture } from "@/lib/partition/lecture";
import type { TFunction } from "i18next";

/** Le libellé d'une version à lire (« Version lue » du lecteur de GCC Louange). Le menu « Je lis » du site, dont ce
 *  fichier garde le nom, est parti avec le lot BC (BC-6). */
export function libelleLecture(t: TFunction, o: OptionLecture): string {
  return o.type === "mienne" ? t("maPartition.mienne")
    : o.type === "culte" ? t("maPartition.culte")
    : o.type === "origine" ? t("maPartition.origine")
    : o.type === "partagee" ? t("maPartition.partageePar", { nom: o.nom || t("maPartition.quelquUn") })
    : o.nom ? t("maPartition.versionDe", { nom: o.nom }) : t("maPartition.maVersion");
}
