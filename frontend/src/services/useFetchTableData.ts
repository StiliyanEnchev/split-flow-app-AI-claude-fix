import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Bill } from "@/customComponentsUI/BillsTable";

export function useFetchTableData(accountId: number | null) {
  return useQuery({
    queryKey: ["tableData", accountId],
    queryFn: () => api<Bill[]>("/splitflow/bills/", {}, "Failed to fetch bills"),
    enabled: !!accountId,
  });
}
