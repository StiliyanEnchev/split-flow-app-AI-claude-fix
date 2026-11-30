import { configureStore } from "@reduxjs/toolkit";
import authReducer, { emptyAuth, type AuthSliceType } from "./AuthSlice";
import tableDataReducer from "./TableData";

function loadFromLocalStorage(): { authSlice: AuthSliceType } | undefined {
  try {
    const serialized = localStorage.getItem("reduxState");
    if (!serialized) return undefined;
    const parsed = JSON.parse(serialized);
    // Merge with the defaults so state saved by an older version (no token) still loads.
    return { authSlice: { ...emptyAuth, ...(parsed.authSlice || {}) } };
  } catch {
    return undefined;
  }
}

function saveToLocalStorage(state: { authSlice: AuthSliceType }) {
  try {
    localStorage.setItem("reduxState", JSON.stringify(state));
  } catch {
    // storage can be unavailable (private mode); the person just has to log in again next time
  }
}

const preloadedState = loadFromLocalStorage();

export const store = configureStore({
  reducer: {
    authSlice: authReducer,
    tableDataSlice: tableDataReducer,
  },
  preloadedState,
});

// persist on every state change
store.subscribe(() => {
  saveToLocalStorage({ authSlice: store.getState().authSlice });
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
