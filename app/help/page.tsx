import { HelpCenterClient } from "@/components/help/HelpCenterClient";
import { PageHeader } from "@/components/shared/PageHeader";
import { getHelpArticles } from "@/lib/help-server";

export default function HelpPage() {
  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader title="Bantuan" description="Cari cara memakai Manifly, di web dan WhatsApp." />
      <HelpCenterClient articles={getHelpArticles()} />
    </div>
  );
}
