"use client"

import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"

import { cn } from "@/lib/utils"

const Dialog = DialogPrimitive.Root
const DialogTrigger = DialogPrimitive.Trigger
const DialogClose = DialogPrimitive.Close
const DialogTitle = DialogPrimitive.Title
const DialogDescription = DialogPrimitive.Description

/** Monté avec le contenu, donc à l'ouverture : avant que le piège à focus ne déplace le focus. */
export function RetenirFocus({ avantRef }: { avantRef: React.MutableRefObject<Element | null> }) {
  React.useLayoutEffect(() => {
    avantRef.current = document.activeElement
  }, [avantRef])
  return null
}

/** Une ligne est saisie au clavier (dnd-kit) : Échap la repose, il ne ferme pas la fenêtre. */
export const triEnCours = () => !!document.querySelector('[aria-roledescription="sortable"][aria-pressed="true"]')

/** Voile et pile communs (comme le tiroir et la fenêtre de confirmation) : `z-50`, noir à 35 %.
 *  Sans `DialogTrigger` (ouverte par un état), Radix ne sait pas où rendre le focus : on retient
 *  l'élément qui l'avait à l'ouverture. */
/** Rend le focus à ce qui l'avait avant l'ouverture. Sauf si une autre feuille s'est ouverte entre-temps ailleurs (« Ici »
 *  ferme la fiche d'un accord et ouvre les idées d'harmonie) : un focus rendu dehors la refermerait. */
export function rendreFocus(el: Element | null) {
  if (!(el instanceof HTMLElement) || !el.isConnected || el === document.body) return
  const autre = document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')
  if (autre && !el.closest('[role="dialog"], [role="alertdialog"]')) return
  el.focus({ preventScroll: true })
}

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { overlayClassName?: string }
>(({ className, overlayClassName, children, onCloseAutoFocus, onEscapeKeyDown, ...props }, ref) => {
  const avant = React.useRef<Element | null>(null)
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay data-voile className={cn("fixed inset-x-0 bottom-0 top-[calc(-1*var(--sat))] z-50 bg-black/35", overlayClassName)} />
      <DialogPrimitive.Content
        ref={ref}
        aria-modal="true"
        className={cn("fixed z-50", className)}
        onEscapeKeyDown={(e) => {
          onEscapeKeyDown?.(e)
          if (triEnCours()) e.preventDefault()
        }}
        onCloseAutoFocus={(e) => {
          onCloseAutoFocus?.(e)
          if (e.defaultPrevented) return
          e.preventDefault()
          rendreFocus(avant.current)
        }}
        {...props}
      >
        <RetenirFocus avantRef={avant} />
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
})
DialogContent.displayName = DialogPrimitive.Content.displayName

export { Dialog, DialogTrigger, DialogClose, DialogContent, DialogTitle, DialogDescription }
