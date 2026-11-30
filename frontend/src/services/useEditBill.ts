import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import { api } from "@/lib/api";
import type { RootState } from "../store/store";

type EditRequest = {
  bill_id: string;
  title: string;
  location: string;
};

export function useEditBill() {
  const queryClient = useQueryClient();
  const accountId = useSelector((state: RootState) => state.authSlice.userId);

  return useMutation({
    mutationFn: ({ bill_id, title, location }: EditRequest) =>
      api<unknown>(
        `/splitflow/bills/${bill_id}/`,
        { method: "PATCH", body: { title, location } },
        "The bill edit failed"
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tableData", accountId] });
    },
    retry: false,
  });
}
