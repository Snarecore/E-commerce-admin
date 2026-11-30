import { ChangeEvent, useState } from "react";
import Modal from "../../../../components/modals/CommonModal";
import { useAPI } from "../../../../hooks/useApi";
import apiConfig from "../../../../config/api.json";
import { adminRegistrationQueryKey } from "../../../../config/query-key";
import InputField from "../../../../components/Inputs/InputField";
import Button from "../../../../components/buttons/ButtonStyleOne";
import { Role } from "../../../../enum/role.enum";
import { showErrorToast } from "../../../../utils/toast-utils";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAccess, usePermissionCatalog } from "../../../../hooks/usePermissions";
import { PERMISSION_QUERY_KEYS, fetchRoles, getAllPermissionKeys, isWithinGrants } from "../../../../utils/permission-utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";


const initialFieldValues = {
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    role: Role.ADMIN
};

const requiredFields = [
    { key: "name", value: "name", label: "text" },
    { key: "phone", value: "phone", label: "text" },
    { key: "email", value: "email", label: "text" },
    { key: "password", value: "password", label: "text" },
    { key: "confirmPassword", value: "confirm password", label: "text" }
];


interface CreateAdminFormProps {
    isOpen: boolean;
    onClose: () => void;
    editData?: unknown;
    fetchData: () => void;
}

const CreateAdminForm = ({ isOpen, onClose, editData, fetchData }: CreateAdminFormProps) => {
    const { postMutation, handleApiMutation } = useAPI();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { can, superAdmin: actorIsSuper } = useAccess();
    const [fieldValues, setFieldValues] = useState(initialFieldValues);
    // "none" | "super" | <role id>. The backend validates it against the creator's own access.
    const [access, setAccess] = useState<string>("none");
    const canReadRoles = can("role_management:read");
    const rolesQuery = useQuery({ queryKey: PERMISSION_QUERY_KEYS.roles, queryFn: fetchRoles, enabled: isOpen && canReadRoles });
    const { data: catalog = [] } = usePermissionCatalog();
    const grantable = actorIsSuper ? null : new Set(getAllPermissionKeys(catalog).filter((k) => can(k)));
    const assignableRoles = (rolesQuery.data ?? []).filter((r) => isWithinGrants(r.permissions, grantable));
    const [isLoading, setIsLoading] = useState(false);

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        const { name, value } = event.target;
        setFieldValues((prev) => ({
            ...prev,
            [name]: value
        }));
    };

    const validateEmail = (email: string) => {
        const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return regex.test(email);
      };

    const handleSubmitForm = async () => {
        if (!validateEmail(fieldValues.email)) {
            showErrorToast("Invalid email address");
            return;
        }
        
        if (fieldValues.password !== fieldValues.confirmPassword) {
            showErrorToast("Passwords do not match");
            return;
        }

        let result: Awaited<ReturnType<typeof handleApiMutation>> | undefined;
        setIsLoading(true);
        try {
            result = await handleApiMutation({
                mutation: postMutation,
                url: apiConfig.auth.registrationUrl,
                body: {
                    ...fieldValues,
                    ...(access === "super" ? { superAdmin: true } : access !== "none" ? { roleId: access } : {})
                },
                invalidateQueryKey: [adminRegistrationQueryKey],
                showSuccessMessage: false,
                showErrorMessage: true,
                requiredFields
            });
        } finally {
            setIsLoading(false);
        }
        if (result?.success) {
            onClose();
            fetchData();
            queryClient.invalidateQueries({ queryKey: PERMISSION_QUERY_KEYS.list });

            setFieldValues(initialFieldValues);
            if (access !== "none") {
                toast.success("Admin created with the selected access.");
            } else if (can("role_management:update")) {
                toast.success("Admin created with no access yet. Assign a role to grant access.");
                navigate("/roles?tab=admins");
            } else {
                toast.success("Admin created with no access yet. Ask an admin with Roles & Permissions access to assign a role.", { duration: 6000 });
            }
            setAccess("none");
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={editData ? "Edit Admin" : "Create New Admin"}
            footerButtons={
                <>
                    <Button label="Cancel" onClick={onClose} color="var(--color-secondary)" hoverColor="var(--color-secondary-hover)" />
                    <Button
                        label="Save"
                        onClick={handleSubmitForm}
                        color="var(--color-primary)"
                        hoverColor="var(--color-primary-hover)"
                        isLoading={isLoading}
                        disabled={isLoading}
                    />
                </>
            }
        >
            <div className="space-y-3">
                <div>
                    <InputField label="Name" type="text"
                        name="name"
                        value={fieldValues.name}
                        required
                        onChange={handleChange} />
                </div>

                <div>
                    <InputField label="Email" type="text"
                        name="email"
                        value={fieldValues.email}
                        required
                        onChange={handleChange} />
                </div>

                <div>
                    <InputField label="Phone" type="text"
                        name="phone"
                        value={fieldValues.phone}
                        required
                        onChange={handleChange} />
                </div>

                <div>
                    <InputField label="Password" type="text"
                        name="password"
                        value={fieldValues.password}
                        required
                        onChange={handleChange} />
                </div>

                <div>
                    <InputField label="Confirm Password" type="text"
                        name="confirmPassword"
                        value={fieldValues.confirmPassword}
                        required
                        onChange={handleChange} />
                </div>

                {canReadRoles && (
                    <div className="flex flex-col gap-1">
                        <label htmlFor="new-admin-access" className="text-sm font-medium text-[var(--ui-text)]">Access</label>
                        <select
                            id="new-admin-access"
                            value={access}
                            onChange={(e) => setAccess(e.target.value)}
                            className="px-3 py-2 text-sm bg-[var(--ui-surface-muted)] text-[var(--ui-text)] border border-[var(--ui-border)] rounded-md focus:outline-none focus:ring-1 focus:ring-[var(--primary-color)]"
                        >
                            <option value="none">No access (assign a role later)</option>
                            {assignableRoles.map((r) => (
                                <option key={r.id} value={r.id}>{r.name}</option>
                            ))}
                            {actorIsSuper && <option value="super">Super Admin (every permission)</option>}
                        </select>
                    </div>
                )}
            </div>
        </Modal>
    );
};

export default CreateAdminForm;