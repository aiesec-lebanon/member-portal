import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { OfferEditor } from "../OfferEditor";

export const metadata: Metadata = { title: "Edit offer" };

export default async function EditOfferPage(props: PageProps<"/app/benefits/[id]">) {
  const [{ id }, params] = await Promise.all([props.params, props.searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  return <OfferEditor id={id} confirmDelete={params.confirm === "delete"} />;
}
