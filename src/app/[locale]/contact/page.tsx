import { pageSeo } from "@/lib/seo";
import { ContactClient } from "./ContactClient";
import { getBusinessDetails } from "@/lib/business";

export const generateMetadata = () => pageSeo("contact", "/contact");

export default async function ContactPage() {
  return <ContactClient details={await getBusinessDetails()} />;
}
