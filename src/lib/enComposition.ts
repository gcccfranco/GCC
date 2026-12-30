import type { KeyboardEvent } from "react"

/** La touche appartient à la saisie en cours (pinyin, accents) : Entrée ou Échap y choisit un mot, elle ne valide ni
 *  n'annule le champ. 229 : Safari, dont `isComposing` retombe avant la touche. */
export const enComposition = (e: KeyboardEvent): boolean => e.nativeEvent.isComposing || e.keyCode === 229
