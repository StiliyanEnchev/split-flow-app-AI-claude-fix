import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { billDetailsKey, type BillDetail } from "./useFetchBillDetails";

/** Close a bill (locks it and saves the payments that settle it) or reopen it. */
export function useCloseOrReopenBill(billId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (action: "close" | "reopen") =>
      api<BillDetail>(`/splitflow/bills/${billId}/${action}/`, { method: "POST" }, "Could not update the bill"),
    onSuccess: (bill) => {
      queryClient.setQueryData(billDetailsKey(billId), bill);
    },
    retry: false,
  });
}

/** Mark one payment of a closed bill as paid, or undo that. */
export function useMarkTransferPaid(billId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ transferId, isPaid }: { transferId: number; isPaid: boolean }) =>
      api<BillDetail>(
        `/splitflow/transfers/${transferId}/paid/`,
        { method: "POST", body: { is_paid: isPaid } },
        "Could not update the payment"
      ),
    onSuccess: (bill) => {
      queryClient.setQueryData(billDetailsKey(billId), bill);
    },
    retry: false,
  });
}
