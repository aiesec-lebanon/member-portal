import type { AccessPosition } from "@/lib/access/roles";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import type { GisPosition } from "@/lib/gis/client";

export function positionRow(p: GisPosition) {
  return {
    personId: p.personId,
    officeId: p.officeId,
    title: p.title,
    roleName: p.roleName,
    function: p.function,
    status: p.status,
    startsOn: p.startsOn,
    endsOn: p.endsOn,
  };
}

export async function storedPositions(prisma: Pick<PrismaClient, "position">, personId: number): Promise<(AccessPosition & { id: number })[]> {
  const rows = await prisma.position.findMany({ where: { personId }, include: { office: { select: { kind: true } } } });
  return rows.map(({ office, ...p }) => ({ ...p, officeKind: office.kind }));
}
