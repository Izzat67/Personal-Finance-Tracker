import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { ApiError } from '../api/client'
import { useWrite } from '../api/hooks'

/** Create or update, showing the API's validation messages beside the matching fields. */
export function useSave<T extends FieldValues>(
  form: UseFormReturn<T>,
  resource: string,
  id: number | undefined,
  done: () => void,
) {
  const write = useWrite()

  function save(body: unknown) {
    write.mutate(
      {
        method: id ? 'PATCH' : 'POST',
        path: id ? `/${resource}/${id}/` : `/${resource}/`,
        body,
      },
      {
        onSuccess: done,
        onError: (error) => {
          if (!(error instanceof ApiError)) return
          for (const [field, message] of Object.entries(error.fields)) {
            if (field in form.getValues()) form.setError(field as Path<T>, { message })
          }
        },
      },
    )
  }

  const fields = write.error instanceof ApiError ? Object.keys(write.error.fields) : []
  const shownBesideField = fields.some((field) => field in form.getValues())
  return {
    save,
    busy: write.isPending,
    error: shownBesideField ? undefined : write.error?.message,
  }
}
