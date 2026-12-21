import { useParams } from "react-router-dom";
import PageHeader from "../../../../components/cards/PageHeader";
import ProductImageSlider from "./ProductImageSlider";
import { useEffect, useState } from "react";
import apiConfig from "../../../../config/api.json";
import { useAPI } from "../../../../hooks/useApi";
import { sanitizeHTML } from "../../../../utils/sanitize-utils";

interface Product {
    name: string;
    sku: string;
    mainCategoryName: string;
    firstCategoryName: string;
    secondCategoryName: string;
    price: number;
    sellingPrice?: number;
    pricing?: {
        currency: string;
        originalPrice: number;
        productDiscountAmount: number;
        priceAfterProductDiscount: number;
        megaDiscountAmount: number;
        sellingPrice: number;
        totalSavings: number;
        effectiveDiscountPercent: number;
        isMegaDiscountApplied: boolean;
    };
    estimatedGrossProfit?: number | null;
    grossMarginPercent?: number | null;
    isLoss?: boolean;
    cost: number;
    discountAmount: number;
    discountType: string;
    vendorName?: string;
    isBestSeller: boolean;
    isRecommended: boolean;
    isNew: boolean;
    videoUrl: string;
    summary: string;
    description: string;
    featuredImage: string;
    productImages: Array<{
        id: string;
        imageUrl: string;
        createdAt: string;
        updatedAt: string;
        isDeleted: boolean;
        productId: string;
    }>;
    sizes?: string[] | string;
    sizesString?: string;
    sizeStock?: Record<string, number> | null;
    quantity?: number;
    quantityAlert?: number;
}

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

const ProductDetails = () => {
    const { id } = useParams();
    const [product, setProduct] = useState<Product | null>(null);
    const [selectedSize, setSelectedSize] = useState<string | null>("M");
    const apiUrl = `${apiConfig.inventory.productUrl}/admin-product/${id}`;
    const { fetchData } = useAPI();

    const fetchProductData = async () => {
        const result = await fetchData({ apiUrl: apiUrl });
        setProduct(result);
    };

    useEffect(() => {
        fetchProductData();
    }, []);

    if (!product) {
        return (
            <div className="flex justify-center items-center h-96">
                <p className="text-gray-500 font-medium animate-pulse">Loading Product Details...</p>
            </div>
        );
    }

    // Helper to parse available sizes
    const getAvailableSizes = (): string[] => {
        if (product.sizeStock && typeof product.sizeStock === "object") {
            const keys = Object.keys(product.sizeStock);
            if (keys.length > 0) return keys;
        }
        if (product.sizesString && typeof product.sizesString === "string") {
            const parsed = product.sizesString.split(",").map((s) => s.trim()).filter(Boolean);
            if (parsed.length > 0) return parsed;
        }
        if (product.sizes) {
            if (Array.isArray(product.sizes)) return product.sizes;
            if (typeof product.sizes === "string") {
                const parsed = product.sizes.split(",").map((s) => s.trim()).filter(Boolean);
                if (parsed.length > 0) return parsed;
            }
        }
        return ["S", "M", "L", "XL", "XXL"];
    };

    const availableSizes = getAvailableSizes();

    const calculateDiscountedPrice = () => {
        const backendPrice = product.pricing?.sellingPrice ?? product.sellingPrice;
        if (backendPrice !== undefined && backendPrice !== null && Number.isFinite(Number(backendPrice))) {
            return Number(backendPrice);
        }
        const price = Number(product.price) || 0;
        const discount = Number(product.discountAmount) || 0;
        if (discount <= 0) return price;

        const typeLower = product.discountType?.toLowerCase() || "";
        if (typeLower.includes("percentage") || typeLower.includes("percent") || typeLower.includes("1")) {
            return price - (price * discount) / 100;
        } else if (typeLower.includes("fixed") || typeLower.includes("flat") || typeLower.includes("amount") || typeLower.includes("2")) {
            return Math.max(0, price - discount);
        }
        return price - (price * discount) / 100; // Default fallback
    };

    const discountedPrice = calculateDiscountedPrice();
    const originalPrice = Number(product.pricing?.originalPrice ?? product.price) || 0;
    const hasDiscount = discountedPrice < originalPrice;
    const unitCost = product.cost && Number(product.cost) > 0 ? Number(product.cost) : 0;
    const estGrossProfit =
        product.estimatedGrossProfit !== undefined && product.estimatedGrossProfit !== null
            ? Number(product.estimatedGrossProfit)
            : unitCost > 0
                ? discountedPrice - unitCost
                : null;
    const grossMarginPct =
        product.grossMarginPercent !== undefined && product.grossMarginPercent !== null
            ? Number(product.grossMarginPercent)
            : estGrossProfit !== null && discountedPrice > 0
                ? (estGrossProfit / discountedPrice) * 100
                : null;
    const isLoss = Boolean(product.isLoss) || (estGrossProfit !== null && estGrossProfit < 0);

    // Split summary by comma or newline
    const summaryItems = product.summary
        ? product.summary
              .split(/[\n,]/)
              .map((item) => item.trim())
              .filter((item) => item !== "")
        : [];

    return (
        <div className="flex flex-col gap-3.5">
            <div>
                <PageHeader
                    headerTitle="Product Details"
                    headerDescription="Full details of a product in premium layout"
                />
            </div>

            {/* Breadcrumb Info */}
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-1.5 px-1">
                <span>{product.mainCategoryName}</span>
                {product.firstCategoryName && (
                    <>
                        <span>&gt;</span>
                        <span>{product.firstCategoryName}</span>
                    </>
                )}
                {product.secondCategoryName && (
                    <>
                        <span>&gt;</span>
                        <span>{product.secondCategoryName}</span>
                    </>
                )}
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden p-6 md:p-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 md:gap-12">
                    
                    {/* Left Column: Image Section */}
                    <div className="lg:col-span-6 flex flex-col gap-6">
                        <div className="relative rounded-2xl border border-gray-100 overflow-hidden bg-gray-50 flex items-center justify-center max-h-[500px]">
                            {/* Badges overlay */}
                            <div className="absolute top-4 left-4 z-10 flex flex-col gap-1.5">
                                {product.isNew && (
                                    <span className="bg-emerald-500 text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full shadow-sm">
                                        New
                                    </span>
                                )}
                                {product.isBestSeller && (
                                    <span className="bg-amber-500 text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full shadow-sm">
                                        Best Seller
                                    </span>
                                )}
                                {product.isRecommended && (
                                    <span className="bg-indigo-600 text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full shadow-sm">
                                        Recommended
                                    </span>
                                )}
                            </div>

                            <img
                                src={product.featuredImage}
                                alt={product.name}
                                className="w-full h-full object-cover transition duration-500 hover:scale-105"
                            />
                        </div>

                        {/* Additional images gallery slider */}
                        {product.productImages && product.productImages.length > 0 && (
                            <div className="rounded-xl overflow-hidden border border-gray-100 p-2 bg-gray-50">
                                <ProductImageSlider images={product.productImages.map(img => img.imageUrl)} />
                            </div>
                        )}
                    </div>

                    {/* Right Column: Content Section */}
                    <div className="lg:col-span-6 flex flex-col justify-between">
                        <div>
                            {/* SKU badge & Stock status */}
                            <div className="flex items-center gap-2 mb-3 flex-wrap">
                                <div className="inline-block bg-gray-100 text-gray-700 text-[11px] font-mono px-2.5 py-1 rounded-md">
                                    SKU: {product.sku}
                                </div>
                                <div className="inline-block bg-orange-50 text-orange-700 text-[11px] font-medium px-2.5 py-1 rounded-md border border-orange-200">
                                    Alert Limit: {product.quantityAlert ?? 5} PCS
                                </div>
                                {Number(product.quantity) === 0 ? (
                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800">
                                        Out of Stock
                                    </span>
                                ) : Number(product.quantity) <= Number(product.quantityAlert || 5) ? (
                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-yellow-100 text-yellow-800">
                                        Low Stock ({product.quantity} left)
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-800">
                                        In Stock ({product.quantity})
                                    </span>
                                )}
                            </div>

                            {/* Product Name */}
                            <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight mb-4">
                                {product.name}
                            </h1>

                            {/* Pricing Section */}
                            <div className="flex items-center gap-3.5 mb-6 py-2 border-y border-gray-100">
                                {hasDiscount ? (
                                    <>
                                        <span className="text-3xl font-black text-[var(--color-primary)]">
                                            ৳{discountedPrice.toFixed(2)}
                                        </span>
                                        <span className="text-lg font-bold text-gray-400 line-through">
                                            ৳{originalPrice.toFixed(2)}
                                        </span>
                                        <span className="bg-red-50 text-red-600 text-xs font-extrabold px-2.5 py-1 rounded-md border border-red-100">
                                             {product.pricing?.effectiveDiscountPercent
                                                 ? `${product.pricing.effectiveDiscountPercent}% OFF`
                                                 : product.discountType?.toLowerCase().includes("percentage") || product.discountType?.toLowerCase().includes("percent") || product.discountType?.toLowerCase().includes("1")
                                                     ? `${product.discountAmount}% OFF`
                                                     : `-৳${product.discountAmount}`}
                                         </span>
                                    </>
                                ) : (
                                    <span className="text-3xl font-black text-gray-900">
                                        {Number(product.price).toFixed(2)}
                                    </span>
                                )}
                            </div>

                            {/* Cost & Profit Info Badge for Admin */}
                            <div className="mb-6 p-3 bg-gray-50 rounded-xl border border-gray-200 flex flex-wrap items-center gap-4 text-xs">
                                <div>
                                    <span className="text-gray-500 block">Unit Cost (কেনা দাম):</span>
                                    <span className="font-bold text-gray-800 text-sm">
                                        {product.cost && Number(product.cost) > 0 ? `৳${Number(product.cost).toFixed(2)}` : 'Not Set'}
                                    </span>
                                </div>
                                {estGrossProfit !== null && (
                                    <>
                                        <div className="h-6 w-px bg-gray-300"></div>
                                        <div>
                                            <span className="text-gray-500 block">Est. Unit Profit (After Discount):</span>
                                            <span className={`font-bold text-sm ${isLoss ? 'text-red-600' : 'text-emerald-600'}`}>
                                                ৳{estGrossProfit.toFixed(2)}
                                                {grossMarginPct !== null ? ` (${grossMarginPct.toFixed(1)}%)` : ''}
                                                {isLoss ? ' · LOSS' : ''}
                                            </span>
                                        </div>
                                    </>
                                )}
                            </div>

                            {/* Variant Stock Breakdown */}
                            {product.sizeStock && typeof product.sizeStock === "object" && Object.keys(product.sizeStock).length > 0 && (
                                <div className="mb-6 p-3.5 bg-gray-50 border border-gray-200 rounded-xl">
                                    <div className="flex items-center justify-between mb-2.5">
                                        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">Variant Stock Inventory</h4>
                                        <span className="text-[11px] text-gray-500 font-medium">Total: {Number(product.quantity) || 0} PCS</span>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                        {Object.entries(product.sizeStock).map(([sz, qty]) => {
                                            const count = Number(qty) || 0;
                                            const isAlert = count <= Number(product.quantityAlert || 5);
                                            return (
                                                <div key={sz} className="p-2 bg-white rounded-lg border border-gray-200 flex items-center justify-between shadow-2xs">
                                                    <span className="text-xs font-bold text-gray-800">Size {sz}</span>
                                                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${count <= 0 ? 'bg-red-50 text-red-600 border border-red-200' : isAlert ? 'bg-amber-50 text-amber-700 border border-amber-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                                                        {count} pcs
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* Size Selector */}
                            <div className="mb-6">
                                <div className="flex items-center justify-between mb-3">
                                    <span className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                                        Sizes ({availableSizes.length})
                                    </span>
                                </div>
                                <div className="flex flex-wrap gap-2.5">
                                    {availableSizes.map((size) => {
                                        const variantStock = product.sizeStock && product.sizeStock[size] !== undefined ? Number(product.sizeStock[size]) : null;
                                        const isOutOfStock = variantStock !== null ? variantStock <= 0 : false;
                                        const isSelected = selectedSize === size;
                                        return (
                                            <button
                                                key={size}
                                                onClick={() => setSelectedSize(size)}
                                                className={`relative min-w-12 h-11 px-3 flex flex-col items-center justify-center rounded-xl border text-xs font-bold transition-all duration-200
                                                    ${isOutOfStock
                                                        ? "border-red-200 bg-red-50/50 text-red-400 cursor-pointer"
                                                        : isSelected
                                                            ? "border-black bg-black text-white shadow-sm scale-105"
                                                            : "border-gray-200 bg-white text-gray-900 hover:border-black cursor-pointer"
                                                    }`}
                                            >
                                                <span>{size}</span>
                                                {variantStock !== null && (
                                                    <span className={`text-[9px] font-medium leading-none mt-0.5 ${isSelected ? 'text-gray-300' : isOutOfStock ? 'text-red-500' : 'text-gray-500'}`}>
                                                        {variantStock} pcs
                                                    </span>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Product Summary */}
                            {summaryItems.length > 0 && (
                                <div className="mb-6">
                                    <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-2">
                                        Quick Highlights
                                    </h3>
                                    <ul className="list-disc list-inside space-y-1.5 text-sm text-gray-600">
                                        {summaryItems.map((item, index) => (
                                            <li key={index} className="leading-relaxed">
                                                {item}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>

                        {/* Video URL Link & Player */}
                        {product.videoUrl && (() => {
                            const embedUrl = getYouTubeEmbedUrl(product.videoUrl);
                            return (
                                <div className="mt-4 pt-4 border-t border-gray-100">
                                    <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-2">
                                        Product Video
                                    </h3>
                                    {embedUrl ? (
                                        <div className="w-full aspect-video rounded-lg overflow-hidden border border-gray-200 shadow-sm mb-3">
                                            <iframe
                                                className="w-full h-full"
                                                src={embedUrl}
                                                title={product.name}
                                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                                allowFullScreen
                                            />
                                        </div>
                                    ) : null}
                                    <a
                                        href={product.videoUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center text-sm font-bold text-[var(--color-primary)] hover:underline"
                                    >
                                        Watch Video Walkthrough &rarr;
                                    </a>
                                </div>
                            );
                        })()}
                    </div>
                </div>

                {/* Description Accordion/Section */}
                {product.description && (
                    <div className="mt-12 pt-8 border-t border-gray-100">
                        <h2 className="text-lg font-bold text-gray-900 uppercase tracking-wide mb-4">
                            Detailed Description
                        </h2>
                        <div
                            className="prose prose-sm max-w-none text-gray-600 leading-relaxed"
                            dangerouslySetInnerHTML={{ __html: sanitizeHTML(product.description) }}
                        />
                    </div>
                )}
            </div>
        </div>
    );
};

export default ProductDetails;