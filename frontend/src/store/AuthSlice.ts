import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type AuthSliceType = {
  email: string;
  userId: number | null;
  username: string;
  token: string;
};

export const emptyAuth: AuthSliceType = {
  email: "",
  userId: null,
  username: "",
  token: "",
};

const authSlice = createSlice({
  name: "authSlice",
  initialState: emptyAuth,
  reducers: {
    setLogin: (state, action: PayloadAction<AuthSliceType & { userId: number }>) => {
      state.userId = action.payload.userId;
      state.email = action.payload.email;
      state.username = action.payload.username;
      state.token = action.payload.token;
    },
    setLogout: () => emptyAuth,
  },
});

export const { setLogin, setLogout } = authSlice.actions;
export default authSlice.reducer;
