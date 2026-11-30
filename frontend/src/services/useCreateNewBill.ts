import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Bill } from "@/customComponentsUI/BillsTable";

type CreateRequest = { title: string; location: string; currency: string };

export function useCreateNewBill() {
  return useMutation({
    mutationFn: (body: CreateRequest) =>
      api<Bill>("/splitflow/bills/", { method: "POST", body }, "The new bill creation failed"),
    retry: false,
  });
}
