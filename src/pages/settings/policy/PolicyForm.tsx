import { ChangeEvent, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import CmsSkeleton from "../../../components/skeleton/CmsSkeleton";
import TextEditor from "../../../components/Editor/TextEditor";
import { useAPI } from "../../../hooks/useApi";
import { PolicyPageConfig } from "./policy-pages";

interface PolicyFields {
    title: string;
    description: string;
}

const EMPTY_FIELDS: PolicyFields = { title: "", description: "" };

const requiredFields = [
    { key: "title", value: "title", label: "text" },
    { key: "description", value: "description", label: "text" },
];

/** Edits one CMS policy (title + rich-text body). Used by every policy page. */
const PolicyForm = ({ policy }: { policy: PolicyPageConfig }) => {
    const { postMutation, fetchData, handleApiMutation } = useAPI();
    const [fieldValues, setFieldValues] = useState<PolicyFields>(EMPTY_FIELDS);
    const [isSaving, setIsSaving] = useState(false);

    const { data: saved, isLoading, isError, refetch } = useQuery({
        queryKey: [policy.queryKey],
        queryFn: async () => {
            const data = await fetchData({ apiUrl: policy.apiUrl });
            if (data === null) return { title: policy.title, description: "" };
            if (data?.slug !== policy.slug || typeof data.title !== "string" || typeof data.description !== "string") {
                throw new Error("Unable to load this policy.");
            }
            return { title: data.title as string, description: data.description as string };
        },
        retry: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });

    useEffect(() => {
        if (saved) setFieldValues(saved);
    }, [saved]);

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        const { name, value } = event.target;
        setFieldValues((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async () => {
        setIsSaving(true);
        try {
            // Invalidating this policy's own key refetches it, which refreshes the form.
            await handleApiMutation({
                mutation: postMutation,
                url: policy.apiUrl,
                body: { ...fieldValues },
                invalidateQueryKey: [policy.queryKey],
                showSuccessMessage: true,
                showErrorMessage: true,
                requiredFields,
            });
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) return <CmsSkeleton />;

    if (isError) return (
        <div role="alert" className="p-4">
            Could not load {policy.title}.{" "}
            <button type="button" className="underline" onClick={() => void refetch()}>Retry</button>
        </div>
    );

    const titleInputId = `${policy.queryKey}-title`;

    return (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-3 mb-5">
                <div>
                    <label htmlFor={titleInputId} className="block text-[14px] font-medium text-[#212b36] mb-1">
                        Page Title<span className="text-red-500">*</span>
                    </label>
                    <input
                        id={titleInputId}
                        type="text"
                        name="title"
                        maxLength={255}
                        value={fieldValues.title}
                        onChange={handleChange}
                        className="w-full p-2 border border-gray-300 rounded-md focus:ring-[var(--color-primary)] focus:outline-none"
                        required
                    />
                </div>
            </div>
            <div className="grid grid-cols-1 gap-3 mb-5">
                <TextEditor
                    maxWords={null}
                    value={fieldValues.description}
                    onChange={(value) => setFieldValues((prev) => ({ ...prev, description: value }))}
                />
            </div>

            <div className="flex justify-end gap-3">
                <button
                    type="button"
                    onClick={() => setFieldValues(saved ?? EMPTY_FIELDS)}
                    disabled={isSaving}
                    className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50 cursor-pointer"
                >
                    Cancel
                </button>
                <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={isSaving || !fieldValues.title.trim() || !fieldValues.description.replace(/<[^>]*>|&nbsp;/gi, "").trim()}
                    className="px-4 py-2 bg-[var(--color-primary)] text-white rounded-md hover:bg-[var(--color-primary-hover)] disabled:opacity-60 cursor-pointer"
                >
                    {isSaving ? "Saving..." : "Save"}
                </button>
            </div>
        </div>
    );
};

export default PolicyForm;
