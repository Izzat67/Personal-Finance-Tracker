import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApi } from './context'
import type {
  Account,
  Budget,
  Category,
  CategoryTotal,
  Page,
  Profile,
  Summary,
  Transaction,
  TrendPoint,
} from './types'

export function useProfile() {
  const api = useApi()
  return useQuery({ queryKey: ['me'], queryFn: () => api.get<Profile>('/me/') })
}

export function useAccounts() {
  const api = useApi()
  return useQuery({ queryKey: ['accounts'], queryFn: () => api.get<Account[]>('/accounts/') })
}

export function useCategories() {
  const api = useApi()
  return useQuery({ queryKey: ['categories'], queryFn: () => api.get<Category[]>('/categories/') })
}

export function useTransactions(query: string) {
  const api = useApi()
  return useQuery({
    queryKey: ['transactions', query],
    queryFn: () => api.get<Page<Transaction>>(`/transactions/?${query}`),
    placeholderData: keepPreviousData,
  })
}

export function useBudgets(month: string) {
  const api = useApi()
  return useQuery({
    queryKey: ['budgets', month],
    queryFn: () => api.get<Budget[]>(`/budgets/?month=${month}`),
  })
}

export function useSummary(month: string) {
  const api = useApi()
  return useQuery({
    queryKey: ['reports', 'summary', month],
    queryFn: () => api.get<Summary>(`/reports/summary/?month=${month}`),
  })
}

export function useSpending(month: string) {
  const api = useApi()
  return useQuery({
    queryKey: ['reports', 'by-category', month],
    queryFn: () => api.get<CategoryTotal[]>(`/reports/by-category/?month=${month}`),
  })
}

export function useTrend(end: string) {
  const api = useApi()
  return useQuery({
    queryKey: ['reports', 'trend', end],
    queryFn: () => api.get<TrendPoint[]>(`/reports/trend/?months=6&end=${end}`),
  })
}

interface Write {
  method: 'POST' | 'PATCH' | 'DELETE'
  path: string
  body?: unknown
}

/** One transaction changes balances, budgets and reports, so a write refreshes everything. */
export function useWrite() {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ method, path, body }: Write) => api.send(method, path, body),
    onSuccess: () => queryClient.invalidateQueries(),
  })
}
