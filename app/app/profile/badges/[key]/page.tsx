import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { requireActor } from "@/lib/auth/server";
import { myBadge } from "@/lib/data/badges";
import { badgeCaption, postFileName } from "@/lib/engagement/badge-post";

import { BadgeShare } from "./BadgeShare";

export const metadata: Metadata = { title: "Share your badge" };

export default async function ShareBadgePage(props: PageProps<"/app/profile/badges/[key]">) {
  const actor = await requireActor();
  const { key } = await props.params;
  const mine = /^[a-z]{1,20}$/.test(key) ? await myBadge(actor, key) : null;
  if (!mine) notFound();

  return (
    <>
      <div className="page-head">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/app/profile">Your profile</Link>
            <ChevronRight className="ic" aria-hidden />
            <span aria-current="page">{mine.badge.label}</span>
          </nav>
          <h1 className="t-title">Share your badge</h1>
          <p className="t-muted">This is the post as people will see it. Nothing leaves the portal until you share or download it.</p>
        </div>
      </div>
      <BadgeShare src={`/app/profile/badges/${key}/image`} fileName={postFileName(mine.badge)} caption={badgeCaption(mine.badge)} label={mine.badge.label} />
    </>
  );
}
