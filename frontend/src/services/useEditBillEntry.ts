import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { billDetailsKey, type BillEntry } from "./useFetchBillDetails";

type EditEntryRequest = {
  entry_id: string;
  notes: string;
  amount: number;
};

export function useEditBillEntry(billId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ entry_id, notes, amount }: EditEntryRequest) =>
      api<BillEntry>(
        `/splitflow/entries/${entry_id}/`,
        { method: "PATCH", body: { notes, amount } },
        "The bill entry edit failed"
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billDetailsKey(billId) });
    },
    retry: false,
  });
}
