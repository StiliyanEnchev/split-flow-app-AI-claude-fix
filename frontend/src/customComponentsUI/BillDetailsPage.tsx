import { Link, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  useFetchBillDetails,
  type BillEntry,
} from "@/services/useFetchBillDetails";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ArrowLeft,
  AlertTriangle,
  Loader2,
  Pencil,
  Check,
  Plus,
  Trash2,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCreateBillEntry } from "@/services/useCreateBillEntry";
import { useDeleteBillEntry } from "@/services/useDeleteBillEntry";
import { useEditBillEntry } from "@/services/useEditBillEntry";
import type { RootState } from "@/store/store";
import { formatMoney } from "@/lib/money";
import { errorText } from "@/lib/api";
import { MembersCard } from "./MembersCard";
import { SettleUpCard } from "./SettleUpCard";

const LoadingSpinner = () => (
  <div className="flex min-h-[400px] w-full items-center justify-center">
    <Loader2 className="h-16 w-16 animate-spin text-gray-500" />
  </div>
);

const ErrorDisplay = ({ message }: { message: string }) => (
  <Alert variant="destructive" className="max-w-lg">
    <AlertTriangle className="h-4 w-4" />
    <AlertTitle>Error</AlertTitle>
    <AlertDescription>{message}</AlertDescription>
  </Alert>
);

type BillDetailsContentProps = {
  billId: string;
};

const BillDetailsContent = ({ billId }: BillDetailsContentProps) => {
  const currentUserId = useSelector((state: RootState) => state.authSlice.userId);

  const [isEditEntryOpen, setIsEditEntryOpen] = useState(false);
  const [currentEntry, setCurrentEntry] = useState<BillEntry | null>(null);
  const [editNotes, setEditNotes] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [isAddEntryOpen, setIsAddEntryOpen] = useState(false);
  const [newNotes, setNewNotes] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [formError, setFormError] = useState("");
  const [deleteError, setDeleteError] = useState("");

  const {
    mutate: editEntry,
    isPending: isSavingEntry,
    error: editError,
    reset: resetEdit,
  } = useEditBillEntry(billId);
  const {
    mutate: createEntry,
    isPending: isCreatingEntry,
    error: createError,
    reset: resetCreate,
  } = useCreateBillEntry(billId);
  const { mutate: deleteEntry, isPending: isDeletingEntry } =
    useDeleteBillEntry(billId);

  const { data: bill, isPending, isError, error } = useFetchBillDetails(billId);

  if (isPending) {
    return (
      <div className="p-8">
        <LoadingSpinner />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-8">
        <ErrorDisplay message={error?.message || "Could not find bill."} />
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link to="/home">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Home page
          </Link>
        </Button>
      </div>
    );
  }

  if (!bill) {
    return (
      <div className="p-8">
        <ErrorDisplay message="Bill not found." />
      </div>
    );
  }

  const money = (value: string | number) => formatMoney(value, bill.currency);

  const formattedDate = new Date(bill.created_on).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const costPerPerson =
    bill.balances.length > 0 ? Number(bill.spend) / bill.balances.length : 0;

  const handleEditEntryClick = (entry: BillEntry) => {
    resetEdit();
    setFormError("");
    setCurrentEntry(entry);
    setEditNotes(entry.notes || "");
    setEditAmount(entry.amount.toString());
    setIsEditEntryOpen(true);
  };

  const handleSaveEntryEdit = () => {
    if (!currentEntry) return;
    const amount = parseFloat(editAmount);
    if (!editNotes.trim() || isNaN(amount) || amount <= 0) {
      setFormError("Enter a description and an amount above 0.");
      return;
    }
    setFormError("");

    editEntry(
      {
        entry_id: currentEntry.id.toString(),
        notes: editNotes.trim(),
        amount: amount,
      },
      {
        onSuccess: () => {
          setIsEditEntryOpen(false);
          setCurrentEntry(null);
        },
      }
    );
  };

  const handleAddEntryClick = () => {
    resetCreate();
    setFormError("");
    setNewNotes("");
    setNewAmount("");
    setIsAddEntryOpen(true);
  };

  const handleSaveNewEntry = () => {
    const amount = parseFloat(newAmount);
    if (!newNotes.trim() || isNaN(amount) || amount <= 0) {
      setFormError("Enter a description and an amount above 0.");
      return;
    }
    setFormError("");

    createEntry(
      {
        notes: newNotes.trim(),
        amount: amount,
      },
      {
        onSuccess: () => {
          setIsAddEntryOpen(false);
        },
      }
    );
  };

  const handleDeleteEntryClick = (entryId: number) => {
    setDeleteError("");
    deleteEntry(entryId.toString(), {
      onError: (err) => setDeleteError(errorText(err)),
    });
  };

  return (
    <>
      <div className="min-h-screen bg-white p-4 md:p-8">
        <div className="mx-auto max-w-5xl">
          <Button asChild variant="outline" size="sm" className="mb-4">
            <Link to="/home">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Home page
            </Link>
          </Button>

          <h1 className="mb-2 text-3xl font-bold">{bill.title}</h1>
          <p className="mb-6 text-lg text-gray-500">{bill.location}</p>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-1">
              <Card>
                <CardHeader>
                  <CardTitle>Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between">
                    <span className="font-medium text-gray-600">Created by:</span>
                    <span>{bill.created_by || "Unknown"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium text-gray-600">Created on:</span>
                    <span>{formattedDate}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium text-gray-600">Status:</span>
                    <span
                      className={`font-medium ${
                        bill.is_closed ? "text-red-600" : "text-green-600"
                      }`}
                    >
                      {bill.is_closed ? "Closed" : "Open"}
                    </span>
                  </div>
                  {costPerPerson > 0 && (
                    <div className="flex justify-between">
                      <span className="font-medium text-gray-600">Cost per person:</span>
                      <span>{money(costPerPerson)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t pt-3">
                    <span className="text-lg font-bold">Total spent:</span>
                    <span className="text-lg font-bold">{money(bill.spend)}</span>
                  </div>
                </CardContent>
              </Card>

              <MembersCard bill={bill} billId={billId} currentUserId={currentUserId} />
            </div>

            <div className="space-y-6 lg:col-span-2">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Expenses</CardTitle>
                  <Button
                    size="sm"
                    onClick={handleAddEntryClick}
                    disabled={bill.is_closed}
                    title={bill.is_closed ? "This bill is closed" : undefined}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    I paid for something
                  </Button>
                </CardHeader>
                <CardContent>
                  {deleteError && (
                    <p role="alert" className="mb-3 text-sm text-red-600">
                      {deleteError}
                    </p>
                  )}
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Description</TableHead>
                        <TableHead>Paid by</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {bill.entries.length > 0 ? (
                        bill.entries.map((entry) => {
                          const mine = entry.user_id === currentUserId;
                          return (
                            <TableRow key={entry.id}>
                              <TableCell className="font-medium">
                                {entry.notes || "No Description"}
                              </TableCell>
                              <TableCell>
                                {entry.user || "Unknown User"}
                                {mine && " (you)"}
                              </TableCell>
                              <TableCell className="text-right">
                                {money(entry.amount)}
                              </TableCell>
                              <TableCell className="text-right">
                                {mine && !bill.is_closed && (
                                  <>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => handleEditEntryClick(entry)}
                                      aria-label={`Edit expense ${entry.notes || "No Description"}`}
                                    >
                                      <Pencil className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="text-red-600 hover:text-red-700"
                                      onClick={() => handleDeleteEntryClick(entry.id)}
                                      disabled={isDeletingEntry}
                                      aria-label={`Delete expense ${entry.notes || "No Description"}`}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })
                      ) : (
                        <TableRow>
                          <TableCell
                            colSpan={4}
                            className="py-8 text-center text-gray-500"
                          >
                            No expenses yet. Add what you paid for, and it is split equally
                            between everyone in this bill.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                    <TableFooter>
                      <TableRow>
                        <TableCell colSpan={2} className="font-bold">
                          Total
                        </TableCell>
                        <TableCell className="text-right font-bold">
                          {money(bill.spend)}
                        </TableCell>
                        <TableCell />
                      </TableRow>
                    </TableFooter>
                  </Table>
                </CardContent>
              </Card>

              <SettleUpCard bill={bill} billId={billId} currentUserId={currentUserId} />
            </div>
          </div>
        </div>
      </div>

      <Dialog open={isAddEntryOpen} onOpenChange={setIsAddEntryOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>I paid for something</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="new-notes" className="text-right">
                What for
              </Label>
              <Input
                id="new-notes"
                placeholder="e.g. 3 tickets, dinner"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                className="col-span-3"
                maxLength={200}
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="new-amount" className="text-right">
                Total paid ({bill.currency})
              </Label>
              <Input
                id="new-amount"
                type="number"
                inputMode="decimal"
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                className="col-span-3"
                min="0.01"
                step="0.01"
              />
            </div>
            <p className="text-sm text-gray-500">
              Enter the full amount you paid. It is split equally between all{" "}
              {bill.members.length} {bill.members.length === 1 ? "person" : "people"} in this
              bill, including you.
            </p>
            {(formError || createError) && (
              <p role="alert" className="text-sm text-red-600">
                {formError || errorText(createError)}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddEntryOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveNewEntry} disabled={isCreatingEntry}>
              {isCreatingEntry && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              <Plus className="mr-2 h-4 w-4" />
              Add expense
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={isEditEntryOpen}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setIsEditEntryOpen(false);
            setCurrentEntry(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit expense</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="notes" className="text-right">
                What for
              </Label>
              <Input
                id="notes"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="col-span-3"
                maxLength={200}
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="amount" className="text-right">
                Total paid ({bill.currency})
              </Label>
              <Input
                id="amount"
                type="number"
                inputMode="decimal"
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
                className="col-span-3"
                min="0.01"
                step="0.01"
              />
            </div>
            {(formError || editError) && (
              <p role="alert" className="text-sm text-red-600">
                {formError || errorText(editError)}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditEntryOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveEntryEdit} disabled={isSavingEntry}>
              {isSavingEntry && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              <Check className="mr-2 h-4 w-4" />
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export const BillDetailsPage = () => {
  const { billId } = useParams<{ billId: string }>();

  if (!billId) {
    return (
      <div className="p-8">
        <ErrorDisplay message="No bill ID provided." />
      </div>
    );
  }

  return <BillDetailsContent billId={billId} />;
};
