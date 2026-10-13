import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { User } from '@/types';
import type { RootState } from './index';

interface AuthState {
  currentUser: User | null;
  isAuthenticated: boolean;
  loginError: string | null;
}

const initialState: AuthState = {
  currentUser: null,
  isAuthenticated: false,
  loginError: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser(state, action: PayloadAction<User>) {
      state.currentUser = action.payload;
      state.isAuthenticated = true;
      state.loginError = null;
    },
    setLoginError(state, action: PayloadAction<string>) {
      state.loginError = action.payload;
    },
    clearLoginError(state) {
      state.loginError = null;
    },
    setActiveScope(state, action: PayloadAction<import('@/types').ActiveScope>) {
      if (state.currentUser) {
        state.currentUser.activeScope = action.payload;
      }
    },
    logout(state) {
      state.currentUser = null;
      state.isAuthenticated = false;
      state.loginError = null;
    },
  },
});

export const { setUser, setLoginError, clearLoginError, setActiveScope, logout } = authSlice.actions;

export const selectCurrentUser      = (s: RootState) => s.auth.currentUser;
export const selectUserRole         = (s: RootState) => s.auth.currentUser?.role ?? null;
export const selectUserRoleGroup    = (s: RootState) => s.auth.currentUser?.roleGroup ?? null;
export const selectIsAuthenticated  = (s: RootState) => s.auth.isAuthenticated;
export const selectLoginError       = (s: RootState) => s.auth.loginError;
export const selectActiveScope      = (s: RootState) => s.auth.currentUser?.activeScope ?? null;
export const selectUserCapabilities = (s: RootState) => s.auth.currentUser?.capabilities ?? [];

/** True when logged-in user is Super Admin or leadership */
export const selectIsAdmin = (s: RootState) => {
  const role = s.auth.currentUser?.role?.toLowerCase();
  return ['admin', 'platform_admin', 'director', 'coordinator', 'principal', 'hod', 'nba_coordinator'].includes(role || '')
    || s.auth.currentUser?.roleGroup === 'Super Admin';
};

export default authSlice.reducer;
