#!/usr/bin/env python3
# Sous-ensembles woff2 des polices chinoises : `python3 scripts/build-fonts.py` (fontTools + brotli).
# Source Han Sans (8,4 Mo) et KaiTi (11,8 Mo) sont trop lourdes pour le navigateur ; Vercel n'a pas
# fontTools, donc les sous-ensembles sont commités. À relancer quand un chant ajoute un caractère
# (npm run validate échoue sinon). Les polices d'origine restent : elles sont les sources, et le PDF y revient pour un caractère rare.
import json
import re
import subprocess
import sys
from pathlib import Path

from fontTools.ttLib import TTFont

RACINE = Path(__file__).resolve().parent.parent
FONTS = RACINE / "public" / "fonts"
CHO = sorted((RACINE / "content" / "songs").glob("*.cho"))
LOCALES = [RACINE / "src" / "locales" / "zh-CN.json", RACINE / "src" / "locales" / "fr.json", RACINE / "docs" / "harmonie" / "fiches-zh.json"]
PLAGES = [(0x20, 0x7E), (0xA0, 0xFF), (0x2000, 0x206F), (0x3000, 0x303F), (0xFF00, 0xFFEF)]
# Altérations du cours d'Harmonie (dièse, bémol, bécarre, double dièse, double bémol), puis les signes des tampons du Crayon
# (AN-5) : piano, mezzo, forte, crescendo, decrescendo (U+1D18F-1D193), point d'orgue (U+1D110, U+1D112). Même liste dans
# src/lib/annotations/tampons.ts (CODES_MUSIQUE), contrôlée par `npm run validate`.
ALTERATIONS = {"\u266f", "\u266d", "\u266e", "\U0001d12a", "\U0001d12b"} | {chr(c) for c in (*range(0x1D18F, 0x1D194), 0x1D110, 0x1D112)}
TITRE = re.compile(r"^\s*\{\s*(?:title|subtitle)\s*:\s*(.*?)\s*\}\s*$", re.M)


def latin() -> set[str]:
    return {chr(c) for a, b in PLAGES for c in range(a, b + 1)}


# Les lettres du pinyin et des langues d'Europe : le PDF écrit le pinyin dans Source Han Sans.
LATIN_PDF = {chr(c) for c in range(0x100, 0x250)}
CARACTERES_TS = RACINE / "src" / "lib" / "pdf" / "caracteres.ts"


def pour_le_pdf(source: Path, sortie: Path, caracteres: set[str]) -> None:
    """TTF réduit pour react-pdf : mêmes dessins, mêmes chasses."""
    texte = "".join(sorted(caracteres - {"\n", "\r", "\t"}))
    subprocess.run(["pyftsubset", str(source), f"--text={texte}", "--layout-features=*", "--no-hinting", f"--output-file={sortie}"], check=True)
    print(f"{sortie.name} : {sortie.stat().st_size // 1024} Ko ({len(texte)} caractères)")


def sous_ensemble(source: Path, sortie: Path, caracteres: set[str]) -> None:
    texte = "".join(sorted(caracteres - {"\n", "\r", "\t"}))
    subprocess.run(
        [
            "pyftsubset", str(source), f"--text={texte}", "--layout-features=*",
            "--flavor=woff2", f"--output-file={sortie}",
        ],
        check=True,
    )
    print(f"{sortie.name} : {sortie.stat().st_size // 1024} Ko ({len(texte)} caractères)")


def main() -> None:
    corps = set()
    titres = set()
    for f in CHO:
        t = f.read_text(encoding="utf-8")
        corps |= set(t)
        for m in TITRE.finditer(t):
            titres |= set(m.group(1))
    for f in LOCALES:
        corps |= set(f.read_text(encoding="utf-8"))
    sous_ensemble(FONTS / "SourceHanSansCN-Medium.otf", FONTS / "SourceHanSansCN-Medium-sub.woff2", corps | latin())
    sous_ensemble(FONTS / "KaiTi.ttf", FONTS / "KaiTi-titres.woff2", titres | latin() | {c.upper() for c in titres} | {c.lower() for c in titres})
    # PDF (audit du 30/12/2026, n° 189) : 22 Mo de polices entières pour un chant. La liste des caractères chinois portés
    # par LES DEUX polices part dans le code : un autre caractère fait revenir à la police entière.
    communs = set.intersection(*({chr(c) for c in TTFont(FONTS / f).getBestCmap()} for f in ("SourceHanSansCN-Light.ttf", "KaiTi.ttf")))
    # Un texte libre qui contient du chinois s'écrit tout entier dans Source Han Sans : ses signes (↑ ♭ ① ●…) y sont tous.
    signes = {chr(c) for f in ("SourceHanSansCN-Light.ttf", "KaiTi.ttf") for c in TTFont(FONTS / f).getBestCmap() if 0x20 <= c < 0x2E80}
    pdf = corps | latin() | LATIN_PDF | signes
    pour_le_pdf(FONTS / "SourceHanSansCN-Light.ttf", FONTS / "SourceHanSansCN-Light-pdf.ttf", pdf)
    pour_le_pdf(FONTS / "KaiTi.ttf", FONTS / "KaiTi-pdf.ttf", pdf)
    chinois = "".join(sorted(c for c in pdf & communs if ord(c) >= 0x2E80))
    CARACTERES_TS.write_text(
        "// Écrit par scripts/build-fonts.py : les caractères chinois des polices réduites du PDF. Ne pas modifier à la main.\n"
        f"export const CARACTERES_PDF = {json.dumps(chinois, ensure_ascii=False)};\n", encoding="utf-8")
    # Les altérations du cours d'Harmonie (harmonie-4) : ♯ ♭ ♮ 𝄪 𝄫, absents de Windows et d'Android pour les deux derniers ; et les tampons d'AN-5.
    sous_ensemble(FONTS / "NotoMusic-Regular.ttf", FONTS / "NotoMusic-alterations.woff2", ALTERATIONS)


if __name__ == "__main__":
    sys.exit(main())
