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

const NUMBERED = [
    ["one", policyUrls.policyOneUrl],
    ["two", policyUrls.policyTwoUrl],
    ["three", policyUrls.policyThreeUrl],
    ["four", policyUrls.policyFourUrl],
    ["five", policyUrls.policyFiveUrl],
    ["six", policyUrls.policySixUrl],
    ["seven", policyUrls.policySevenUrl],
    ["eight", policyUrls.policyEightUrl],
    ["nine", policyUrls.policyNineUrl],
    ["ten", policyUrls.policyTenUrl],
    ["eleven", policyUrls.policyElevenUrl],
    ["twelve", policyUrls.policyTwelveUrl],
] as const;

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/**
 * Every CMS policy page. They share one form and differ only in route, heading and endpoint.
 * Query keys equal the endpoint names, matching the existing keys in config/query-key.ts.
 */
export const POLICY_PAGES: PolicyPageConfig[] = [
    ...NUMBERED.map(([word, apiUrl]) => ({
        path: `/policy-${word}`,
        title: `Policy ${capitalize(word)}`,
        description: `Manage your policy ${word}`,
        apiUrl,
        queryKey: apiUrl,
    })),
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
