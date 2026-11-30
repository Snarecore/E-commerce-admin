/**
 * Requests are authenticated by the httpOnly admin cookies the backend sets at login;
 * there is no token to pass from page code.
 */
export interface ApiRequestProps {
    url: string;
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
