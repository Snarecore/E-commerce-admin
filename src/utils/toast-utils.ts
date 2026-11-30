import toast from "react-hot-toast";

export const showSuccessToast = (message: string) => {
    toast.success(message, {
        duration: 3000,
        style: { 
            background: "#4caf50", 
            color: "#fff" 
        }
    });
};

/** Pass an `id` to collapse repeats of the same error (e.g. several tables denied at once) into one toast. */
export const showErrorToast = (message: string, id?: string) => {
    toast.error(message, {
        id,
        duration: 3000,
        style: { 
            background: "#d32f2f", 
            color: "#fff"
        }
    });
};

export const showLoadingToast = (message: string) => {
    return toast.loading(message);
};

export const dismissToast = (toastId: string) => {
    toast.dismiss(toastId);
};
