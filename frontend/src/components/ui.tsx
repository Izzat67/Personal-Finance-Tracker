import { useEffect, useRef, type ReactNode } from 'react'
import { useProfile } from '../api/hooks'
import { formatMoney } from '../lib/format'

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-3">
      <h1 className="font-serif text-3xl">{title}</h1>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

export function Money({ value, className = '' }: { value: string | number; className?: string }) {
  const currency = useProfile().data?.currency ?? 'MYR'
  return (
    <span className={`font-mono whitespace-nowrap tabular-nums ${className}`}>
      {formatMoney(value, currency)}
    </span>
  )
}

export function Loading() {
  return (
    <p role="status" className="py-10 text-sm text-faded">
      Loading…
    </p>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-rule px-4 py-10 text-sm text-faded">
      {children}
    </p>
  )
}

export function ErrorState({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <div role="alert" className="border-l-2 border-red py-2 pl-4 text-sm">
      <p>{error.message}</p>
      <button className="link mt-1" onClick={retry}>
        Retry
      </button>
    </div>
  )
}

interface Loadable<T> {
  data: T | undefined
  error: Error | null
  refetch: () => unknown
}

/** Loading and error states in one place; children only ever see data. */
export function Query<T>({
  query,
  children,
}: {
  query: Loadable<T>
  children: (data: T) => ReactNode
}) {
  if (query.data !== undefined) return children(query.data)
  if (query.error) return <ErrorState error={query.error} retry={() => query.refetch()} />
  return <Loading />
}

export function Field({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-red">{error}</span>}
    </label>
  )
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-rule bg-paper p-5 text-ink"
    >
      <h2 className="mb-4 font-serif text-xl">{title}</h2>
      {children}
    </dialog>
  )
}

export function FormActions({
  busy,
  onCancel,
  submit = 'Save',
}: {
  busy: boolean
  onCancel: () => void
  submit?: string
}) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <button type="button" className="btn" onClick={onCancel}>
        Cancel
      </button>
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {submit}
      </button>
    </div>
  )
}

export function ConfirmDialog({
  title,
  message,
  error,
  busy,
  onConfirm,
  onClose,
}: {
  title: string
  message: string
  error?: string
  busy: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          onConfirm()
        }}
        className="space-y-3"
      >
        <p className="text-sm">{message}</p>
        {error && (
          <p role="alert" className="text-sm text-red">
            {error}
          </p>
        )}
        <FormActions busy={busy} onCancel={onClose} submit="Delete" />
      </form>
    </Modal>
  )
}
