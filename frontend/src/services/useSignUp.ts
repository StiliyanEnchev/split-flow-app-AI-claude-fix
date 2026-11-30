import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { SessionResponse } from "./useLogin";

type SignUpRequest = {
  username: string;
  email: string;
  password: string;
};

export function useSignUp() {
  return useMutation({
    mutationFn: (payload: SignUpRequest) =>
      api<SessionResponse>(
        "/accounts/create/",
        { method: "POST", body: payload, auth: false },
        "Sign up failed"
      ),
    retry: false,
  });
}
