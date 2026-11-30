import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { billDetailsKey, type BillEntry } from "./useFetchBillDetails";

type CreateEntryRequest = {
  notes: string;
  amount: number;
};

export function useCreateBillEntry(billId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: CreateEntryRequest) =>
      api<BillEntry>(
        `/splitflow/bills/${billId}/entries/`,
        { method: "POST", body },
        "Failed to create new bill entry"
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billDetailsKey(billId) });
    },
    retry: false,
  });
}
