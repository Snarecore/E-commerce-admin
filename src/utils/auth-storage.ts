import { User } from "../store/user-store";

/**
 * Session state kept in the browser.
 *
 * Access and refresh tokens are NOT stored here. The backend sets them as httpOnly cookies
 * (`cloth_admin_access` / `cloth_admin_refresh`), which page scripts cannot read, so an XSS
 * bug cannot lift the admin's session. What is kept is a non-secret profile hint (id, name,
 * email, role) so the header can render before `/auth/admin/me` answers, plus an idle timer.
 */

// 2 Hours session duration in milliseconds (2 * 60 * 60 * 1000)
export const SESSION_DURATION_MS = 2 * 60 * 60 * 1000;
export const STORAGE_KEY_USER = "user";
export const STORAGE_KEY_SESSION_EXPIRES_AT = "session_expires_at";
export const STORAGE_KEY_LAST_ACTIVITY = "session_last_activity";

/** Keys older builds wrote. Removed on load so tokens do not linger in storage after upgrade. */
const LEGACY_KEYS = ["cloth_admin_token", "cloth_admin_refresh_token", "admin_permissions_v1"];

export function purgeLegacyAuthStorage(): void {
    if (typeof window === "undefined") return;
    for (const key of LEGACY_KEYS) {
        try {
            sessionStorage.removeItem(key);
            localStorage.removeItem(key);
        } catch {
            // storage unavailable
        }
    }
}

/**
 * Reads the stored user profile hint (no tokens).
 */
export function getStoredUser(): User | null {
    if (typeof window === "undefined") return null;
    try {
        const raw = sessionStorage.getItem(STORAGE_KEY_USER) || localStorage.getItem(STORAGE_KEY_USER);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return {
            id: parsed.id || parsed._id || "",
            name: parsed.name || "",
            email: parsed.email || "",
            role: parsed.role || "admin",
        } as User;
    } catch {
        return null;
    }
}

/**
 * Saves the safe user profile hint and slides the idle timer.
 */
export function setStoredUser(user: User, customExpiryMs?: number): void {
    if (typeof window === "undefined") return;
    try {
        const safeUser = {
            id: user.id || (user as User & { _id?: string })._id || "",
            name: user.name || "",
            email: user.email || "",
            role: user.role || "admin",
        };
        const userStr = JSON.stringify(safeUser);
        sessionStorage.setItem(STORAGE_KEY_USER, userStr);
        localStorage.setItem(STORAGE_KEY_USER, userStr);

        const currentExpiry = getSessionExpiryTime();
        const expiryTime = customExpiryMs || currentExpiry || Date.now() + SESSION_DURATION_MS;

        sessionStorage.setItem(STORAGE_KEY_SESSION_EXPIRES_AT, String(expiryTime));
        localStorage.setItem(STORAGE_KEY_SESSION_EXPIRES_AT, String(expiryTime));

        recordUserActivity();
    } catch (e) {
        console.error("Failed to save user session:", e);
    }
}

export const AUTH_CHANNEL_NAME = "ecommerce_admin_auth_channel";

export type AuthEvent = { type: "LOGOUT" | "REFRESH_SUCCESS" };

export function broadcastAuthEvent(event: AuthEvent) {
    if (typeof window === "undefined") return;
    try {
        if ("BroadcastChannel" in window) {
            const channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
            channel.postMessage(event);
            channel.close();
        }
    } catch {
        // BroadcastChannel unsupported; the `storage` event on the user key still syncs tabs
    }
}

export function subscribeAuthEvents(callback: (event: AuthEvent) => void): () => void {
    if (typeof window === "undefined" || !("BroadcastChannel" in window)) {
        return () => {};
    }
    try {
        const channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
        channel.onmessage = (msg) => {
            if (msg?.data) {
                callback(msg.data);
            }
        };
        return () => channel.close();
    } catch {
        return () => {};
    }
}

/**
 * Clears the local session state and tells other tabs. Does not end the server session;
 * use `logoutUserAtom` for a user-initiated logout, which calls `POST /auth/logout` first.
 */
export function removeStoredUser(): void {
    if (typeof window === "undefined") return;
    try {
        for (const storage of [sessionStorage, localStorage]) {
            storage.removeItem(STORAGE_KEY_USER);
            storage.removeItem(STORAGE_KEY_SESSION_EXPIRES_AT);
            storage.removeItem(STORAGE_KEY_LAST_ACTIVITY);
        }
    } catch (e) {
        console.error("Failed to clear user session:", e);
    }
    purgeLegacyAuthStorage();
    broadcastAuthEvent({ type: "LOGOUT" });
}

/**
 * Gets the timestamp when the 2-hour session will expire.
 */
export function getSessionExpiryTime(): number | null {
    if (typeof window === "undefined") return null;
    try {
        const raw = sessionStorage.getItem(STORAGE_KEY_SESSION_EXPIRES_AT) || localStorage.getItem(STORAGE_KEY_SESSION_EXPIRES_AT);
        if (!raw) return null;
        const num = Number(raw);
        return isNaN(num) ? null : num;
    } catch {
        return null;
    }
}

/**
 * Records user interaction timestamp.
 */
let lastActivityRecorded = 0;
export function recordUserActivity(): void {
    if (typeof window === "undefined") return;
    const now = Date.now();
    // Throttle writes to once every 10 seconds
    if (now - lastActivityRecorded < 10000) return;
    lastActivityRecorded = now;

    try {
        sessionStorage.setItem(STORAGE_KEY_LAST_ACTIVITY, String(now));
        localStorage.setItem(STORAGE_KEY_LAST_ACTIVITY, String(now));

        // Slide session expiration forward on active user interaction (2 hours from now)
        const newExpiry = now + SESSION_DURATION_MS;
        sessionStorage.setItem(STORAGE_KEY_SESSION_EXPIRES_AT, String(newExpiry));
        localStorage.setItem(STORAGE_KEY_SESSION_EXPIRES_AT, String(newExpiry));
    } catch {
        // storage unavailable
    }
}
