import PageHeader from "../../../components/cards/PageHeader";
import PolicyForm from "./PolicyForm";
import { PolicyPageConfig } from "./policy-pages";

const PolicyPage = ({ policy }: { policy: PolicyPageConfig }) => (
    <div className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between flex-wrap">
            <PageHeader headerTitle={policy.title} headerDescription={policy.description} />
        </div>
        <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 xl:col-span-12">
                {/* key: switching between policy routes starts a fresh form instead of reusing the previous one's state. */}
                <PolicyForm key={policy.queryKey} policy={policy} />
            </div>
        </div>
    </div>
);

export default PolicyPage;
