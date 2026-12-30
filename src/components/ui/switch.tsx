"use client"

import * as React from "react"
import * as SwitchPrimitives from "@radix-ui/react-switch"

import { cn } from "@/lib/utils"

// Un seul dessin d'interrupteur pour tout le site (44 × 24, pastille de 20). Le lieu ne change que ses couleurs, par trois
// variables : `--interrupteur` (allumé), `--interrupteur-eteint`, `--interrupteur-bouton`.
const PISTE =
  "inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-transparent transition-colors data-[state=checked]:bg-[color:var(--interrupteur,hsl(var(--primary)))] data-[state=unchecked]:bg-[color:var(--interrupteur-eteint,hsl(var(--input)))]"
const BOUTON =
  "pointer-events-none block h-5 w-5 rounded-full bg-[color:var(--interrupteur-bouton,hsl(var(--background)))] shadow-lg ring-0 transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0"

/** Les panneaux toujours sombres de GCC Louange : le vert d'iOS, bouton blanc. */
export const INTERRUPTEUR_NUIT = "[--interrupteur:#30d158] [--interrupteur-eteint:#48484a] [--interrupteur-bouton:#fff]"
/** Le mode louange : la couleur des icônes, choisie par la personne. */
export const INTERRUPTEUR_LOUANGE = "[--interrupteur:var(--couleur-icones)] [--interrupteur-eteint:hsl(var(--muted-foreground)/0.4)]"

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitives.Root
    className={cn(
      PISTE,
      "peer cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
    ref={ref}
  >
    <SwitchPrimitives.Thumb className={BOUTON} />
  </SwitchPrimitives.Root>
))
Switch.displayName = SwitchPrimitives.Root.displayName

/** Le même dessin sans le bouton : dans une ligne qui est elle-même le `role="switch"`. */
export function DessinInterrupteur({ allume, className }: { allume: boolean; className?: string }) {
  const etat = allume ? "checked" : "unchecked"
  return (
    <span aria-hidden="true" data-state={etat} className={cn(PISTE, className)}>
      <span data-state={etat} className={BOUTON} />
    </span>
  )
}

export { Switch }
