import apiConfig from "../../../config/api.json";

export interface PolicyPageConfig {
    /** Route path the page is served at. */
    path: string;
    title: string;
    description: string;
    /** CMS endpoint the policy is read from and saved to. */
    apiUrl: string;
    /** React Query key for this policy's CMS data; each policy has its own. */
    queryKey: string;
}

const policyUrls = apiConfig.setting.policy;

/**
 * Every CMS policy page. They share one form and differ only in route, heading and endpoint.
 * Query keys equal the endpoint names, matching the existing keys in config/query-key.ts.
 */
export const POLICY_PAGES: PolicyPageConfig[] = [
    {
        path: "/privacy-policy",
        title: "Privacy Policy",
        description: "Manage your privacy policy",
        apiUrl: policyUrls.privacyPolicyUrl,
        queryKey: policyUrls.privacyPolicyUrl,
    },
    {
        path: "/exchange-policy",
        title: "Exchange & Return",
        description: "Manage your exchange and return",
        apiUrl: policyUrls.exchangeReturnUrl,
        queryKey: policyUrls.exchangeReturnUrl,
    },
    {
        path: "/terms-conditions",
        title: "Terms & Conditions",
        description: "Manage your terms and conditions",
        apiUrl: policyUrls.termsConditionsUrl,
        queryKey: policyUrls.termsConditionsUrl,
    },
];
