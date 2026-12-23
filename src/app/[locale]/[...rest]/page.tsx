import { notFound } from "next/navigation";

// Unknown addresses inside a language show the translated "not found" page.
export default function UnknownPage() {
  notFound();
}
