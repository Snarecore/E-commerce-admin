import apiConfig from "../../../config/api.json";

const titles = {
    "privacy-policy": "Privacy Policy",
    "refund-return-policy": "Refund & Return Policy",
    "terms-conditions": "Terms & Conditions",
    "shipping-delivery-policy": "Shipping & Delivery Policy",
    "about-us": "About Us",
    "services": "Services",
    "vendor-agreement": "Vendor Agreement",
    "accessibility": "Accessibility",
    "community-guideline": "Community Guidelines",
    "community-ip-policy": "Community IP Policy",
    "cookie-policy": "Cookie Policy"
};

export const POLICY_PAGES = Object.entries(titles).map(([slug, title]) => {
    const apiUrl = `${apiConfig.setting.policyUrl}/${slug}`;
    return {
        slug,
        // Keep the existing admin bookmark for returns.
        path: slug === "refund-return-policy" ? "/exchange-policy" : `/${slug}`,
        title,
        description: `Edit the storefront page at /${slug}`,
        apiUrl,
        queryKey: apiUrl,
    };
});

export type PolicyPageConfig = (typeof POLICY_PAGES)[number];
