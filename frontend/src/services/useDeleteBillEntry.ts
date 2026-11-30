import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { billDetailsKey } from "./useFetchBillDetails";

export function useDeleteBillEntry(billId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (entryId: string) =>
      api<void>(`/splitflow/entries/${entryId}/`, { method: "DELETE" }, "Failed to delete bill entry"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billDetailsKey(billId) });
    },
    retry: false,
  });
}
