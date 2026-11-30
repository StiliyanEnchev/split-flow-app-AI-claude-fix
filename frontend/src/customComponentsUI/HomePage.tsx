import "./HomePage.css";
import { BillsTable } from "./BillsTable";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useCreateNewBill } from "@/services/useCreateNewBill";
import { useDispatch, useSelector } from "react-redux";
import { useFetchTableData } from "@/services/useFetchTableData";
import { useDeleteBill } from "@/services/useDeleteBill";
import { setSelectedRowIds } from "@/store/TableData";
import { setLogout } from "@/store/AuthSlice";
import type { RootState } from "@/store/store";
import { useQueryClient } from "@tanstack/react-query";
import { useEditBill } from "@/services/useEditBill";
import { CurrencySelect } from "./CurrencySelect";
import { errorText } from "@/lib/api";

export const HomePage = () => {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();

  const accountId = useSelector((state: RootState) => state.authSlice.userId);
  const username = useSelector((state: RootState) => state.authSlice.username);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newBillName, setNewBillName] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newCurrency, setNewCurrency] = useState("EUR");

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingBillId, setEditingBillId] = useState<string | null>(null);
  const [editBillName, setEditBillName] = useState("");
  const [editLocation, setEditLocation] = useState("");

  const [notice, setNotice] = useState("");

  const {
    mutate: createBill,
    isPending: isCreating,
    error: createError,
    reset: resetCreate,
  } = useCreateNewBill();
  const { mutate: deleteBill } = useDeleteBill(accountId);
  const { data: tableDataFetch, error: loadError } = useFetchTableData(accountId);
  const { mutate: editBill, error: editError, reset: resetEdit } = useEditBill();

  const bills = tableDataFetch ?? [];

  const openAddDialog = () => {
    resetCreate();
    setIsAddOpen(true);
  };

  const handleAddBill = () => {
    if (!newBillName.trim()) return;
    createBill(
      {
        title: newBillName.trim(),
        location: newLocation.trim() || "Unknown",
        currency: newCurrency,
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({
            queryKey: ["tableData", accountId],
          });
          setNewBillName("");
          setNewLocation("");
          setIsAddOpen(false);
        },
      }
    );
  };

  const handleDeleteBills = (ids: string[]) => {
    setNotice("");
    dispatch(setSelectedRowIds({ rowIds: ids }));
    deleteBill(undefined, {
      onSuccess: (result) => {
        if (result.blocked.length > 0) {
          setNotice(
            result.blocked.map((b) => `"${b.title}": ${b.reason}`).join(" ")
          );
        }
      },
      onError: (error) => setNotice(errorText(error)),
      onSettled: () => {
        dispatch(setSelectedRowIds({ rowIds: [] }));
      },
    });
  };

  const handleOpenEditModal = (billId: string) => {
    const billToEdit = bills.find((b) => b.id.toString() === billId);
    if (!billToEdit) return;

    resetEdit();
    setEditingBillId(billToEdit.id.toString());
    setEditBillName(billToEdit.title);
    setEditLocation(billToEdit.location);
    setIsEditOpen(true);
  };

  const handleSaveEdit = () => {
    if (!editingBillId || !editBillName.trim()) return;

    editBill(
      {
        bill_id: editingBillId,
        title: editBillName.trim(),
        location: editLocation.trim() || "Unknown",
      },
      {
        onSuccess: () => {
          setIsEditOpen(false);
          setEditingBillId(null);
        },
      }
    );
  };

  return (
    <>
      <div style={{ minHeight: "100vh", backgroundColor: "white" }}>
        <div className="flex items-center justify-end gap-3 px-4 pt-4 text-sm text-gray-600">
          {username && <span>Signed in as <strong>{username}</strong></span>}
          <Button variant="outline" size="sm" onClick={() => dispatch(setLogout())}>
            Log out
          </Button>
        </div>

        <div className="welcome-message">
          Welcome to <strong>SplitFlow</strong>
        </div>

        {notice && (
          <p role="alert" className="mx-auto mb-4 max-w-3xl rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            {notice}
          </p>
        )}
        {loadError && (
          <p role="alert" className="mx-auto mb-4 max-w-3xl rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
            {errorText(loadError)}
          </p>
        )}

        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Add new bill to your dashboard</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <Input
                placeholder="Bill name (e.g. Milano trip)"
                value={newBillName}
                onChange={(e) => setNewBillName(e.target.value)}
                maxLength={100}
              />
              <Input
                placeholder="Location"
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                maxLength={50}
              />
              <CurrencySelect value={newCurrency} onChange={setNewCurrency} />
              {createError && (
                <p role="alert" className="text-sm text-red-600">{errorText(createError)}</p>
              )}
              <Button onClick={handleAddBill} disabled={isCreating || !newBillName.trim()}>
                Add bill
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit bill</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <Input
                placeholder="Bill name"
                value={editBillName}
                onChange={(e) => setEditBillName(e.target.value)}
                maxLength={100}
              />
              <Input
                placeholder="Location"
                value={editLocation}
                onChange={(e) => setEditLocation(e.target.value)}
                maxLength={50}
              />
              {editError && (
                <p role="alert" className="text-sm text-red-600">{errorText(editError)}</p>
              )}
              <Button onClick={handleSaveEdit}>Save changes</Button>
            </div>
          </DialogContent>
        </Dialog>
        <div className="bills-table">
          <BillsTable
            bills={bills}
            onAddBill={openAddDialog}
            onDeleteBills={handleDeleteBills}
            onEditBill={handleOpenEditModal}
          />
        </div>
      </div>
    </>
  );
};
