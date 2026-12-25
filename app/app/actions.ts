"use server";

import { redirect } from "next/navigation";

import { requireActor, signOut } from "@/lib/auth/server";
import { markTourSeen } from "@/lib/data/tours";

export async function signOutAction() {
  await signOut();
  redirect("/signin");
}

export async function tourSeenAction(tour: string) {
  await markTourSeen(await requireActor(), tour);
}
