import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { billDetailsKey, type BillDetail } from "./useFetchBillDetails";

/** Adds a registered person to the bill by username or email. */
export function useAddMember(billId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (identifier: string) =>
      api<BillDetail>(
        `/splitflow/bills/${billId}/members/`,
        { method: "POST", body: { identifier } },
        "Could not add this person"
      ),
    onSuccess: (bill) => {
      queryClient.setQueryData(billDetailsKey(billId), bill);
    },
    retry: false,
  });
}
