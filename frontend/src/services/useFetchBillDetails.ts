import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type Member = { id: number; username: string };

export type BillEntry = {
  id: number;
  user: string; // username of whoever paid
  user_id: number;
  amount: string;
  notes: string | null;
  added_on: string;
};

/** Money per person. All amounts are strings like "12.50"; `net` > 0 means they are owed money. */
export type Balance = {
  user_id: number;
  username: string;
  paid: string;
  share: string;
  net: string;
};

/** `from_user` pays `to_user`. `id` is null while the bill is open (it is only a suggestion then). */
export type TransferItem = {
  id: number | null;
  from_user_id: number;
  from_user: string;
  to_user_id: number;
  to_user: string;
  amount: string;
  is_paid: boolean;
};

export type BillDetail = {
  id: number;
  title: string;
  location: string;
  currency: string;
  is_closed: boolean;
  created_by: string;
  created_by_id: number;
  created_on: string;
  spend: string;
  members: Member[];
  entries: BillEntry[];
  balances: Balance[];
  transfers: TransferItem[];
};

export const billDetailsKey = (billId: string) => ["billDetails", billId];

export function useFetchBillDetails(billId: string) {
  return useQuery({
    queryKey: billDetailsKey(billId),
    queryFn: () => api<BillDetail>(`/splitflow/bills/${billId}/`, {}, "Failed to fetch bill details"),
    enabled: !!billId,
    retry: false,
  });
}
