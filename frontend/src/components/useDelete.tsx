import { useState } from 'react'
import { useWrite } from '../api/hooks'
import { ConfirmDialog } from './ui'

/** Ask first, then delete. A refusal from the API stays visible in the dialog. */
export function useDelete(resource: string) {
  const [target, setTarget] = useState<{ id: number; label: string } | null>(null)
  const write = useWrite()

  function close() {
    setTarget(null)
    write.reset()
  }

  const dialog = target && (
    <ConfirmDialog
      title="Delete for good?"
      message={`${target.label} will be removed. This cannot be undone.`}
      error={write.error?.message}
      busy={write.isPending}
      onClose={close}
      onConfirm={() =>
        write.mutate({ method: 'DELETE', path: `/${resource}/${target.id}/` }, { onSuccess: close })
      }
    />
  )

  return { ask: (id: number, label: string) => setTarget({ id, label }), dialog }
}
