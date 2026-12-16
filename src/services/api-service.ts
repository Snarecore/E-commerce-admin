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

type SessionExpiredListener = () => void;
const sessionExpiredListeners = new Set<SessionExpiredListener>();

/**
 * Registers what the app does when the server says the session is gone (the app shell clears
 * the user and routes to /login). Returns an unsubscribe function.
 */
export function onSessionExpired(listener: SessionExpiredListener): () => void {
    sessionExpiredListeners.add(listener);
    return () => {
        sessionExpiredListeners.delete(listener);
    };
}

/** Clears the local session and hands navigation to the app, so no full page reload is needed. */
function endLocalSession(): void {
    removeStoredUser();
    if (sessionExpiredListeners.size > 0) {
        sessionExpiredListeners.forEach((listener) => listener());
        return;
    }
    // Nothing mounted to handle it (should not happen once the app has started): fall back to a reload.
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
        const timeout = timeoutSignal(DEFAULT_TIMEOUT_MS);
        try {
            const response = await fetch(`${getApiUrl()}auth/refresh-token`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                signal: timeout.signal,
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
            timeout.clear();
            refreshPromise = null;
        }
    })();

    return refreshPromise;
}

const NO_REFRESH_PATHS = ["auth/login", "auth/refresh", "auth/logout"];

/** JSON calls should answer quickly; uploads and exports get longer. */
const DEFAULT_TIMEOUT_MS = 30_000;
const UPLOAD_TIMEOUT_MS = 120_000;

/** An AbortSignal that fires after `ms`; `clear` stops the timer once the request has finished. */
function timeoutSignal(ms: number): { signal: AbortSignal; clear: () => void } {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new DOMException("Request timed out", "TimeoutError")), ms);
    return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

/** Aborts when either the caller's signal or the timeout fires. */
function combineSignals(timeout: AbortSignal, caller?: AbortSignal): AbortSignal {
    if (!caller) return timeout;
    const controller = new AbortController();
    const forward = (source: AbortSignal) => () => controller.abort(source.reason);
    if (caller.aborted) controller.abort(caller.reason);
    else if (timeout.aborted) controller.abort(timeout.reason);
    else {
        caller.addEventListener("abort", forward(caller), { once: true });
        timeout.addEventListener("abort", forward(timeout), { once: true });
    }
    return controller.signal;
}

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

interface RequestConfig {
    signal?: AbortSignal;
    timeoutMs?: number;
}

/**
 * Sends one API request with the session cookie and returns the successful response.
 * Retries once after a silent refresh on 401, enforces a timeout, and throws ApiError for
 * HTTP and network failures. A cancellation by the caller's own signal is rethrown as-is,
 * so React Query treats it as a cancel rather than an error.
 */
async function sendRequest(url: string, options: RequestInit, config: RequestConfig = {}, isRetry = false): Promise<Response> {
    const timeout = timeoutSignal(config.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    let response: Response;
    try {
        response = await fetch(`${getApiUrl()}${url}`, {
            ...options,
            credentials: "include",
            signal: combineSignals(timeout.signal, config.signal),
        });
    } catch (error) {
        if (config.signal?.aborted) throw error;
        if (timeout.signal.aborted) {
            throw new ApiError(0, "The server took too long to respond. Please try again.");
        }
        throw new ApiError(0, error instanceof Error && error.message ? error.message : "Network error. Please check your connection.");
    } finally {
        timeout.clear();
    }

    if (response.status === 401 && !isRetry && !NO_REFRESH_PATHS.some((p) => url.includes(p))) {
        if (await refreshAccessToken()) {
            return sendRequest(url, options, config, true);
        }
    }

    if (!response.ok) {
        throw await toApiError(response);
    }
    return response;
}

async function apiRequest<T>(url: string, options: RequestInit, config?: RequestConfig): Promise<T> {
    const response = await sendRequest(url, options, config);
    // 204 No Content and other empty bodies
    const text = await response.text();
    return (text ? JSON.parse(text) : {}) as T;
}

const JSON_HEADERS: HeadersInit = { "Content-Type": "application/json" };

export function getData<T>({ url, signal, timeoutMs }: GetDataProps): Promise<T> {
    return apiRequest<T>(url, { headers: JSON_HEADERS, method: "GET", cache: "no-cache" }, { signal, timeoutMs });
}

export function postData<T>({ url, body, signal, timeoutMs }: PostDataProps): Promise<T> {
    return apiRequest<T>(url, { headers: JSON_HEADERS, method: "POST", body: JSON.stringify(body) }, { signal, timeoutMs });
}

export function patchData<T>({ url, body, signal, timeoutMs }: PatchDataProps): Promise<T> {
    return apiRequest<T>(url, { headers: JSON_HEADERS, method: "PATCH", body: JSON.stringify(body) }, { signal, timeoutMs });
}

export function putData<T>({ url, body, signal, timeoutMs }: PutDataProps): Promise<T> {
    return apiRequest<T>(url, { headers: JSON_HEADERS, method: "PUT", body: JSON.stringify(body) }, { signal, timeoutMs });
}

export function deleteData<T>({ url, signal, timeoutMs }: DeleteDataProps): Promise<T> {
    return apiRequest<T>(url, { headers: JSON_HEADERS, method: "DELETE" }, { signal, timeoutMs });
}

export function postFormData<T>({ url, body, signal, timeoutMs = UPLOAD_TIMEOUT_MS }: FormDataProps): Promise<T> {
    return apiRequest<T>(url, { method: "POST", body }, { signal, timeoutMs });
}

export function patchFormData<T>({ url, body, signal, timeoutMs = UPLOAD_TIMEOUT_MS }: FormDataProps): Promise<T> {
    return apiRequest<T>(url, { method: "PATCH", body }, { signal, timeoutMs });
}

/** Fetches a binary response (e.g. CSV export) with the session cookie, refreshing once on 401. */
export async function getBlob(url: string, config: RequestConfig = {}): Promise<Blob> {
    const response = await sendRequest(url, { method: "GET" }, { timeoutMs: UPLOAD_TIMEOUT_MS, ...config });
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
