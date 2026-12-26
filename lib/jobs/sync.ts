import { MC_OFFICE_ID } from "@/lib/access/offices";
import { positionRow } from "@/lib/data/people";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import type { GisClient, GisOffice } from "@/lib/gis/client";

const MAX_DEPTH = 6;
const MAX_PAGES = 50;
const RECENT_DAYS = 400;

type Gis = Pick<GisClient, "childOffices" | "officePositions">;

async function officeTree(gis: Gis): Promise<GisOffice[]> {
  const found = new Map<number, GisOffice>();
  let frontier = [MC_OFFICE_ID];
  for (let depth = 0; depth < MAX_DEPTH && frontier.length > 0; depth++) {
    const next: number[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const { offices, totalPages } = await gis.childOffices(frontier, page);
      for (const office of offices.filter((o) => !found.has(o.id) && o.id !== MC_OFFICE_ID)) {
        found.set(office.id, office);
        next.push(office.id);
      }
      if (page >= totalPages) break;
    }
    frontier = next;
  }
  return [...found.values()];
}

// Copies offices, people and positions under AIESEC in Lebanon from GIS. Nothing is deleted: ended positions are history.
export async function syncFromGis(prisma: PrismaClient, gis: Gis, { full, now = new Date() }: { full: boolean; now?: Date }) {
  const tree = await officeTree(gis);
  await prisma.office.upsert({
    where: { id: MC_OFFICE_ID },
    create: { id: MC_OFFICE_ID, name: "AIESEC in Lebanon", kind: "MC" },
    update: {},
  });
  // Parents first, so every parent row exists before its children.
  for (const office of tree) {
    const data = { name: office.name, tag: office.tag, kind: "LC" as const, parentId: office.parentId };
    await prisma.office.upsert({ where: { id: office.id }, create: { id: office.id, ...data }, update: data });
  }

  const officeIds = new Set([MC_OFFICE_ID, ...tree.map((o) => o.id)]);
  const endedAfter = full ? undefined : new Date(now.getTime() - RECENT_DAYS * 86_400_000);
  const people = new Set<number>();
  let positions = 0;

  for (const officeId of officeIds) {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const result = await gis.officePositions(officeId, { page, endedAfter });
      for (const p of result.positions.filter((p) => officeIds.has(p.officeId))) {
        const person = { fullName: p.person.fullName, optOutOfStatistics: p.person.optOutOfStatistics };
        await prisma.$transaction([
          prisma.person.upsert({ where: { id: p.personId }, create: { id: p.personId, ...person }, update: person }),
          prisma.position.upsert({ where: { id: p.id }, create: { id: p.id, ...positionRow(p) }, update: positionRow(p) }),
        ]);
        people.add(p.personId);
        positions++;
      }
      if (page >= result.totalPages) break;
    }
  }
  return { offices: officeIds.size, people: people.size, positions };
}
