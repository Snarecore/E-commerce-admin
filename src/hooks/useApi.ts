import { useCallback, useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { deleteData, getData, patchData, postData, putData, postFormData, patchFormData, getErrorMessage, isApiError } from "../services/api-service";
import { showErrorToast, showSuccessToast } from "../utils/toast-utils";

interface ApiResponse<T> {
    data: T;
    statusCode: number;
    message: string;
    total?: number;
    pageCount?: number;
}

interface PaginateApiResponse<T> {
    statusCode: number;
    message: string;
    data: {
        data: T[];         
        total: number;     
        page: number;      
        limit: number;     
        pageCount: number; 
    };
}

interface MutationProps {
    url: string;
    body?: Record<string, unknown>;
}

/**
 * A request that `handleApiMutation` can send. These are plain async functions, not React Query
 * mutations: pages track their own loading state, so creating six `useMutation` observers in every
 * component that calls `useAPI()` only cost renders. The `mutateAsync` name is kept for existing callers.
 */
export interface ApiMutation {
    mutateAsync: (variables: MutationProps) => Promise<unknown>;
}

interface HandleMutationProps {
    mutation: ApiMutation;
    url: string;
    body: Record<string, unknown>;
    invalidateQueryKey?: string[];
    showSuccessMessage?: boolean;
    showErrorMessage?: boolean;
    requiredFields?: Array<{ key: string; value: string; label: string; }>;
}

interface GetResponseProps {
    queryKey: string[];
    url: string;
    enabled?: boolean;
    refetchOnWindowFocus?: boolean;
    refetchOnMount?: boolean;
    refetchInterval?: number;
    showToast?: boolean;
    staleTime?: number;
}

interface ValidationProps {
    body: Record<string, unknown>;
    requiredFields: Array<{ key: string; value: string; label: string; }>;
}

interface HandleDeleteProps {
    url: string;
    invalidateQueryKey?: string[];
    showSuccessMessage?: boolean;
}

interface FetchDataProps {
    apiUrl: string;
}

const isSuccessfulResponse = <T extends { statusCode: number }>(response: T): boolean => {
    return response.statusCode === 200 || response.statusCode === 201;
};

const handleErrorMessage = (error: unknown) => {
    if (error instanceof Error) {
        showErrorToast(getErrorMessage(error));
        return;
    }
    if (error && typeof error === 'object') {
        const errorObj = error as { 
            response?: { data?: { message?: string | string[] } }; 
            data?: { message?: string | string[] }; 
            message?: string | string[]; 
        };
        const errorMessage = errorObj.response?.data?.message || errorObj.data?.message || errorObj.message;
        if (errorMessage) {
            Array.isArray(errorMessage) ? errorMessage.forEach((m) => showErrorToast(m)) : showErrorToast(errorMessage);
        }
    }
};

/** Serialises a plain object to multipart form data: files as-is, object/array-of-object values as JSON. */
const toFormData = (body: Record<string, unknown> | undefined, skipEmpty: boolean): FormData => {
    if (!body || typeof body !== "object") {
        throw new Error("Invalid request body.");
    }
    const formData = new FormData();
    for (const [key, value] of Object.entries(body)) {
        if (skipEmpty && (value === undefined || value === null)) continue;
        if (value instanceof File) {
            formData.append(key, value);
        } else if (Array.isArray(value)) {
            const isObjectArray = value.every((item) => typeof item === "object" && !(item instanceof File));
            if (isObjectArray) {
                formData.append(key, JSON.stringify(value));
            } else {
                value.forEach((item) => formData.append(key, item));
            }
        } else if (typeof value === "object" && value !== null) {
            formData.append(key, JSON.stringify(value));
        } else {
            formData.append(key, value as any);
        }
    }
    return formData;
};

const asBody = (body: Record<string, unknown> | undefined) => body ?? {};

// Stable module-level requests: identical for every component, so they are created once.
const deleteMutation: ApiMutation = { mutateAsync: ({ url }) => deleteData({ url }) };
const postMutation: ApiMutation = { mutateAsync: ({ url, body }) => postData({ url, body: asBody(body) }) };
const patchMutation: ApiMutation = { mutateAsync: ({ url, body }) => patchData({ url, body: asBody(body) }) };
const putMutation: ApiMutation = { mutateAsync: ({ url, body }) => putData({ url, body: asBody(body) }) };
// POST keeps null/undefined fields (sent as "null"/"undefined" strings, as before); PATCH skips them
// so a partial update does not overwrite stored values.
const postFormMutation: ApiMutation = { mutateAsync: ({ url, body }) => postFormData({ url, body: toFormData(body, false) }) };
const patchFormMutation: ApiMutation = { mutateAsync: ({ url, body }) => patchFormData({ url, body: toFormData(body, true) }) };

/** Loads one page of a paginated list endpoint and reports a failed load once per error. */
export const usePaginatedQuery = <T>({
    queryKey,
    url,
    enabled = true,
    refetchOnWindowFocus = false,
    refetchOnMount = true,
    refetchInterval,
    showToast = true,
    staleTime = 30000
}: GetResponseProps) => {
    const {
        data: response,
        error,
        isLoading,
        isFetching,
        ...queryProps
    } = useQuery<PaginateApiResponse<T>, Error>({
        queryKey,
        // React Query aborts the request when the query is cancelled or its key changes.
        queryFn: ({ signal }) => getData<PaginateApiResponse<T>>({ url, signal }),
        refetchOnWindowFocus,
        refetchOnMount,
        staleTime,
        refetchInterval,
        enabled,
        placeholderData: (previousData) => previousData
    });

    let data: T[] = [];
    let totalItems = 0;
    let pageCount = 1;

    // Report a failed load once per error, not on every render. A fixed toast id keeps
    // several tables failing together (e.g. a missing permission) down to one toast.
    useEffect(() => {
        if (!error) return;
        if (showToast) {
            showErrorToast(getErrorMessage(error), isApiError(error) && error.isForbidden ? "permission-denied" : undefined);
        } else {
            console.error(error.message);
        }
    }, [error, showToast]);

    if (!error && response?.statusCode === 200 && response?.data) {
        const { data: apiData, total, pageCount: apiPageCount } = response.data;
        data = apiData as T[];
        totalItems = total ?? 0;
        pageCount = apiPageCount ?? 1;
    }

    const isForbidden = isApiError(error) && error.isForbidden;

    return { data, totalItems, pageCount, response: response?.data, isLoading, isFetching, error, isForbidden, ...queryProps };
};

const fetchData = async ({ apiUrl }: FetchDataProps) => {
    try {
        const response = await getData({ url: apiUrl }) as any;
        if (response && !response.error) {
            if (response.statusCode === 200 || response.statusCode === 201) {
                return response.data !== undefined ? response.data : response;
            } else if (response.data !== undefined) {
                return response.data;
            } else if (response.message) {
                showErrorToast(response.message);
            }
        } else if (response?.message) {
            showErrorToast(response.message);
        }
    } catch (e: any) {
        showErrorToast(getErrorMessage(e, "Failed to fetch data"));
    }
};

const validateFormData = ({
    body,
    requiredFields
}: ValidationProps): boolean => {
    if (requiredFields?.length > 0) {
        for (const { key: fieldKey, value: fieldValue, label: fieldLabel } of requiredFields) {
            const fieldName = fieldValue || fieldKey;
            const fieldVariable = body[fieldKey];

            if (!fieldVariable || (typeof fieldVariable === 'string' && fieldVariable.length === 0) || (Array.isArray(fieldVariable) && fieldVariable.length === 0)) {
                const action = fieldLabel === "image" ? "upload" : fieldLabel === "dropdown" ? "select" : "enter";
                showErrorToast(`Please ${action} ${fieldName}.`);
                return false;
            }
        }
    }
    return true;
};

export const useAPI = () => {
    const queryClient = useQueryClient();

    const invalidate = useCallback(async (queryKey?: string[]) => {
        if (queryKey && queryKey.length > 0) {
            await queryClient.invalidateQueries({ queryKey, exact: false, refetchType: 'all' });
        }
    }, [queryClient]);

    const handleApiMutation = useCallback(async <T>({
        mutation,
        url,
        body = {},
        invalidateQueryKey = [],
        showSuccessMessage = true,
        showErrorMessage = true,
        requiredFields = []
    }: HandleMutationProps) => {
        try {
            if (validateFormData({ body, requiredFields })) {
                const response = await mutation.mutateAsync({ url, body }) as ApiResponse<T>;
                if (isSuccessfulResponse(response)) {
                    if (showSuccessMessage) showSuccessToast(response?.message);
                    await invalidate(invalidateQueryKey);
                    return { success: true, data: response };
                }
                if (response?.message && showErrorMessage) handleErrorMessage(response);
                return { success: false, error: response };
            }
            return { success: false, error: new Error("Validation failed") };
        } catch (e: any) {
            if (showErrorMessage) handleErrorMessage(e);
            return { success: false, error: e };
        }
    }, [invalidate]);

    const handleDeleteAPI = useCallback(async <T>({
        url,
        invalidateQueryKey,
        showSuccessMessage = true
    }: HandleDeleteProps) => {
        try {
            const response = await deleteMutation.mutateAsync({ url }) as ApiResponse<T>;
            if (isSuccessfulResponse(response)) {
                if (showSuccessMessage) {
                    showSuccessToast(response.message);
                }
                await invalidate(invalidateQueryKey);
                return response;
            } else {
                handleErrorMessage(response);
            }
        } catch (e: any) {
            handleErrorMessage(e);
        }
    }, [invalidate]);

    return useMemo(() => ({
        deleteMutation,
        postMutation,
        patchMutation,
        putMutation,
        postFormMutation,
        patchFormMutation,
        fetchData,
        usePaginatedQuery,
        handleApiMutation,
        handleDeleteAPI
    }), [handleApiMutation, handleDeleteAPI]);
};
