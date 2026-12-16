/**
 * Requests are authenticated by the httpOnly admin cookies the backend sets at login;
 * there is no token to pass from page code.
 */
export interface ApiRequestProps {
    url: string;
    /** Cancels the request, e.g. the `signal` React Query passes to a query function. */
    signal?: AbortSignal;
    /** Overrides the default request timeout, in milliseconds. */
    timeoutMs?: number;
}

export interface GetDataProps extends ApiRequestProps { }

export interface PostDataProps extends ApiRequestProps {
    body: Record<string, unknown>;
}

export interface PatchDataProps extends PostDataProps { }

export interface PutDataProps extends PostDataProps { }

export interface DeleteDataProps extends ApiRequestProps { }

export interface FormDataProps extends ApiRequestProps {
    body: FormData;
}
