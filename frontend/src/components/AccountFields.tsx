import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import type { Account } from '../api/types'
import { ACCOUNT_ICONS, ACCOUNT_TYPES, trimDecimal } from '../lib/format'
import { accountSchema } from '../lib/schemas'
import { Field, FormActions } from './ui'
import { useSave } from './useSave'

export function AccountFields({ account, onClose }: { account?: Account; onClose: () => void }) {
  const form = useForm<z.infer<typeof accountSchema>>({
    resolver: zodResolver(accountSchema),
    defaultValues: {
      name: account?.name ?? '',
      type: account?.type ?? 'bank',
      opening_balance: account ? trimDecimal(account.opening_balance) : '0',
    },
  })
  const { save, busy, error } = useSave(form, 'accounts', account?.id, onClose)
  const { errors } = form.formState

  return (
    <form onSubmit={form.handleSubmit(save)} className="space-y-3" noValidate>
      <Field label="Name" error={errors.name?.message}>
        <input className="input" autoFocus {...form.register('name')} />
      </Field>
      {/* Radio tiles, because a select's options cannot be shown in black and white. */}
      <fieldset>
        <legend className="label">Type</legend>
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(ACCOUNT_TYPES).map(([value, label]) => (
            <label
              key={value}
              className="cursor-pointer rounded-lg border border-rule py-2 text-center text-xs has-checked:border-blue has-checked:bg-tint has-checked:font-medium has-checked:text-blue has-focus-visible:outline-2 has-focus-visible:outline-blue"
            >
              <input type="radio" value={value} className="sr-only" {...form.register('type')} />
              <span aria-hidden="true" className="block text-xl grayscale">
                {ACCOUNT_ICONS[value as keyof typeof ACCOUNT_ICONS]}
              </span>
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Opening balance" error={errors.opening_balance?.message}>
        <input
          className="input font-mono"
          inputMode="decimal"
          {...form.register('opening_balance')}
        />
      </Field>
      {error && <p className="text-sm text-red">{error}</p>}
      <FormActions busy={busy} onCancel={onClose} />
    </form>
  )
}
