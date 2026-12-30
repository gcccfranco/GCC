"use client"

import * as React from "react"
import { Drawer as DrawerPrimitive } from "vaul"

import { cn } from "@/lib/utils"
import { RetenirFocus, triEnCours } from "@/components/ui/dialog"

const Drawer = ({
  // vaul empêche sinon le focus d'entrer dans la feuille.
  autoFocus = true,
  // iOS : le repositionnement des champs par vaul casse l'affichage à
  // l'ouverture du clavier (page blanche, feuille déplacée/déformée) —
  // on laisse le navigateur faire défiler le champ ciblé lui-même.
  repositionInputs = false,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Root>) => (
  <DrawerPrimitive.Root
    autoFocus={autoFocus}
    repositionInputs={repositionInputs}
    {...props}
  />
)
Drawer.displayName = "Drawer"

const DrawerTrigger = DrawerPrimitive.Trigger

const DrawerPortal = DrawerPrimitive.Portal

const DrawerClose = DrawerPrimitive.Close

const DrawerOverlay = React.forwardRef<
  React.ElementRef<typeof DrawerPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DrawerPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DrawerPrimitive.Overlay
    ref={ref}
    className={cn("fixed inset-0 z-50 bg-black/35", className)}
    {...props}
  />
))
DrawerOverlay.displayName = DrawerPrimitive.Overlay.displayName

/** Le panneau d'un tiroir et son focus : à l'ouverture il va à la feuille elle-même (un champ ouvrirait le clavier de
 *  l'iPhone pendant qu'elle monte ; un `autoFocus` dans le contenu l'emporte), à la fermeture il revient à ce qui
 *  l'avait. Une feuille qui passe son `onOpenAutoFocus` ou son `onCloseAutoFocus` garde la main. */
const DrawerPanneau = React.forwardRef<
  React.ElementRef<typeof DrawerPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DrawerPrimitive.Content>
>(({ className, children, onOpenAutoFocus, onCloseAutoFocus, onEscapeKeyDown, ...props }, ref) => {
  const avant = React.useRef<Element | null>(null)
  return (
    <DrawerPrimitive.Content
      ref={ref}
      className={cn("outline-none", className)}
      onOpenAutoFocus={onOpenAutoFocus ?? ((e) => {
        e.preventDefault()
        ;(e.currentTarget as HTMLElement).focus({ preventScroll: true })
      })}
      onEscapeKeyDown={(e) => {
        onEscapeKeyDown?.(e)
        if (triEnCours()) e.preventDefault()
      }}
      onCloseAutoFocus={(e) => {
        onCloseAutoFocus?.(e)
        if (e.defaultPrevented) return
        e.preventDefault()
        const el = avant.current
        if (el instanceof HTMLElement && el.isConnected && el !== document.body) el.focus()
      }}
      {...props}
    >
      <RetenirFocus avantRef={avant} />
      {children}
    </DrawerPrimitive.Content>
  )
})
DrawerPanneau.displayName = "DrawerPanneau"

const DrawerContent = React.forwardRef<
  React.ElementRef<typeof DrawerPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DrawerPrimitive.Content> & {
    overlayClassName?: string
    /** Feuille de formulaire : flotte à 7,5 % du bas, 560 px, sans poignée. */
    formulaire?: boolean
  }
>(({ className, overlayClassName, formulaire, children, ...props }, ref) => (
  <DrawerPortal>
    <DrawerOverlay className={overlayClassName} />
    <DrawerPanneau
      ref={ref}
      className={cn(
        "fixed inset-x-0 bottom-0 z-50 mt-24 flex h-auto flex-col rounded-t-xl bg-background dark:bg-[hsl(var(--raised))] [box-shadow:var(--shadow-flottant)]",
        formulaire && "inset-x-0 mx-auto mt-0 w-[560px] max-w-[calc(100vw-2rem)] max-h-[85dvh] bottom-[7.5dvh] rounded-2xl after:hidden",
        className
      )}
      {...props}
    >
      {!formulaire && <div className="mx-auto mt-4 h-[5px] w-9 shrink-0 rounded-full bg-muted-foreground/30" />}
      {children}
    </DrawerPanneau>
  </DrawerPortal>
))
DrawerContent.displayName = "DrawerContent"

const DrawerHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn("grid gap-1.5 p-4 text-center sm:text-left", className)}
    {...props}
  />
)
DrawerHeader.displayName = "DrawerHeader"

const DrawerFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn("mt-auto flex flex-col gap-2 p-4", className)}
    {...props}
  />
)
DrawerFooter.displayName = "DrawerFooter"

const DrawerBarre = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn("shrink-0 flex items-center justify-end gap-2 border-t border-border px-4 pt-3 pb-[max(0.75rem,var(--sab))]", className)}
    {...props}
  />
)
DrawerBarre.displayName = "DrawerBarre"

const DrawerTitle = React.forwardRef<
  React.ElementRef<typeof DrawerPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DrawerPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DrawerPrimitive.Title
    ref={ref}
    className={cn(
      "text-lg font-semibold leading-none tracking-tight",
      className
    )}
    {...props}
  />
))
DrawerTitle.displayName = DrawerPrimitive.Title.displayName

const DrawerDescription = React.forwardRef<
  React.ElementRef<typeof DrawerPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DrawerPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DrawerPrimitive.Description
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
))
DrawerDescription.displayName = DrawerPrimitive.Description.displayName

export {
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerTrigger,
  DrawerClose,
  DrawerPanneau,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerBarre,
  DrawerTitle,
  DrawerDescription,
}
