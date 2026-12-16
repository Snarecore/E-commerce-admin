import { atom } from "jotai";
import { removeStoredUser } from "../utils/auth-storage";
import { queryClient } from "../config/query-client";
import { logoutRequest } from "../services/api-service";

export interface User {
    id: string;
    name: string;
    email: string;
    role: string;
}

export const userAtom = atom<User | null>(null);
export const userLoadedAtom = atom(false);

/**
 * User-initiated logout. Ends the server session first (revokes the refresh session and
 * clears the httpOnly cookies), then clears local state and tells other tabs via
 * BroadcastChannel so they drop to the login page too. Local state is cleared even if the
 * server call fails, so the button always signs the person out of this browser.
 */
export const logoutUserAtom = atom(null, async (_get, set, navigate?: () => void) => {
    try {
        await logoutRequest();
    } catch (e) {
        console.warn("[Auth] Server logout failed; clearing local session anyway.", e);
    }
    removeStoredUser();
    try {
        queryClient.clear();
    } catch {
        // nothing cached
    }
    set(userAtom, null);
    set(userLoadedAtom, true);
    if (typeof navigate === "function") {
        navigate();
    }
});
