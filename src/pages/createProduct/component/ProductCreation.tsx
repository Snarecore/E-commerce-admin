import { ChangeEvent, useState, useEffect } from "react";
import SelectInput from "../../../components/Inputs/SelectField";
import { RiArrowDropDownLine } from "react-icons/ri";
import TextEditor from "../../../components/Editor/TextEditor";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { IoMdAddCircleOutline, IoMdRemoveCircleOutline } from "react-icons/io";
import { useAPI } from "../../../hooks/useApi";
import { productQueryKey, productUniqueCodeQueryKey } from "../../../config/query-key";
import apiConfig from "../../../config/api.json";
import ProductImage from "./ProductImage";
import ImageUpload from "../../../components/image/ImageUpload";
import InputField from "../../../components/Inputs/InputField";
import Button from "../../../components/buttons/ButtonStyleOne";
import FileUpload from "../../../components/image/FileUpload";
import PageHeader from "../../../components/cards/PageHeader";

interface Option {
    label: string;
    value: string;
}

const initialFieldValues = {
    name: "",
    price: "",
    discountType: "",
    discountAmount: "",
    finalPrice: "",
    sku: "",
    videoUrl: "",
    cost: "",
    summary: "",
    description: "",
    mainCategoryId: "",
    firstCategoryId: "",
    secondCategoryId: "",
    mainCategoryName: "",
    firstCategoryName: "",
    secondCategoryName: "",
    productImages: [] as unknown[],
    featuredImage: null as File | string | null,
    fileUrl: "" as File | string | null,
    quantity: "",
    quantityAlert: "5",
}

const requiredFields = [
    { key: "name", value: "name", label: "name" },
    { key: "price", value: "price", label: "number" },
    { key: "sku", value: "sku", label: "text" },
    { key: "mainCategoryId", value: "main category", label: "dropdown" },
    { key: "firstCategoryId", value: "first category", label: "dropdown" },
]

const discountTypeOptions: Option[] = [
    { label: "Percentage", value: "PERCENT" },
    { label: "Fixed Amount", value: "FLAT" },
]

const getYouTubeEmbedUrl = (url?: string | null): string | null => {
    if (!url || typeof url !== "string") return null;
    const trimmed = url.trim();
    if (!trimmed) return null;
    const regExp = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts|live)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
    const match = trimmed.match(regExp);
    if (match && match[1]) {
        return `https://www.youtube-nocookie.com/embed/${match[1]}?rel=0`;
    }
    return null;
};

const ProductCreation = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const editData = location.state?.editData;
    // Editing never changes stock: the numbers on this form go stale as soon as anything sells.
    // Stock is changed only through Stock Adjustment, which writes a ledger entry.
    const isEdit = Boolean(editData);
    const storedSizeStock: Record<string, number> =
        editData?.sizeStock && typeof editData.sizeStock === "object" ? editData.sizeStock : {};
    const [isLoading, setIsLoading] = useState(false);
    const [status, setStatus] = useState<boolean>(true);
    const [description, setDescription] = useState("");
    const [uniqueCode, setUniqueCode] = useState("");
    const [productImages, setProductImages] = useState<(File | string)[]>([]);
    const [selectedDiscountType, setSelectedDiscountType] = useState<Option | null>(null);
    const [selectedMainCategory, setSelectedMainCategory] = useState<Option | null>(null);
    const [selectedFirstCategory, setSelectedFirstCategory] = useState<Option | null>(null);
    const [selectedSecondCategory, setSelectedSecondCategory] = useState<Option | null>(null);
    const [selectedSizes, setSelectedSizes] = useState<string[]>(["S", "M", "L", "XL", "XXL"]);
    const [sizeStockState, setSizeStockState] = useState<Record<string, number>>({ S: 0, M: 0, L: 0, XL: 0, XXL: 0 });
    const [isOpen, setIsOpen] = useState(true);
    const [fields, setFields] = useState<string[]>([""]);
    const [isFirstCategoryDisabled, setIsFirstCategoryDisabled] = useState(true);
    const [isSecondCategoryDisabled, setIsSecondCategoryDisabled] = useState(true);
    const { postFormMutation, handleApiMutation, usePaginatedQuery, patchFormMutation, fetchData } = useAPI();
    const [fieldValues, setFieldValues] = useState(initialFieldValues);
    const mainCategoryUrl = apiConfig.site.mainCategoryUrl;
    const firstCategoryUrl = apiConfig.site.firstCategoryUrl;
    const secondCategoryUrl = apiConfig.site.secondCategoryUrl;
    const productUniqueCodeUrl = apiConfig.site.productUniqueCodeUrl;
    const productUrl = apiConfig.inventory.productUrl;
    const [mainCategories, setMainCategories] = useState<any>([]);
    const [firstCategories, setFirstCategories] = useState<any[]>([]);
    const [secondCategories, setSecondCategories] = useState<any[]>([]);

    const fetchMainCategoryData = async () => {
        try {
            const res = await fetchData({ apiUrl: mainCategoryUrl });
            const list = res?.data?.data || res?.data || res?.mainCategory || [];
            setMainCategories(Array.isArray(list) ? list : []);
        } catch (err) {
            console.error("Fetch failed:", err);
        }
    };

    useEffect(() => {
        fetchMainCategoryData();
    }, []);

    const formattedMainCategories = (mainCategories || []).map((item: any) => ({
        label: item.name,
        value: item.id
    }));

    const fetchFirstCategoryData = async (mainCategoryId: string) => {
        try {
            const response = await fetchData({
                apiUrl: `${firstCategoryUrl}?mainCategoryId=${mainCategoryId}`
            });
            const list = response?.data?.data || response?.data || response?.firstCategories || [];
            setFirstCategories(Array.isArray(list) ? list : []);
        } catch (err) {
            console.error("Failed to fetch first categories", err);
        }
    };

    const fetchSecondCategoryData = async (firstCategoryId: string) => {
        try {
            const response = await fetchData({
                apiUrl: `${secondCategoryUrl}?firstCategoryId=${firstCategoryId}`
            });
            const list = response?.data?.data || response?.data || response?.secondCategories || [];
            setSecondCategories(Array.isArray(list) ? list : []);
        } catch (err) {
            console.error("Failed to fetch second categories", err);
        }
    };

    useEffect(() => {
        if (editData) {
            const priceVal = Number(editData.price) || 0;
            const discountVal = Number(editData.discountAmount) || 0;
            let finalPriceVal = priceVal;
            if (discountVal > 0) {
                const typeStr = (editData.discountType || "").toUpperCase();
                if (typeStr === "PERCENT" || typeStr.includes("PERCENTAGE")) {
                    finalPriceVal = priceVal - (priceVal * discountVal) / 100;
                } else if (typeStr === "FLAT" || typeStr.includes("FIXED") || typeStr.includes("AMOUNT")) {
                    finalPriceVal = priceVal - discountVal;
                }
            }

            setFieldValues({
                name: editData.name || "",
                price: editData.price || "",
                discountType: editData.discountType || "",
                discountAmount: editData.discountAmount || "",
                finalPrice: finalPriceVal > 0 ? finalPriceVal.toFixed(2) : editData.price || "",
                sku: editData.sku || "",
                videoUrl: editData.videoUrl || "",
                cost: editData.cost || "",
                summary: editData.summary || "",
                description: editData.description || "",
                mainCategoryId: editData.mainCategoryId || "",
                firstCategoryId: editData.firstCategoryId || "",
                secondCategoryId: editData.secondCategoryId || "",
                mainCategoryName: editData.mainCategoryName || "",
                firstCategoryName: editData.firstCategoryName || "",
                secondCategoryName: editData.secondCategoryName || "",
                productImages: editData.productImages || [],
                featuredImage: editData.featuredImage || null,
                fileUrl: editData.fileUrl || null,
                quantity: editData.quantity !== undefined ? String(editData.quantity) : "",
                quantityAlert: editData.quantityAlert !== undefined && editData.quantityAlert !== null ? String(editData.quantityAlert) : "5",
            });

            setDescription(editData.description || "");
            setUniqueCode(editData.sku || "");
            setStatus(editData.status === true || String(editData.status) === "true");
            if (editData.productImages && editData.productImages.length > 0) {
                setProductImages(editData.productImages.map((img: any) => img.imageUrl));
            }

            if (editData.sizeStock && typeof editData.sizeStock === 'object') {
                setSizeStockState(editData.sizeStock);
                const activeSizes = Object.keys(editData.sizeStock);
                if (activeSizes.length > 0) {
                    setSelectedSizes(activeSizes);
                }
            } else if (editData.sizes) {
                if (Array.isArray(editData.sizes)) {
                    setSelectedSizes(editData.sizes);
                } else if (typeof editData.sizes === 'string') {
                    setSelectedSizes(editData.sizes.split(',').map((s: any) => s.trim()).filter((s: any) => s));
                }
            } else {
                setSelectedSizes(["S", "M", "L", "XL", "XXL"]);
            }

            if (editData.discountType) {
                const typeStr = editData.discountType.toUpperCase();
                const isPercentage = typeStr === "PERCENT" || typeStr.includes("PERCENTAGE");
                const isFixed = typeStr === "FLAT" || typeStr.includes("FIXED") || typeStr.includes("AMOUNT");

                setSelectedDiscountType({
                    label: isPercentage ? "Percentage" : (isFixed ? "Fixed Amount" : "None"),
                    value: isPercentage ? "PERCENT" : (isFixed ? "FLAT" : "NONE")
                });
            } else {
                setSelectedDiscountType({
                    label: "None",
                    value: "NONE"
                });
            }

            if (editData.mainCategoryName) {
                setSelectedMainCategory({
                    label: editData.mainCategoryName,
                    value: editData.mainCategoryId || editData.mainCategoryName
                });
                setIsFirstCategoryDisabled(false);

                if (editData.mainCategoryId) {
                    fetchFirstCategoryData(editData.mainCategoryId);
                }
            }

            if (editData.firstCategoryName) {
                setSelectedFirstCategory({
                    label: editData.firstCategoryName,
                    value: editData.firstCategoryId || editData.firstCategoryName
                });
                setIsSecondCategoryDisabled(false);

                if (editData.firstCategoryId) {
                    fetchSecondCategoryData(editData.firstCategoryId);
                }
            }

            if (editData.secondCategoryName) {
                setSelectedSecondCategory({
                    label: editData.secondCategoryName,
                    value: editData.secondCategoryId || editData.secondCategoryName
                });
            }
            if (editData.summary) {
                if (Array.isArray(editData.summary)) {
                    setFields(editData.summary);
                } else if (typeof editData.summary === 'string') {
                    const summaryArray = editData.summary.split(/[\n,]/).map((item: string) => item.trim()).filter((item: string) => item);
                    setFields(summaryArray.length > 0 ? summaryArray : [""]);
                } else {
                    setFields([""]);
                }
            } else {
                setFields([""]);
            }

            if (editData.productImages?.length) {
                editData.productImages.map((img: any) => img.imageUrl);
            }

        }
    }, [editData]);

    useEffect(() => {
        if (selectedSizes && selectedSizes.length > 0 && sizeStockState) {
            const total = selectedSizes.reduce((sum, size) => {
                const qty = Number(sizeStockState[size]) || 0;
                return sum + qty;
            }, 0);
            setFieldValues((prev) => ({
                ...prev,
                quantity: String(total)
            }));
        } else if (selectedSizes && selectedSizes.length === 0) {
            setFieldValues((prev) => ({
                ...prev,
                quantity: "0"
            }));
        }
    }, [selectedSizes, sizeStockState]);

    const handleMainCategoryChange = (category: Option) => {
        setSelectedMainCategory(category);
        setIsFirstCategoryDisabled(false);
        setIsSecondCategoryDisabled(true);
        setSelectedFirstCategory(null);
        setSelectedSecondCategory(null);
        setFirstCategories([]);
        setSecondCategories([]);

        setFieldValues((prevState) => ({
            ...prevState,
            mainCategoryId: category.value,
            mainCategoryName: category.label,
            firstCategoryId: "",
            firstCategoryName: "",
            secondCategoryId: "",
            secondCategoryName: ""
        }));

        fetchFirstCategoryData(category.value);
    };

    const handleFirstCategoryChange = (category: Option) => {
        setSelectedFirstCategory(category);
        setIsSecondCategoryDisabled(false);
        setSelectedSecondCategory(null);
        setSecondCategories([]);

        setFieldValues((prevState) => ({
            ...prevState,
            firstCategoryId: category.value,
            secondCategoryId: "",
            secondCategoryName: ""
        }));

        fetchSecondCategoryData(category.value);
    };

    const handleSecondCategoryChange = (category: Option) => {
        setSelectedSecondCategory(category);
        setFieldValues((prevState) => ({
            ...prevState,
            secondCategoryId: category.value,
            secondCategoryName: category.label
        }));
    };

    const formattedFirstCategories = firstCategories.map((item: any) => ({
        label: item.name,
        value: item.id
    }));

    const formattedSecondCategories = secondCategories.map((item: any) => ({
        label: item.name,
        value: item.id
    }));

    const handleAdd = () => {
        setFields([...fields, ""]);
    };

    const handleRemove = (index: number) => {
        const updated = fields.filter((_, i) => i !== index);
        setFields(updated);
    };

    const handleSummaryChange = (index: number, value: string) => {
        const updated = [...fields];
        updated[index] = value;
        setFields(updated);
    };

    const handlePriceChange = (event: ChangeEvent<HTMLInputElement>) => {
        const newPrice = Number(event.target.value) || 0;
        setFieldValues((prevState) => {
            const discount = Number(prevState.discountAmount) || 0;
            let finalPrice = newPrice;
            if (discount > 0) {
                const type = selectedDiscountType?.value || "NONE";
                if (type === "PERCENT") {
                    finalPrice = newPrice - (newPrice * discount) / 100;
                } else if (type === "FLAT") {
                    finalPrice = newPrice - discount;
                }
            }
            return {
                ...prevState,
                price: event.target.value,
                finalPrice: finalPrice > 0 ? finalPrice.toFixed(2) : ""
            };
        });
    };

    const handleDiscountAmountChange = (event: ChangeEvent<HTMLInputElement>) => {
        const discount = Number(event.target.value) || 0;
        setFieldValues((prevState) => {
            const price = Number(prevState.price) || 0;
            let finalPrice = price;
            if (discount > 0) {
                const type = selectedDiscountType?.value || "NONE";
                if (type === "PERCENT") {
                    finalPrice = price - (price * discount) / 100;
                } else if (type === "FLAT") {
                    finalPrice = price - discount;
                }
            }
            return {
                ...prevState,
                discountAmount: event.target.value,
                finalPrice: finalPrice > 0 ? finalPrice.toFixed(2) : ""
            };
        });
    };

    const handleFinalPriceChange = (event: ChangeEvent<HTMLInputElement>) => {
        const finalPrice = Number(event.target.value) || 0;
        setFieldValues((prevState) => {
            const price = Number(prevState.price) || 0;
            let discount = 0;
            if (price > 0 && finalPrice > 0) {
                const type = selectedDiscountType?.value || "NONE";
                if (type === "PERCENT") {
                    discount = ((price - finalPrice) / price) * 100;
                } else if (type === "FLAT") {
                    discount = price - finalPrice;
                }
            }
            return {
                ...prevState,
                finalPrice: event.target.value,
                discountAmount: discount > 0 ? discount.toFixed(2) : ""
            };
        });
    };

    const handleDiscountTypeOptionChange = (option: Option | null) => {
        setSelectedDiscountType(option);
        setFieldValues((prevState) => {
            const price = Number(prevState.price) || 0;
            const discount = Number(prevState.discountAmount) || 0;
            let finalPrice = price;
            if (discount > 0 && option) {
                if (option.value === "PERCENT") {
                    finalPrice = price - (price * discount) / 100;
                } else if (option.value === "FLAT") {
                    finalPrice = price - discount;
                }
            }
            return {
                ...prevState,
                finalPrice: finalPrice > 0 ? finalPrice.toFixed(2) : ""
            };
        });
    };

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        const { name, value } = event.target;
        setFieldValues((prevState) => ({
            ...prevState,
            [name]: value
        }));
    };

    const resetForm = () => {
        setFieldValues(initialFieldValues);
        setFields([""]);
        setDescription("")
        setSelectedMainCategory(null);
        setSelectedFirstCategory(null);
        setSelectedSecondCategory(null);
        setSelectedSizes(["S", "M", "L", "XL", "XXL"]);
        setSizeStockState({ S: 0, M: 0, L: 0, XL: 0, XXL: 0 });
        setStatus(true);
    };

    const handleFeaturedImageUpload = (file: File | null) => {
        setFieldValues((prevState) => ({ ...prevState, featuredImage: file }));
    };

    const handleProductImagesUpload = (files: (File | string)[]) => {
        setProductImages(files);
    };

    const handleSubmitForm = async () => {
        setIsLoading(true);
        const mutation = editData ? patchFormMutation : postFormMutation;
        const url = editData ? `${productUrl}/${editData.id}` : productUrl;

        const filteredFields = fields.filter(f => f.trim() !== "");
        const summaryString = filteredFields.join(', ');

        const existingProductImages = productImages.filter((item) => typeof item === "string" && item.startsWith("http"));

        const sizeStockObj: Record<string, number> = {};
        selectedSizes.forEach((s) => {
            sizeStockObj[s] = sizeStockState[s] !== undefined ? Number(sizeStockState[s]) : 0;
        });
        const calculatedTotalQty = Object.values(sizeStockObj).reduce((sum, val) => sum + (Number(val) || 0), 0);
        if (isEdit) {
            // Only the set of sizes may change. Existing sizes keep their stored stock; new sizes start at 0.
            selectedSizes.forEach((s) => {
                sizeStockObj[s] = Number(storedSizeStock[s]) || 0;
            });
        }

        const payload: Record<string, any> = {
            ...fieldValues,
            price: Number(fieldValues.price) || 0,
            sku: uniqueCode,
            discountType: selectedDiscountType?.value || "NONE",
            discountAmount: fieldValues.discountAmount ? Number(fieldValues.discountAmount) : 0,
            summary: summaryString,
            description: description.trim(),
            mainCategoryId: selectedMainCategory?.value || "",
            mainCategoryName: selectedMainCategory?.label || "",
            firstCategoryId: selectedFirstCategory?.value || "",
            firstCategoryName: selectedFirstCategory?.label || "",
            secondCategoryId: selectedSecondCategory?.value || "",
            secondCategoryName: selectedSecondCategory?.label || "",
            featuredImage: fieldValues.featuredImage,
            productImages: productImages,
            existingProductImages: existingProductImages || [],
            fileUrl: fieldValues.fileUrl || null,
            sizes: selectedSizes,
            sizesString: selectedSizes.join(','),
            sizeStock: sizeStockObj,
            quantity: calculatedTotalQty > 0 ? calculatedTotalQty : (fieldValues.quantity !== "" ? Number(fieldValues.quantity) : 0),
            quantityAlert: fieldValues.quantityAlert !== "" ? Number(fieldValues.quantityAlert) : 5,
            status: status
        };
        if (isEdit) {
            delete payload.quantity;
        }

        if (fieldValues.cost !== "" && fieldValues.cost !== null && fieldValues.cost !== undefined) {
            payload.cost = Number(fieldValues.cost);
        } else {
            delete payload.cost;
        }

        const result = await handleApiMutation({
            mutation,
            url,
            body: payload,
            invalidateQueryKey: [productQueryKey],
            showSuccessMessage: true,
            showErrorMessage: true,
            requiredFields
        });

        if (result?.success) {
            resetForm();
            navigate('/products');
        }
        setIsLoading(false);
    };

    const { refetch: fetchSku } = usePaginatedQuery({
        queryKey: [productUniqueCodeQueryKey],
        url: productUniqueCodeUrl,
        enabled: false
    });

    const handleGenerateSku = async () => {
        const result = await fetchSku();
        if (result.data) {
            setUniqueCode(result.data.toString());
        }
    };

    const handleFileUpload = (file: File | null) => {
        setFieldValues((prevState) => ({ ...prevState, fileUrl: file }));
    };

    return (
        <div>
            <div className="flex items-center justify-between flex-wrap mb-6">
                <PageHeader
                    headerTitle={editData ? "Edit Product" : "Create Product"}
                    headerDescription={editData ? "Edit an existing product" : "Create a new product"}
                />
                <Button label="Back to Product" onClick={() => navigate("/products")} color="var(--color-primary)" hoverColor="var(--color-primary-hover)" />
            </div>

            <div className="w-full bg-[var(--ui-surface)] border border-[var(--ui-border)] shadow-sm rounded-lg transition-colors">
                <div className="flex justify-between items-center px-4 sm:px-6 py-2 md:py-3">
                    <div className="text-base font-bold text-[var(--ui-text)]">Product Information</div>
                    <RiArrowDropDownLine
                        className={`text-2xl sm:text-3xl text-[var(--ui-text-muted)] cursor-pointer transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
                        onClick={() => setIsOpen(!isOpen)}
                    />
                </div>
                <hr className="border-[var(--ui-border)] mb-4" />

                {isOpen && (
                    <>
                        <div className="px-5 pb-5">
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-4">
                                <div>
                                    <InputField label="Product Name" type="text" name="name" required value={fieldValues.name} onChange={handleChange} />
                                </div>

                                <div className="relative">
                                    <InputField label="SKU" type="text" name="sku" required value={uniqueCode} readOnly={true} onChange={handleChange} />
                                    <button
                                        onClick={handleGenerateSku}
                                        className="absolute right-2 top-7 bg-[var(--color-primary)] text-white py-1 px-2 rounded-md text-[12px] cursor-pointer hover:bg-[var(--color-primary-hover)]"
                                    >
                                        Generate
                                    </button>
                                </div>

                                <div>
                                    <InputField label="Selling Price (বিক্রয় মূল্য)" type="number" name="price" required value={fieldValues.price} onChange={handlePriceChange} />
                                </div>

                                <div>
                                    <InputField label="Unit Cost Price (কেনা দাম - Optional)" type="number" name="cost" value={fieldValues.cost} onChange={handleChange} placeholder="e.g. 600" />
                                </div>

                                <SelectInput
                                    label="Discount Type"
                                    value={selectedDiscountType}
                                    options={discountTypeOptions}
                                    onChange={handleDiscountTypeOptionChange}
                                    placeholder="Select Discount Type"
                                />

                                <div>
                                    <InputField label="Discount Amount" type="number" name="discountAmount" value={fieldValues.discountAmount} onChange={handleDiscountAmountChange} />
                                </div>

                                <div>
                                    <InputField label="Final Price" type="number" name="finalPrice" value={fieldValues.finalPrice} onChange={handleFinalPriceChange} />
                                </div>

                                <div>
                                    <InputField
                                        label="Quantity (Stock)"
                                        type="number"
                                        name="quantity"
                                        required={!isEdit}
                                        disabled={isEdit}
                                        value={fieldValues.quantity}
                                        onChange={handleChange}
                                    />
                                    {isEdit && (
                                        <p className="mt-1 text-[11px] text-[var(--ui-text-muted)]">
                                            Stock can't be edited here. Use{" "}
                                            <Link to="/stock-adjustments" className="font-semibold text-[var(--primary-color)] underline">
                                                Stock Adjustment
                                            </Link>{" "}
                                            (স্টক বদলাতে Stock Adjustment ব্যবহার করুন)।
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <InputField
                                        label="Low Stock Alert Limit (কম স্টক সতর্কতা সীমা)"
                                        type="number"
                                        name="quantityAlert"
                                        value={fieldValues.quantityAlert}
                                        placeholder="Default: 5"
                                        onChange={handleChange}
                                    />
                                </div>

                                <SelectInput
                                    label="Main Category"
                                    value={selectedMainCategory}
                                    options={formattedMainCategories}
                                    onChange={handleMainCategoryChange}
                                    placeholder="Select Main Category"
                                    required
                                />

                                <SelectInput
                                    label="First Category"
                                    value={selectedFirstCategory}
                                    options={formattedFirstCategories}
                                    onChange={handleFirstCategoryChange}
                                    placeholder="Select First Category"
                                    disabled={isFirstCategoryDisabled || !firstCategories.length}
                                    required
                                />

                                <SelectInput
                                    label="Second Category"
                                    value={selectedSecondCategory}
                                    options={formattedSecondCategories}
                                    onChange={handleSecondCategoryChange}
                                    placeholder="Select Second Category"
                                    disabled={isSecondCategoryDisabled || !secondCategories.length}
                                />

                                <div>
                                    <label className="block text-sm font-medium text-[var(--ui-text)] mb-1">
                                        Product Status
                                    </label>
                                    <div className="flex items-center gap-2.5 h-[34px] px-3 bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-lg">
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={status}
                                                onChange={() => setStatus(!status)}
                                                className="sr-only peer"
                                            />
                                            <div className="w-8 h-4 bg-[var(--ui-border)] peer-focus:outline-none rounded-full peer peer-checked:bg-[var(--color-primary)] relative transition-all duration-200">
                                                <div className={`absolute top-[2px] left-[2px] w-3 h-3 bg-white rounded-full transition-transform duration-200 ${status ? "translate-x-4" : "translate-x-0"}`} />
                                            </div>
                                        </label>
                                        <span className={`text-xs sm:text-sm font-semibold ${status ? "text-emerald-500" : "text-[var(--ui-text-muted)]"}`}>
                                            {status ? "Active" : "Inactive"}
                                        </span>
                                    </div>
                                </div>

                                <div className="col-span-1 md:col-span-1 lg:col-span-2">
                                    <InputField
                                        label="YouTube Video Link (ভিডিও লিঙ্ক - Optional)"
                                        type="text"
                                        name="videoUrl"
                                        value={fieldValues.videoUrl}
                                        onChange={handleChange}
                                        placeholder="e.g. https://www.youtube.com/watch?v=... or https://youtu.be/..."
                                    />
                                    {fieldValues.videoUrl && (() => {
                                        const embedUrl = getYouTubeEmbedUrl(fieldValues.videoUrl);
                                        return embedUrl ? (
                                            <div className="mt-2.5 p-3 bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] rounded-lg">
                                                <p className="text-xs font-semibold text-[var(--ui-text-muted)] mb-1.5">Video Preview (ভিডিও প্রিভিউ):</p>
                                                <div className="w-full max-w-sm aspect-video rounded-md overflow-hidden border border-[var(--ui-border)] shadow-xs">
                                                    <iframe
                                                        className="w-full h-full"
                                                        src={embedUrl}
                                                        title="Video Preview"
                                                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                                        allowFullScreen
                                                    />
                                                </div>
                                            </div>
                                        ) : null;
                                    })()}
                                </div>

                                <div className="col-span-1 md:col-span-2 lg:col-span-3">
                                     <p className="text-sm font-medium text-[var(--ui-text)] w-full mb-1">Available Sizes & Stock Quantities</p>
                                     {isEdit && (
                                         <p className="text-[11px] text-[var(--ui-text-muted)] mb-1">
                                             You can add or remove sizes here. A new size starts at 0; change stock with Stock Adjustment.
                                         </p>
                                     )}
                                     <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 mt-1.5">
                                         {["S", "M", "L", "XL", "XXL"].map((size) => {
                                             const isChecked = selectedSizes.includes(size);
                                             const qty = sizeStockState[size] ?? 0;
                                             const storedQty = Number(storedSizeStock[size]) || 0;
                                             // A size that still holds stock can't be removed (the server refuses it too).
                                             const lockedOn = isEdit && isChecked && storedQty > 0;
                                             return (
                                                 <div key={size} className={`p-2.5 border rounded-xl flex flex-col gap-1.5 transition ${isChecked ? "border-[var(--primary-color)] bg-[var(--primary-color-light)] shadow-xs" : "border-[var(--ui-border)] bg-[var(--ui-surface-muted)] opacity-60"}`}>
                                                     <label className="flex items-center gap-2 cursor-pointer select-none font-bold text-sm text-[var(--ui-text)]">
                                                         <input
                                                             type="checkbox"
                                                             checked={isChecked}
                                                             disabled={lockedOn}
                                                             title={lockedOn ? "This size still has stock. Adjust it to 0 before removing the size." : undefined}
                                                             onChange={() => {
                                                                 if (isChecked) {
                                                                     setSelectedSizes(selectedSizes.filter((s) => s !== size));
                                                                 } else {
                                                                     setSelectedSizes([...selectedSizes, size]);
                                                                 }
                                                             }}
                                                             className="w-4 h-4 accent-[var(--primary-color)] border-[var(--ui-border)] rounded cursor-pointer"
                                                         />
                                                         Size {size}
                                                     </label>
                                                     {isChecked && isEdit && (
                                                         <div className="flex flex-col">
                                                             <span className="text-[11px] text-[var(--ui-text-muted)] font-medium mb-0.5">Stock:</span>
                                                             <span className="px-2 py-1 text-sm font-bold text-[var(--ui-text)]">
                                                                 {size in storedSizeStock ? storedQty : "0 (new)"}
                                                             </span>
                                                         </div>
                                                     )}
                                                     {isChecked && !isEdit && (
                                                         <div className="flex flex-col">
                                                             <span className="text-[11px] text-[var(--ui-text-muted)] font-medium mb-0.5">Quantity:</span>
                                                             <input
                                                                 type="number"
                                                                 min="0"
                                                                 value={qty === 0 ? '' : qty}
                                                                 onChange={(e) => {
                                                                     const raw = e.target.value;
                                                                     const val = raw === '' ? '' : (parseInt(raw, 10) >= 0 ? parseInt(raw, 10) : 0);
                                                                     setSizeStockState(prev => ({ ...prev, [size]: val as any }));
                                                                 }}
                                                                 className="w-full px-2 py-1 text-sm font-bold border border-[var(--ui-border)] rounded-lg bg-[var(--ui-surface)] text-[var(--ui-text)] focus:outline-none focus:border-[var(--primary-color)]"
                                                                 placeholder="0"
                                                             />
                                                         </div>
                                                     )}
                                                 </div>
                                             );
                                         })}
                                     </div>
                                 </div>

                                <div className="col-span-1 md:col-span-2 lg:col-span-3">
                                    <p className="text-sm font-medium text-[var(--ui-text)] w-full mb-1">Product Summary</p>
                                    <div className="space-y-1.5">
                                        {fields.map((field, index) => (
                                            <div key={index} className="flex items-center gap-2">
                                                <input
                                                    type="text"
                                                    value={field}
                                                    onChange={(e) => handleSummaryChange(index, e.target.value)}
                                                    className="w-full h-9 focus:outline-none px-3 text-sm border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text)] rounded-lg focus:ring-1 focus:ring-[var(--primary-color)] focus:border-[var(--primary-color)]"
                                                />
                                                {index !== 0 && (
                                                    <button
                                                        onClick={() => handleRemove(index)}
                                                        className="w-7 h-7 flex-shrink-0 flex items-center justify-center bg-red-500 text-white rounded-lg hover:bg-red-600 cursor-pointer"
                                                    >
                                                        <IoMdRemoveCircleOutline className="text-lg" />
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                        <div className="flex justify-start mt-1.5">
                                            <Button label="Add More" onClick={handleAdd} color="var(--color-primary)" hoverColor="var(--color-primary-hover)" icon={<IoMdAddCircleOutline size={18} />} />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="px-5 pb-5">
                            <TextEditor value={description} onChange={setDescription} />
                        </div>
                    </>
                )}
            </div>

            <div className="mt-4 rounded-lg grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                <div className="col-span-1 lg:col-span-3 bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-lg pb-4 shadow-sm">
                    <div className="px-4 sm:px-4 py-3 border-b border-[var(--ui-border)]">
                        <p className="text-base font-bold text-[var(--ui-text)]">
                            Featured Image
                        </p>
                        <p className="text-xs text-[var(--ui-text-muted)]">Add one featured image to show as the main thumbnail.</p>
                    </div>
                    <div className="px-8 py-2">
                        <ImageUpload value={typeof fieldValues.featuredImage === "string" ? fieldValues.featuredImage : null} onChange={handleFeaturedImageUpload} />
                    </div>
                </div>
                <div className="col-span-1 lg:col-span-3 bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-lg pb-4 shadow-sm">
                    <div className="px-4 sm:px-4 py-3 border-b border-[var(--ui-border)]">
                        <p className="text-base font-bold text-[var(--ui-text)]">
                            Product File
                        </p>
                        <p className="text-xs text-[var(--ui-text-muted)]">Add one featured image to show as the main thumbnail.</p>
                    </div>
                    <div className="px-8 py-2">
                        <FileUpload value={typeof fieldValues.fileUrl === "string" ? fieldValues.fileUrl : null} onChange={handleFileUpload} />
                    </div>
                </div>

                <div className="col-span-1 lg:col-span-6 bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-lg shadow-sm">
                    <ProductImage value={productImages} onChange={handleProductImagesUpload} />
                </div>
            </div>

            <div className="flex items-center justify-end gap-4 pt-4">
                <Button label="Cancel" onClick={() => navigate("/products")} color="var(--color-secondary)" hoverColor="var(--color-secondary-hover)" />
                <Button label="Save" onClick={handleSubmitForm} color="var(--color-primary)" hoverColor="var(--color-primary-hover)" isLoading={isLoading}
                    disabled={isLoading} />
            </div>
        </div>
    );
};

export default ProductCreation;