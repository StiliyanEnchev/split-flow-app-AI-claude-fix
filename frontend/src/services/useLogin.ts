import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";

type LoginRequest = { email: string; password: string };
export type SessionResponse = {
  user_id: number;
  username: string;
  email: string;
  token: string;
};

export function useLogin() {
  return useMutation({
    mutationFn: ({ email, password }: LoginRequest) =>
      api<SessionResponse>(
        "/accounts/login/",
        { method: "POST", body: { email, password }, auth: false },
        "Login failed"
      ),
    retry: false,
  });
}
