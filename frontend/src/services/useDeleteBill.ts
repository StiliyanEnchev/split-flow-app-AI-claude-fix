import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import { api } from "@/lib/api";
import type { RootState } from "../store/store";

export type LeaveResponse = {
  left: number[];
  blocked: { id: number; title: string; reason: string }[];
};

/** "Delete" on the dashboard = leave the selected bills (a bill vanishes once everyone has left). */
export function useDeleteBill(accountId: number | null) {
  const queryClient = useQueryClient();
  const selectedRowIds = useSelector((state: RootState) => state.tableDataSlice.selectedRowIds);

  return useMutation({
    mutationFn: async (): Promise<LeaveResponse> => {
      if (!selectedRowIds || selectedRowIds.length === 0) {
        throw new Error("No bills selected for deletion");
      }
      return api<LeaveResponse>(
        "/splitflow/bills/leave/",
        { method: "POST", body: { bill_ids: selectedRowIds.map(Number) } },
        "The deletion of the bill failed"
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tableData", accountId] });
    },
    retry: false,
  });
}
