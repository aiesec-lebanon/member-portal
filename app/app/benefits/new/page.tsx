import type { Metadata } from "next";

import { OfferEditor } from "../OfferEditor";

export const metadata: Metadata = { title: "Add an offer" };

export default function NewOfferPage() {
  return <OfferEditor id={null} />;
}
