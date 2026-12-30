#!/usr/bin/env python3
"""Pose les accords transposés par-dessus une partition 简谱.

Les chiffres ne bougent jamais : le 简谱 est invariant par transposition,
seuls le libellé `1=X` et les accords changent. On efface donc uniquement
les étiquettes d'accords détectées et on les redessine dans la tonalité
cible, à la même position.

Usage (depuis scripts/jianpu/) :
    python3 overlay.py 何等恩典 A       # rendu en La
    python3 overlay.py 何等恩典 A --diag  # + cadres de contrôle

Sortie : scripts/jianpu/debug/<slug>-<tonalite>.png
"""

from __future__ import annotations

import json
import os
import re
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
IMAGES = os.path.join(HERE, "..", "..", "public", "jianpu")
OUT = os.path.join(HERE, "debug")

SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
FLAT = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"]
# tonalités qui s'écrivent avec des bémols
FLAT_KEYS = {"F", "Bb", "Eb", "Ab", "Db", "Gb", "Dm", "Gm", "Cm", "Fm", "Bbm", "Ebm"}
# Degrés épelés en bémol même dans une tonalité à dièses : b3, b6 et b7 (Bb en
# Do, et non A#). Miroir de FLAT_DEGREES dans src/lib/transpose.ts.
FLAT_DEGREES = {3, 8, 10}

FONT_CANDIDATES = [
    "/System/Library/Fonts/Supplemental/Times New Roman.ttf",
    "/System/Library/Fonts/Supplemental/Georgia.ttf",
    "/Library/Fonts/Times New Roman.ttf",
    "/System/Library/Fonts/Supplemental/Arial.ttf",
]


# Le libellé du titre porte des hanzi (« （D调） ») et des parenthèses pleine
# chasse. Times New Roman ne les couvre pas : sans fonte chinoise le rendu
# de contrôle affiche des tofus, et un contrôle illisible ne contrôle rien.
CJK_CANDIDATES = [
    "/System/Library/Fonts/Hiragino Sans GB.ttc",
    "/System/Library/Fonts/STHeiti Medium.ttc",
    "/System/Library/Fonts/Supplemental/Songti.ttc",
]


def load_font(size: int, cjk: bool = False):
    for path in (CJK_CANDIDATES if cjk else []) + FONT_CANDIDATES:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def note_index(note: str) -> int:
    for table in (SHARP, FLAT):
        if note in table:
            return table.index(note)
    raise ValueError(f"note inconnue : {note}")


# Relatif majeur d'une tonalité mineure : il décide de l'orthographe
# (miroir de spellingKey, src/lib/transpose.ts).
RELATIVE_MAJOR = {"Cm": "Eb", "C#m": "E", "Dm": "F", "Ebm": "Gb", "Em": "G", "Fm": "Ab",
                  "F#m": "A", "Gm": "Bb", "G#m": "B", "Am": "C", "Bbm": "Db", "Bm": "D"}
MINOR_KEYS = list(RELATIVE_MAJOR)


def spelling_key(key: str) -> str:
    if re.match(r"^[A-G][#b]?m$", key):
        return RELATIVE_MAJOR[MINOR_KEYS[note_index(key[:-1])]]
    return key


def transpose_note(note: str, semitones: int, target_key: str, bass: bool = False, root: str = "") -> str:
    """`bass` : la basse suit la fondamentale (`root`, déjà transposée) si celle-ci est
    bémolisée ; sinon seul le b7 de la tonalité est bémolisé, sauf tierce majeure de
    l'accord (Gm/Bb en Do, F#/A#) — miroir de transposeChord."""
    target_key = spelling_key(target_key)
    idx = (note_index(note) + semitones) % 12
    tonic = note_index(target_key)
    if target_key in FLAT_KEYS:
        return FLAT[idx]
    if bass:
        if root[1:2] == "b":
            return FLAT[idx]
        if (idx - tonic) % 12 == 10 and root and (idx - note_index(root)) % 12 != 4:
            return FLAT[idx]
        return SHARP[idx]
    if (idx - tonic) % 12 in FLAT_DEGREES:
        return FLAT[idx]
    return SHARP[idx]


CHORD_RE = re.compile(r"^([A-G][#b]?)(.*)$")

LETTERS = "CDEFGAB"
MINOR_QUALITY = re.compile(r"^(m(?!aj)|-|dim|°|ø)")


def third_name(root: str, quality: str, bass_idx: int) -> str | None:
    """Nom de la tierce quand la basse en est une : deux lettres au-dessus de la
    fondamentale (A/C# en Fa, jamais A/Db) ; `None` sinon, ou pour E#, B#, Cb,
    Fb — miroir de `nomDeTierce` (src/lib/transpose.ts)."""
    if (bass_idx - note_index(root)) % 12 != (3 if MINOR_QUALITY.match(quality) else 4):
        return None
    letter = LETTERS[(LETTERS.index(root[0]) + 2) % 7]
    for name in (letter, letter + "#", letter + "b"):
        if name not in ("E#", "B#", "Cb", "Fb") and note_index(name) % 12 == bass_idx:
            return name
    return None


def transpose_chord(chord: str, semitones: int, target_key: str) -> str:
    # Parenthèses (accord optionnel sur la gravure) : transposer le contenu,
    # garder les parenthèses. Elles arrivent **dépareillées** quand une
    # rangée entière est parenthésée — « (Em7 … A7) » se découpe en amas, et
    # le premier porte la parenthèse ouvrante seule. Le client le gère déjà
    # (`transposeChord`, src/lib/transpose.ts) ; sans ça, le rendu de
    # contrôle laissait cet accord dans l'ancienne tonalité alors que la
    # page en production était juste — un faux positif du contrôle, aussi
    # coûteux qu'un vrai défaut manqué.
    if chord.startswith("("):
        return "(" + transpose_chord(chord[1:], semitones, target_key)
    if chord.endswith(")"):
        return transpose_chord(chord[:-1], semitones, target_key) + ")"
    if "/" in chord:
        left, right = chord.split("/", 1)
        new_left = transpose_chord(left, semitones, target_key)
        m = CHORD_RE.match(new_left)
        if m and semitones % 12 and re.fullmatch(r"[A-G][#b]?", right):
            third = third_name(m[1], m[2], (note_index(right) + semitones) % 12)
            if third:
                return f"{new_left}/{third}"
        return f"{new_left}/{transpose_note(right, semitones, target_key, bass=True, root=new_left)}"
    m = CHORD_RE.match(chord)
    if not m:
        return chord
    root, suffix = m.groups()
    return transpose_note(root, semitones, target_key) + suffix


# Séparateurs d'une étiquette : tout ce qui n'est pas ASCII (les hanzi
# « 或 », « 代替 », « 先 »/« 后 », les crochets pleine chasse 【 】), les blancs
# et la barre de mesure.
LABEL_SPLIT = re.compile(r"([^\x00-\x7f]+|[\s|]+)")

# Ce qui a *la forme* d'un accord, testé sur le jeton entier. Volontairement
# plus strict que `transpose_chord`, qui accepte n'importe quoi derrière la
# fondamentale : ici on découpe une ligne de texte, et il faut pouvoir dire
# « ce jeton n'est pas un accord » — sans quoi le « D » de « D.S. al Fine »
# partirait en « D# ».
#
# L'enrichissement entre parenthèses accepte une lettre : `Adim(9)` passait,
# `Am(maj7)` non — et restait donc verbatim dès qu'il partageait une étiquette
# avec un autre accord. Vérifié sur les 3 544 étiquettes publiées, aux douze
# transpositions : la grammaire élargie n'en change **aucune** (itération 37).
CHORD_TOKEN = re.compile(
    r"^(?:\(?[A-G][#b]?(?:maj|min|sus|add|dim|aug|alt|M|m|Δ|ø|°|\+|-)*\d*"
    r"(?:[b#]\d+)?(?:\((?:maj|min|add|sus|dim|aug)?[b#]?\d+\))?(?:sus\d?|add\d?)?"
    r"(?:/[A-G][#b]?)?"
    # Une **basse seule** : les gravures écrivent une ligne de basse
    # descendante en ne répétant pas l'accord — « D/F#  /F  B/D# ». Sans
    # cette branche, le « /F » restait dans l'ancienne tonalité au milieu
    # d'une étiquette dont le reste était transposé (itération 37).
    r"|/[A-G][#b]?)\)?$"
)

# Parenthèses et crochets qui décorent un jeton sans en faire partie.
EDGE_BRACKETS = re.compile(r"^([()\[\]]*)(.*?)([()\[\]]*)$")


# Une parenthèse ouvrante suivie d'une note ou d'une basse seule commence un
# **autre** accord : « B/D#(G#) », « C(/B) ». Les enrichissements qui font
# partie de l'accord s'ouvrent sur une minuscule, un chiffre ou une altération
# (`Am(maj7)`, `Adim(9)`, `C7(#9)`) et n'y répondent pas.
PAREN_CHORD = re.compile(r"(?=\(/?[A-G])")


def _transpose_paren_group(run: str, semitones: int, target_key: str):
    """« B/D#(G#) », gravé sans blanc : lu comme un seul accord, il rendait
    « C/D#(G#) » côté client — à moitié transposé, et plausible — et faisait
    lever `transpose_chord` ici (itération 62). On découpe devant chaque
    parenthèse d'accord, et on ne rend le découpage que si **chaque** morceau
    a été réécrit ; sinon `None`, et l'étiquette suit le chemin d'avant."""
    pieces = [p for p in PAREN_CHORD.split(run) if p]
    if len(pieces) < 2:
        return None
    out = [_transpose_run(p, semitones, target_key) for p in pieces]
    return "".join(out) if all(o != p for o, p in zip(out, pieces)) else None


def _transpose_run(run: str, semitones: int, target_key: str) -> str:
    if not run:
        return run
    if CHORD_TOKEN.match(run):
        return transpose_chord(run, semitones, target_key)
    group = _transpose_paren_group(run, semitones, target_key)
    if group is not None:
        return group
    # Parenthèse orpheline collée au jeton : le « Dm( » de « Dm(或Bb) ». On
    # ne la pèle qu'en second recours, sinon « Adim(9) » — dont la
    # parenthèse *fait* partie de l'accord — se ferait amputer.
    m = EDGE_BRACKETS.match(run)
    if m:
        lead, core, tail = m.groups()
        if core and CHORD_TOKEN.match(core):
            return lead + transpose_chord(core, semitones, target_key) + tail
    return run


def transpose_label(text: str, semitones: int, target_key: str) -> str:
    """Transpose une **étiquette entière** : une ligne de texte qui contient
    des accords, et pas seulement un accord isolé.

    Le modèle « une étiquette = un accord » ne savait pas rendre ce que les
    gravures écrivent vraiment : `F或F/Eb`, `Gm代替Bb`, `先F后F#dim`, un
    groupe `(F C/E D)` noyé dans une ligne de paroles, une ligne d'intro
    entière `【前奏 | G D/F# | … | D】`. Ces étiquettes-là restaient dans
    l'ancienne tonalité à côté d'accords transposés — une page à deux
    tonalités, ce qui est pire que pas de calque du tout.

    Découper l'image de l'amas ne marche pas (l'arc de liaison soude les
    glyphes, le hanzi colle aux lettres) : on réécrit **le texte entier**,
    jeton par jeton, en laissant verbatim ce qui n'est pas un accord.

    Une étiquette sans séparateur repasse telle quelle par
    `transpose_chord` : les milliers d'étiquettes déjà publiées gardent
    exactement le rendu qu'elles avaient, y compris les formes que la
    grammaire stricte refuserait (`Am(maj7`). Elle ne passait donc **pas**
    par les crochets de bord de `_transpose_run`, et un accord de
    remplacement écrit entre crochets — `[Gm]`, sur 一粒麦子 — ressortait
    verbatim au milieu d'une rangée transposée (itération 43). On ne pèle
    qu'en **second recours**, quand `transpose_chord` a rendu le texte
    inchangé : à un décalage non nul, un accord qu'il a su lire change
    toujours de nom, donc l'égalité vaut échec.

    Miroir exact de `transposeLabel` dans `src/lib/transpose.ts`. Les deux
    doivent bouger ensemble, comme `access.ts` et `firestore.rules`.
    """
    parts = LABEL_SPLIT.split(text)
    if len(parts) == 1:
        group = _transpose_paren_group(text, semitones, target_key)
        if group is not None:
            return group
        direct = transpose_chord(text, semitones, target_key)
        if direct != text:
            return direct
        m = EDGE_BRACKETS.match(text)
        if m:
            lead, core, tail = m.groups()
            if core and CHORD_TOKEN.match(core):
                return lead + transpose_chord(core, semitones, target_key) + tail
        return text
    return "".join(
        part if i % 2 else _transpose_run(part, semitones, target_key)
        for i, part in enumerate(parts)
    )


def render(slug: str, target_key: str, diag: bool = False) -> str:
    """Rend le calque **tel que le client le rendra**.

    La source est `public/jianpu/chords.json`, pas la vérité terrain : c'est
    exactement ce que le navigateur reçoit, donc le seul contrôle qui dise
    quelque chose sur ce que verra l'utilisateur.
    """
    data = json.load(open(os.path.join(IMAGES, "chords.json"), encoding="utf8"))
    entry = data.get(slug)
    if not entry:
        raise SystemExit(f"pas de calque pour {slug} — lancer build-chords.py")
    semitones = (note_index(target_key) - note_index(entry["printedKey"])) % 12

    path = os.path.join(IMAGES, f"{slug}-p1.webp")
    im = Image.open(path).convert("RGB")
    dr = ImageDraw.Draw(im)

    # La taille PIL est un cadratin : la hauteur de capitale n'en fait
    # qu'environ 70 %. Pour retrouver l'oeil de l'original il faut donc
    # demander nettement plus que la hauteur de rangée.
    font = load_font(int(entry["labelH"] * 1.35))
    # Une étiquette qui porte un hanzi (« F或F/Eb », « Gm代替Bb ») ne se
    # trace pas dans Times New Roman : le contrôle afficherait des tofus, et
    # un contrôle illisible ne contrôle rien. Même raison que pour le
    # libellé de titre, même fonte de repli.
    font_cjk = load_font(int(entry["labelH"] * 1.35), cjk=True)
    for label in entry["labels"]:
        x0, y0 = label["x"], label["y"]
        x1, y1 = x0 + label["w"] - 1, y0 + label["h"] - 1
        # Efface l'étiquette d'origine. On monte plus haut qu'on ne
        # descend : les dièses et les exposants (maj7, add2) dépassent
        # par le haut, alors que sous la rangée commencent les chiffres.
        dr.rectangle([x0 - 3, y0 - 9, x1 + 4, y1 + 2], fill=(255, 255, 255))
        # Calage sur la ligne de base, pas sur le haut du cadre.
        text = transpose_label(label["c"], semitones, target_key)
        # `fh` : le corps propre à cette étiquette, quand elle n'est pas
        # gravée au corps de la page. Sans lui, une ligne d'intro réécrite
        # au corps des couplets déborde sur les crédits.
        own = label.get("fh")
        pair = (load_font(int(own * 1.35)), load_font(int(own * 1.35), cjk=True)) if own else (font, font_cjk)
        dr.text(
            (x0, y1),
            text,
            font=pair[1] if any(ord(ch) > 127 for ch in text) else pair[0],
            fill=(0, 0, 0),
            anchor="ls",
        )
        if diag:
            dr.rectangle([x0 - 3, y0 - 3, x1 + 3, y1 + 3], outline=(37, 99, 235), width=1)

    # Le libellé « 1=X » suit la transposition, comme chez le client
    # (JianpuSheet). Sans lui, le rendu de contrôle validait les accords
    # mais laissait le cadre du libellé invisible — on ne pouvait pas voir
    # un cadre mal mesuré avant le navigateur.
    kl = entry.get("keyLabel")
    if kl:
        x0, y0 = kl["x"], kl["y"]
        x1, y1 = x0 + kl["w"] - 1, y0 + kl["h"] - 1
        dr.rectangle([x0 - 3, y0 - 4, x1 + 4, y1 + 2], fill=(255, 255, 255))
        dr.text((x0, y1), f"1={target_key}",
                font=load_font(int(kl["h"] * 1.1)), fill=(0, 0, 0), anchor="ls")
        if diag:
            dr.rectangle([x0 - 3, y0 - 4, x1 + 4, y1 + 2], outline=(220, 38, 38), width=1)

    # La tonalité répétée dans le titre — « （D调） » — décrit cette page-ci
    # et suit donc la transposition, au même titre que « 1=X ».
    tk = entry.get("titleKey")
    if tk:
        x0, y0 = tk["x"], tk["y"]
        x1, y1 = x0 + tk["w"] - 1, y0 + tk["h"] - 1
        dr.rectangle([x0 - 3, y0 - 4, x1 + 4, y1 + 3], fill=(255, 255, 255))
        dr.text((x0, y1), f"（{target_key}调）",
                font=load_font(int(tk["h"] * 0.78), cjk=True), fill=(0, 0, 0), anchor="ls")
        if diag:
            dr.rectangle([x0 - 3, y0 - 4, x1 + 4, y1 + 3], outline=(220, 38, 38), width=1)

    os.makedirs(OUT, exist_ok=True)
    dest = os.path.join(OUT, f"{slug}-{target_key}.png")
    im.save(dest)
    print(f"  {slug} : {entry['printedKey']} → {target_key} ({semitones:+d} demi-tons) · "
          f"{len(entry['labels'])} accords posés → debug/{os.path.basename(dest)}")
    return dest


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) < 2:
        raise SystemExit("Usage: overlay.py <slug> <tonalité cible> [--diag]")
    render(args[0], args[1], diag="--diag" in sys.argv)
