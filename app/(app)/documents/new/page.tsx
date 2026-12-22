import { redirect } from "next/navigation";

import { DocumentEditor } from "@/components/documents/document-editor";
import { openPage } from "@/lib/auth";

export default async function NewDocumentPage() {
  const profile = await openPage("/documents");
  if (profile.role !== "admin") redirect("/documents");
  return <DocumentEditor doc={null} />;
}
