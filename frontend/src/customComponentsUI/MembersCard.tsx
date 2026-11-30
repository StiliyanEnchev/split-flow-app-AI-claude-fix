import { useState, type FormEvent } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAddMember } from "@/services/useAddMember";
import type { BillDetail } from "@/services/useFetchBillDetails";
import { errorText } from "@/lib/api";

type Props = {
  bill: BillDetail;
  billId: string;
  currentUserId: number | null;
};

export const MembersCard = ({ bill, billId, currentUserId }: Props) => {
  const [identifier, setIdentifier] = useState("");
  const { mutate: addMember, isPending, error, reset } = useAddMember(billId);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = identifier.trim();
    if (!value) return;
    addMember(value, { onSuccess: () => setIdentifier("") });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>People in this bill ({bill.members.length})</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul className="space-y-1">
          {bill.members.map((member) => (
            <li key={member.id} className="flex justify-between text-sm">
              <span>
                {member.username}
                {member.id === currentUserId && " (you)"}
              </span>
              {member.id === bill.created_by_id && (
                <span className="text-gray-500">creator</span>
              )}
            </li>
          ))}
        </ul>

        {!bill.is_closed && (
          <form onSubmit={handleSubmit} className="space-y-2 border-t pt-4">
            <label htmlFor="add-member" className="text-sm font-medium">
              Add a friend
            </label>
            <div className="flex gap-2">
              <Input
                id="add-member"
                placeholder="Their username or email"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  if (error) reset();
                }}
              />
              <Button type="submit" disabled={isPending || !identifier.trim()} aria-label="Add person">
                {isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
              </Button>
            </div>
            {error && (
              <p role="alert" className="text-sm text-red-600">
                {errorText(error)}
              </p>
            )}
            <p className="text-xs text-gray-500">
              They need an account first. Everyone in the bill shares every expense equally,
              including ones added before they joined.
            </p>
          </form>
        )}
      </CardContent>
    </Card>
  );
};
