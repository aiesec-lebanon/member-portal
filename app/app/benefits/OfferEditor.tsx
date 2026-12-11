import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionForm, SaveButton, SelectField, TextField } from "@/components/app/forms";
import { buttonClass } from "@/components/ui/Button";
import { can } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { CATEGORIES, CATEGORY_KEYS } from "@/lib/benefits/categories";
import { getOfferEditor } from "@/lib/data/benefits";
import { officeLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

import { deleteOfferAction, saveOfferAction } from "./actions";
import styles from "./benefits.module.css";

const OPTIONAL = "Optional.";

export async function OfferEditor({ id, confirmDelete = false }: { id: string | null; confirmDelete?: boolean }) {
  const actor = await requireActor();
  if (!can(actor, { action: "benefits.manage" })) notFound();
  const { offer, offices } = await getOfferEditor(actor, id);
  if (id && !offer) notFound();

  const title = offer ? "Edit offer" : "Add an offer";
  return (
    <>
      <div className="page-head">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/app/benefits">Partner offers</Link>
            <ChevronRight className="ic" aria-hidden />
            <span aria-current="page">{title}</span>
          </nav>
          <h1 className="t-title">{title}</h1>
          <p className="sub">Every current member sees it, or only the committee you pick. All fields are required unless marked optional.</p>
        </div>
      </div>

      {offer && confirmDelete && (
        <div className={cn("alert alert-warning", styles.confirm)} role="alert">
          <p>
            <strong>Delete this offer?</strong> Members stop seeing it straight away. The audit log keeps a record that it was deleted.
          </p>
          <form action={deleteOfferAction.bind(null, offer.id)}>
            <button type="submit" className={buttonClass({ variant: "ink" })}>
              Delete offer
            </button>
            <Link href={`/app/benefits/${offer.id}`} className={buttonClass({ variant: "ghost" })}>
              Keep it
            </Link>
          </form>
        </div>
      )}

      <section className={cn("card", styles.formCard)} aria-label={title}>
        <ActionForm action={saveOfferAction.bind(null, offer?.id ?? null)} className={styles.formGrid}>
          <div className={styles.pair}>
            <TextField name="partner" label="Partner" value={offer?.partner ?? ""} max={60} required />
            <SelectField
              name="category"
              label="Category"
              value={offer?.category ?? ""}
              required
              options={[{ value: "", label: "Choose a category" }, ...CATEGORY_KEYS.map((key) => ({ value: key, label: CATEGORIES[key].label }))]}
            />
          </div>
          <TextField name="title" label="Offer" hint="What members get, such as 15% off every drink." value={offer?.title ?? ""} max={80} required />
          <TextField name="details" label="Details" hint={`${OPTIONAL} Conditions, such as weekdays only.`} value={offer?.details ?? ""} max={400} long />
          <TextField name="howToRedeem" label="How to use it" hint="Such as: show this page at the counter before you pay." value={offer?.howToRedeem ?? ""} max={300} long required />
          <div className={styles.pair}>
            <TextField name="code" label="Code" hint={`${OPTIONAL} What members type or show.`} value={offer?.code ?? ""} max={40} />
            <TextField name="link" label="Website" hint={`${OPTIONAL} Starts with https://`} value={offer?.link ?? ""} max={300} placeholder="https://" />
          </div>
          <div className={styles.pair}>
            <SelectField
              name="officeId"
              label="For"
              value={offer?.officeId ? String(offer.officeId) : ""}
              options={[{ value: "", label: "Every committee" }, ...offices.map((o) => ({ value: String(o.id), label: `${officeLabel(o)} only` }))]}
            />
            <TextField
              name="expiresOn"
              label="Last day"
              hint={`${OPTIONAL} Members stop seeing it after this day.`}
              type="date"
              value={offer?.expiresOn ? offer.expiresOn.toISOString().slice(0, 10) : ""}
            />
          </div>
          <div className={styles.actions}>
            <SaveButton>Save offer</SaveButton>
            <Link href="/app/benefits" className={buttonClass({ variant: "ghost" })}>
              Cancel
            </Link>
            {offer && !confirmDelete && (
              <Link href={`/app/benefits/${offer.id}?confirm=delete`} className={cn(buttonClass({ variant: "ghost" }), styles.danger)}>
                Delete
              </Link>
            )}
          </div>
        </ActionForm>
      </section>
    </>
  );
}
