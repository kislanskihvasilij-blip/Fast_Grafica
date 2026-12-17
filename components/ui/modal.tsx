import * as Dialog from "@radix-ui/react-dialog"
import { X } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
export function Modal({
  title,
  large,
  children,
  close,
  busy,
  error,
}: {
  title: string
  large?: boolean
  children: ReactNode
  close: () => void
  busy: boolean
  error: string
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v && !busy) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="shade" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn("modal", large && "large")}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            ;(e.currentTarget as HTMLElement)?.focus()
          }}
        >
          <div className="modal-top">
            {large ? (
              <Dialog.Title asChild>
                <h1>{title}</h1>
              </Dialog.Title>
            ) : (
              <Dialog.Title>{title}</Dialog.Title>
            )}
            <Dialog.Close className="round" disabled={busy} aria-label="Закрыть">
              <X />
            </Dialog.Close>
          </div>
          {busy && (
            <div className="busy" role="status">
              Обрабатываем…
            </div>
          )}
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          <div className="modal-body" aria-busy={busy} inert={busy}>
            {children}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
