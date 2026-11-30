import { useState } from "react";
import { CheckCircle2, Loader2, Lock, LockOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useCloseOrReopenBill, useMarkTransferPaid } from "@/services/useSettleBill";
import type { BillDetail, TransferItem } from "@/services/useFetchBillDetails";
import { formatMoney } from "@/lib/money";
import { errorText } from "@/lib/api";

type Props = {
  bill: BillDetail;
  billId: string;
  currentUserId: number | null;
};

export const SettleUpCard = ({ bill, billId, currentUserId }: Props) => {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const closeOrReopen = useCloseOrReopenBill(billId);
  const markPaid = useMarkTransferPaid(billId);

  const money = (value: string | number) => formatMoney(value, bill.currency);
  const isCreator = currentUserId === bill.created_by_id;
  const hasEntries = bill.entries.length > 0;
  const allPaid = bill.is_closed && bill.transfers.every((t) => t.is_paid);

  const sentence = (t: TransferItem) => {
    const iPay = t.from_user_id === currentUserId;
    const iReceive = t.to_user_id === currentUserId;
    return (
      <>
        <strong>{iPay ? "You" : t.from_user}</strong> {iPay ? "pay" : "pays"}{" "}
        <strong>{iReceive ? "you" : t.to_user}</strong>
      </>
    );
  };

  const handleClose = () => {
    closeOrReopen.mutate("close", { onSuccess: () => setConfirmOpen(false) });
  };

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Who pays whom</CardTitle>
          {isCreator && !bill.is_closed && (
            <Button
              size="sm"
              variant="outline"
              disabled={!hasEntries}
              onClick={() => {
                closeOrReopen.reset();
                setConfirmOpen(true);
              }}
            >
              <Lock className="mr-2 h-4 w-4" />
              Close bill
            </Button>
          )}
          {isCreator && bill.is_closed && (
            <Button
              size="sm"
              variant="outline"
              disabled={closeOrReopen.isPending}
              onClick={() => closeOrReopen.mutate("reopen")}
            >
              <LockOpen className="mr-2 h-4 w-4" />
              Reopen
            </Button>
          )}
        </CardHeader>

        <CardContent className="space-y-6">
          {!hasEntries ? (
            <p className="text-sm text-gray-500">
              Add the first expense and the payments that settle everything will show up here.
            </p>
          ) : bill.transfers.length === 0 ? (
            <p className="text-sm text-gray-600">
              Everyone is even. No payments needed.
            </p>
          ) : (
            <div className="space-y-2">
              {allPaid && (
                <p className="flex items-center gap-2 text-sm font-medium text-green-700">
                  <CheckCircle2 className="h-4 w-4" />
                  All settled. Nobody owes anything.
                </p>
              )}
              <ul className="divide-y rounded-md border">
                {bill.transfers.map((t) => {
                  const involved =
                    t.from_user_id === currentUserId || t.to_user_id === currentUserId;
                  return (
                    <li
                      key={`${t.from_user_id}-${t.to_user_id}`}
                      className="flex flex-wrap items-center justify-between gap-2 p-3"
                    >
                      <span className={t.is_paid ? "text-gray-400 line-through" : ""}>
                        {sentence(t)} <strong>{money(t.amount)}</strong>
                      </span>
                      {bill.is_closed && t.id !== null && (
                        <span className="flex items-center gap-2 text-sm">
                          {t.is_paid && <span className="text-green-700">Paid</span>}
                          {involved && (
                            <Button
                              size="sm"
                              variant={t.is_paid ? "ghost" : "default"}
                              disabled={markPaid.isPending}
                              onClick={() =>
                                markPaid.mutate({ transferId: t.id as number, isPaid: !t.is_paid })
                              }
                            >
                              {t.is_paid ? "Undo" : "Mark as paid"}
                            </Button>
                          )}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs text-gray-500">
                {bill.is_closed
                  ? "These are the final payments. Mark each one as paid once the money has been sent."
                  : `The fewest payments that settle everything (${bill.transfers.length}). This updates as expenses are added. Close the bill to lock it in.`}
              </p>
            </div>
          )}

          {!isCreator && !bill.is_closed && hasEntries && (
            <p className="text-xs text-gray-500">
              Only {bill.created_by}, who created this bill, can close it.
            </p>
          )}

          {(closeOrReopen.error || markPaid.error) && (
            <p role="alert" className="text-sm text-red-600">
              {errorText(closeOrReopen.error ?? markPaid.error)}
            </p>
          )}

          {hasEntries && (
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-700">Balances</h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Person</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Fair share</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bill.balances.map((b) => {
                    const net = Number(b.net);
                    return (
                      <TableRow key={b.user_id}>
                        <TableCell className="font-medium">
                          {b.username}
                          {b.user_id === currentUserId && " (you)"}
                        </TableCell>
                        <TableCell className="text-right">{money(b.paid)}</TableCell>
                        <TableCell className="text-right">{money(b.share)}</TableCell>
                        <TableCell className="text-right">
                          <span
                            className={
                              net > 0 ? "text-green-700" : net < 0 ? "text-red-600" : "text-gray-500"
                            }
                          >
                            {net > 0 ? "+" : ""}
                            {money(b.net)}
                          </span>
                          <span className="block text-xs text-gray-500">
                            {net > 0 ? "gets back" : net < 0 ? "owes" : "even"}
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Close this bill?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600">
            Nobody will be able to add or change expenses. The {bill.transfers.length}{" "}
            {bill.transfers.length === 1 ? "payment" : "payments"} shown above become the final
            settlement. You can reopen the bill until someone marks a payment as paid.
          </p>
          {closeOrReopen.error && (
            <p role="alert" className="text-sm text-red-600">
              {errorText(closeOrReopen.error)}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleClose} disabled={closeOrReopen.isPending}>
              {closeOrReopen.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Close bill
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
