"use client"

// Bollard UI — type-to-confirm · MIT licence · https://bollard-ui.vercel.app/components/type-to-confirm

import * as React from "react"
import { CircleAlert, LoaderCircle, TriangleAlert } from "lucide-react"

import { cn } from "@/lib/utils"
import { BlastRadiusChip, ConsequenceSentence, FieldNotice, IrreversibilityMeter, mapFieldState } from "@/registry/default/field-hazard-status/field-hazard-status"

/** How many leading characters of `typed` match `phrase` exactly. */
export function matchedLength(typed: string, phrase: string) {
  let i = 0
  while (i < typed.length && i < phrase.length && typed[i] === phrase[i]) i++
  return i
}

export interface TypeToConfirmProps extends Omit<React.ComponentProps<"dialog">, "open" | "title"> {
  /** Controlled open state. */
  open?: boolean
  /** Initial open state when uncontrolled. */
  defaultOpen?: boolean
  /** Called when the dialog opens or closes. */
  onOpenChange?: (open: boolean) => void
  /** The exact phrase the user has to type, e.g. the repository name. */
  phrase: string
  /** Dialog title. */
  title?: React.ReactNode
  /** Dialog description: what will be deleted and what can't be undone. */
  description?: React.ReactNode
  /** Runs when the user confirms. Return a promise to show a pending state; a rejection keeps the dialog open with its message. */
  onConfirm: () => void | Promise<void>
  /** Label for the input. Receives the phrase, already styled. */
  instruction?: (phrase: React.ReactNode) => React.ReactNode
  /** Shown under the input once the typing stops matching. */
  mismatchHint?: string
  /** Label of the confirm button. */
  confirmLabel?: React.ReactNode
  /** Confirm label while onConfirm runs. */
  pendingLabel?: React.ReactNode
  /** Label of the Cancel button. */
  cancelLabel?: React.ReactNode
  /** Fallback when `onConfirm` rejects without an Error message. */
  errorMessage?: string
}

const button =
  "inline-flex h-9 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium whitespace-nowrap shadow-xs outline-none transition-[color,background-color,box-shadow] focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"

/**
 * GitHub-style "danger zone" dialog: the confirm button stays locked until
 * the user types the exact phrase, so a reflexive Enter can't delete the
 * wrong thing. The phrase lights up character by character as it matches and
 * a typo is flagged the moment it happens. Built on the native <dialog>, so
 * focus trapping, Escape and the top layer come from the browser.
 */
export function TypeToConfirm({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  phrase,
  title = "Are you absolutely sure?",
  description = "This action cannot be undone.",
  onConfirm,
  instruction = (p) => <>Type {p} to confirm.</>,
  mismatchHint = "That doesn't match yet. Check for typos.",
  confirmLabel = "Delete",
  pendingLabel = "Deleting…",
  cancelLabel = "Cancel",
  errorMessage = "That didn't go through. Try again.",
  className,
  ...props
}: TypeToConfirmProps) {
  const dialogRef = React.useRef<HTMLDialogElement>(null)
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen)
  const open = openProp ?? uncontrolledOpen
  const [typed, setTyped] = React.useState("")
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string>()
  const id = React.useId()

  const setOpen = (next: boolean) => {
    if (openProp === undefined) setUncontrolledOpen(next)
    onOpenChange?.(next)
  }

  React.useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      setTyped("")
      setError(undefined)
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  const value = typed.trim()
  const matches = value === phrase
  const matched = matchedLength(value, phrase)
  const mismatch = value.length > 0 && matched < value.length
  const uiState = mapFieldState({ pending, failed: Boolean(error) || mismatch, warning: open && !matches, passed: matches })

  const handleConfirm = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!matches || pending) return
    setPending(true)
    setError(undefined)
    try {
      await onConfirm()
      setOpen(false)
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : errorMessage)
    } finally {
      setPending(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      data-slot="type-to-confirm"
      data-ui-state={uiState}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      onClose={() => open && setOpen(false)}
      onCancel={(event) => pending && event.preventDefault()}
      // Clicking the backdrop (the dialog element itself) closes it.
      onClick={(event) => event.target === event.currentTarget && !pending && setOpen(false)}
      className={cn(
        "m-auto w-[calc(100%-2rem)] max-w-md overflow-hidden rounded-xl border bg-background p-0 text-foreground shadow-xl backdrop:bg-black/50 backdrop:backdrop-blur-[2px]",
        className,
      )}
      {...props}
    >
      <form onSubmit={handleConfirm} className="flex flex-col gap-4 p-6">
        <div className="flex gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-destructive/10 text-destructive">
            <TriangleAlert className="size-4.5" aria-hidden />
          </span>
          <div className="min-w-0 space-y-1">
            <h2 id={`${id}-title`} className="text-base font-semibold">
              {title}
            </h2>
            <div id={`${id}-description`} className="space-y-2 text-sm text-muted-foreground">
              <ConsequenceSentence state="failed">{description}</ConsequenceSentence>
              <BlastRadiusChip tone="failed" label={phrase} />
              <IrreversibilityMeter value={1} label="Can't be undone" />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor={`${id}-input`} className="block text-sm">
            {instruction(
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[13px] font-semibold break-all">
                <span className="text-emerald-700 dark:text-emerald-400">{phrase.slice(0, matched)}</span>
                {phrase.slice(matched)}
              </code>,
            )}
          </label>
          <input
            id={`${id}-input`}
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            value={typed}
            disabled={pending}
            aria-invalid={mismatch || undefined}
            aria-describedby={`${id}-hint`}
            onChange={(event) => setTyped(event.target.value)}
            className="mt-2 h-9 w-full rounded-md border bg-transparent px-3 font-mono text-sm shadow-xs outline-none transition-[color,box-shadow,border-color] duration-150 hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/45 disabled:opacity-50 aria-invalid:border-destructive dark:bg-input/30 motion-reduce:transition-none"
          />
          <div id={`${id}-hint`} aria-live="polite" className="mt-1.5 min-h-4">
            {mismatch && (
              <FieldNotice state="failed" icon={<CircleAlert />}>
                {mismatchHint}
              </FieldNotice>
            )}
          </div>
        </div>

        {error && (
          <div role="alert" className="-mt-2">
            <FieldNotice state="failed">{error}</FieldNotice>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={pending}
            onClick={() => setOpen(false)}
            className={cn(
              button,
              "border bg-background transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.2,0.9,0.3,1)] hover:bg-accent active:scale-[0.97] dark:border-input dark:bg-input/30 dark:hover:bg-input/50 motion-reduce:transition-none motion-reduce:transform-none",
            )}
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            // aria-disabled keeps the button discoverable; the submit handler ignores it until the phrase matches.
            aria-disabled={!matches || pending || undefined}
            aria-busy={pending || undefined}
            className={cn(
              button,
              "bg-destructive text-white transition-[background-color,opacity,transform] duration-150 ease-[cubic-bezier(0.2,0.9,0.3,1)] hover:bg-destructive/90 active:scale-[0.97] dark:bg-destructive/60 dark:hover:bg-destructive/70 aria-busy:cursor-progress motion-reduce:transition-none motion-reduce:transform-none",
              !matches && "cursor-not-allowed opacity-50 hover:bg-destructive active:scale-100 dark:hover:bg-destructive/60",
            )}
          >
            {pending && <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}
            {pending ? pendingLabel : confirmLabel}
          </button>
        </div>
      </form>
      <div
        aria-hidden
        className="h-1.5 w-full bg-[repeating-linear-gradient(-45deg,rgb(220_38_38/0.75)_0_8px,rgb(220_38_38/0.15)_8px_16px)] dark:bg-[repeating-linear-gradient(-45deg,rgb(248_113_113/0.65)_0_8px,rgb(248_113_113/0.12)_8px_16px)]"
      />
    </dialog>
  )
}
