/**
 * Authoritative Environment & API URL Configuration for Cloth-admin
 * Single Source of Truth for Base API URLs, Origins, and Socket URLs.
 */

const stripTrailingSlash = (url: string): string => url.replace(/\/+$/, "");

export const getApiBaseUrl = (): string => {
    const envUrl = import.meta.env.VITE_API_BASE_URL;
    if (envUrl && typeof envUrl === "string" && envUrl.trim() && envUrl !== "undefined") {
        return stripTrailingSlash(envUrl.trim());
    }

    // Default to same-origin relative API path (handled by Vercel rewrite in prod and Vite proxy in dev)
    return "/api/v1";
};

export const getApiBaseUrlWithTrailingSlash = (): string => {
    return `${getApiBaseUrl()}/`;
};

/**
 * Where the panel opens its Socket.IO connection, or null when there is none to use.
 *
 * - VITE_SOCKET_URL: the always-on backend origin (required in production when the API is
 *   proxied through this origin, because the proxy cannot carry WebSocket upgrades).
 * - An absolute VITE_API_BASE_URL: its origin.
 * - Development: this origin, which the Vite dev proxy forwards to the backend.
 * - Otherwise null: real-time is off and pages fall back to their normal refetching, instead of
 *   reconnecting forever against a host that cannot answer.
 */
export const getSocketUrl = (): string | null => {
    const socketEnv = import.meta.env.VITE_SOCKET_URL;
    if (socketEnv && typeof socketEnv === "string" && socketEnv.trim() && socketEnv !== "undefined") {
        return stripTrailingSlash(socketEnv.trim());
    }

    const api = getApiBaseUrl();
    if (/^https?:\/\//i.test(api)) return new URL(api).origin;

    if (import.meta.env.DEV && typeof window !== "undefined") return window.location.origin;
    return null;
};
