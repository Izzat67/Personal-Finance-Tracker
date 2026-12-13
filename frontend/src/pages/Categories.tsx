import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import { useCategories, useWrite } from '../api/hooks'
import type { Category, Flow } from '../api/types'
import { useDelete } from '../components/useDelete'
import { useSave } from '../components/useSave'
import { Field, FormActions, Modal, PageHeader, Query } from '../components/ui'
import { categorySchema } from '../lib/schemas'

function CategoryForm({ category, onClose }: { category?: Category; onClose: () => void }) {
  const form = useForm<z.infer<typeof categorySchema>>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: category?.name ?? '', type: category?.type ?? 'expense' },
  })
  const { save, busy, error } = useSave(form, 'categories', category?.id, onClose)

  return (
    <Modal title={category ? 'Rename category' : 'New category'} onClose={onClose}>
      <form onSubmit={form.handleSubmit(save)} className="space-y-3" noValidate>
        <Field label="Name" error={form.formState.errors.name?.message}>
          <input className="input" autoFocus {...form.register('name')} />
        </Field>
        {!category && (
          <Field label="Type">
            <select className="input" {...form.register('type')}>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </Field>
        )}
        {error && <p className="text-sm text-red">{error}</p>}
        <FormActions busy={busy} onCancel={onClose} />
      </form>
    </Modal>
  )
}

export function Categories() {
  const categories = useCategories()
  const write = useWrite()
  const remove = useDelete('categories')
  const [editing, setEditing] = useState<Category | 'new' | null>(null)

  const column = (rows: Category[], type: Flow, title: string) => (
    <section>
      <h2 className="border-b border-ink pb-2 font-serif text-lg">{title}</h2>
      <ul>
        {rows
          .filter((row) => row.type === type)
          .map((row) => (
            <li
              key={row.id}
              className="flex min-h-11 items-center justify-between gap-3 border-b border-rule py-2 text-sm"
            >
              <span className={row.is_archived ? 'text-faded line-through' : ''}>{row.name}</span>
              {row.is_default ? (
                <span className="text-xs text-faded">
                  {row.excluded_from_reports ? 'Left out of reports' : 'Built in'}
                </span>
              ) : (
                <span className="flex gap-3">
                  <button className="link" onClick={() => setEditing(row)}>
                    Rename
                  </button>
                  <button
                    className="link"
                    onClick={() =>
                      write.mutate({
                        method: 'PATCH',
                        path: `/categories/${row.id}/`,
                        body: { is_archived: !row.is_archived },
                      })
                    }
                  >
                    {row.is_archived ? 'Restore' : 'Archive'}
                  </button>
                  <button className="link" onClick={() => remove.ask(row.id, row.name)}>
                    Delete
                  </button>
                </span>
              )}
            </li>
          ))}
      </ul>
    </section>
  )

  return (
    <>
      <PageHeader title="Categories">
        <button className="btn btn-primary" onClick={() => setEditing('new')}>
          Add category
        </button>
      </PageHeader>
      {write.error && (
        <p role="alert" className="mb-3 text-sm text-red">
          {write.error.message}
        </p>
      )}

      <Query query={categories}>
        {(rows) => (
          <div className="grid gap-8 lg:grid-cols-2">
            {column(rows, 'expense', 'Expense')}
            {column(rows, 'income', 'Income')}
          </div>
        )}
      </Query>

      {editing && (
        <CategoryForm
          category={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {remove.dialog}
    </>
  )
}
