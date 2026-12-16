import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchBank, postPix, resetDemo } from './api'

export const bankQuery = queryOptions({
  queryKey: ['bank'],
  queryFn: fetchBank,
  staleTime: 30_000,
})

export function useSendPix() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: postPix,
    onSuccess: () => qc.invalidateQueries({ queryKey: bankQuery.queryKey }),
  })
}

export function useResetDemo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: resetDemo,
    onSuccess: () => qc.invalidateQueries({ queryKey: bankQuery.queryKey }),
  })
}
