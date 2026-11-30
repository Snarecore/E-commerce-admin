import { GetDataProps, PostDataProps, PatchDataProps, PutDataProps, DeleteDataProps, FormDataProps } from "../models/api-models";
import { removeStoredUser, recordUserActivity, broadcastAuthEvent } from "../utils/auth-storage";
import { getApiBaseUrlWithTrailingSlash } from "../config/env";

const getApiUrl = () => getApiBaseUrlWithTrailingSlash();

/**
 * Thrown for every failed request (non-2xx response or network failure), so React Query
 * marks the query as errored and mutation callers land in their `catch`, instead of a
 * 403 looking like an empty successful result.
 */
export class ApiError extends Error {
    /** HTTP status, or 0 when the request never got a response. */
    readonly status: number;
    readonly data: unknown;

    constructor(status: number, message: string, data?: unknown) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.data = data;
    }

    get isForbidden(): boolean {
        return this.status === 403;
    }

    get isUnauthorized(): boolean {
        return this.status === 401;
    }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

export const PERMISSION_DENIED_MESSAGE = "You don't have permission to do this. Ask an admin with role management access.";

/** The message to show a person for any thrown value. */
export const getErrorMessage = (e: unknown, fallback = "Something went wrong."): string => {
    if (isApiError(e) && e.isForbidden) return PERMISSION_DENIED_MESSAGE;
    if (e instanceof Error && e.message) return e.message;
    if (typeof e === "string" && e) return e;
    return fallback;
};

let refreshPromise: Promise<boolean> | null = null;

/** Sends the user to the login page once the server says the session is gone. */
function endLocalSession(): void {
    removeStoredUser();
    if (typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
        window.location.href = "/login";
    }
}

/**
 * Rotates the session using the httpOnly refresh cookie. Concurrent callers share one request.
 * Resolves true when the server issued a new access cookie.
 */
export function refreshAccessToken(): Promise<boolean> {
    if (refreshPromise) return refreshPromise;

    refreshPromise = (async () => {
        try {
            const response = await fetch(`${getApiUrl()}auth/refresh-token`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
            });

            if (response.ok) {
                recordUserActivity();
                broadcastAuthEvent({ type: "REFRESH_SUCCESS" });
                return true;
            }

            // Only a definitive 401 means the refresh session is expired or revoked
            if (response.status === 401) endLocalSession();
            return false;
        } catch (err) {
            // A network failure must not log the user out
            console.warn("[Auth] Network error during silent token refresh:", err);
            return false;
        } finally {
            refreshPromise = null;
        }
    })();

    return refreshPromise;
}

const NO_REFRESH_PATHS = ["auth/login", "auth/refresh", "auth/logout"];

async function toApiError(response: Response): Promise<ApiError> {
    const errData = (await response.json().catch(() => null)) as { message?: unknown; data?: { message?: unknown } } | null;
    if (response.status === 413) {
        return new ApiError(413, "Selected image(s) or payload size is too large (exceeds limit). Please upload smaller image files.", errData);
    }
    if (response.status === 429) {
        return new ApiError(429, typeof errData?.message === "string" ? errData.message : "Too many requests. Please wait a minute before trying again.", errData);
    }
    const rawMsg = errData?.message || errData?.data?.message || `Failed (${response.status}): ${response.statusText}`;
    const message = Array.isArray(rawMsg) ? rawMsg.join(", ") : String(rawMsg);
    return new ApiError(response.status, message, errData);
}

async function apiRequest<T>(url: string, options: RequestInit, isRetry = false): Promise<T> {
    let response: Response;
    try {
        response = await fetch(`${getApiUrl()}${url}`, { ...options, credentials: "include" });
    } catch (error) {
        throw new ApiError(0, error instanceof Error && error.message ? error.message : "Network error. Please check your connection.");
    }

    if (response.status === 401 && !isRetry && !NO_REFRESH_PATHS.some((p) => url.includes(p))) {
        if (await refreshAccessToken()) {
            return apiRequest<T>(url, options, true);
        }
    }

    if (!response.ok) {
        throw await toApiError(response);
    }

    // 204 No Content and other empty bodies
    const text = await response.text();
    return (text ? JSON.parse(text) : {}) as T;
}

const JSON_HEADERS: HeadersInit = { "Content-Type": "application/json" };

export function getData<T>({ url }: GetDataProps): Promise<T> {
    return apiRequest<T>(url, { headers: JSON_HEADERS, method: "GET", cache: "no-cache" });
}

export function postData<T>({ url, body }: PostDataProps): Promise<T> {
    return apiRequest<T>(url, { headers: JSON_HEADERS, method: "POST", body: JSON.stringify(body) });
}

export function patchData<T>({ url, body }: PatchDataProps): Promise<T> {
    return apiRequest<T>(url, { headers: JSON_HEADERS, method: "PATCH", body: JSON.stringify(body) });
}

export function putData<T>({ url, body }: PutDataProps): Promise<T> {
    return apiRequest<T>(url, { headers: JSON_HEADERS, method: "PUT", body: JSON.stringify(body) });
}

export function deleteData<T>({ url }: DeleteDataProps): Promise<T> {
    return apiRequest<T>(url, { headers: JSON_HEADERS, method: "DELETE" });
}

export function postFormData<T>({ url, body }: FormDataProps): Promise<T> {
    return apiRequest<T>(url, { method: "POST", body });
}

export function patchFormData<T>({ url, body }: FormDataProps): Promise<T> {
    return apiRequest<T>(url, { method: "PATCH", body });
}

/** Fetches a binary response (e.g. CSV export) with the session cookie, refreshing once on 401. */
export async function getBlob(url: string, isRetry = false): Promise<Blob> {
    let response: Response;
    try {
        response = await fetch(`${getApiUrl()}${url}`, { method: "GET", credentials: "include" });
    } catch (error) {
        throw new ApiError(0, error instanceof Error && error.message ? error.message : "Network error. Please check your connection.");
    }
    if (response.status === 401 && !isRetry && (await refreshAccessToken())) {
        return getBlob(url, true);
    }
    if (!response.ok) throw await toApiError(response);
    return response.blob();
}

/** Ends the server session (revokes the refresh session and clears the auth cookies). */
export async function logoutRequest(): Promise<void> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
        await fetch(`${getApiUrl()}auth/logout`, {
            method: "POST",
            credentials: "include",
            headers: JSON_HEADERS,
            signal: controller.signal,
        });
    } finally {
        clearTimeout(timer);
    }
}
