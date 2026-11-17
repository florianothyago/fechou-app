import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

/** Escala tipográfica de `globals.css` (UI-FUND-04 §A.1): sem isto o tailwind-merge trata `text-label` como cor e o descarta ao lado de `text-ink`. */
export const ESCALA_TEXTO = [
  "micro", "caption", "meta", "label", "body-sm", "body", "body-lg", "button",
  "title-sm", "title", "title-lg", "heading", "display-sm", "display", "display-lg", "hero",
] as const

const twMerge = extendTailwindMerge({ extend: { theme: { text: [...ESCALA_TEXTO] } } })

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
