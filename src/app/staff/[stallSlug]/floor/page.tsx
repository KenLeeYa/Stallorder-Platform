import { notFound } from "next/navigation";
import { DiningFloorBoard } from "@/components/dining-floor-board";
import { requirePagePermission } from "@/lib/authorization";
import { getDiningFloorOrders } from "@/server/dining-floor-orders";
import { prisma } from "@/lib/prisma";

type PageProps = {
  params: Promise<{ stallSlug: string }>;
};

export default async function DiningFloorPage({ params }: PageProps) {
  const { stallSlug } = await params;
  const { stall, principal, role } = await requirePagePermission(
    stallSlug,
    "VIEW_DINING_FLOOR",
    `/staff/${stallSlug}/floor`,
  );

  const settings = await prisma.stallOrderingSettings.findUnique({
    where: { stallId: stall.id },
    select: { dineInEnabled: true },
  });
  if (!settings?.dineInEnabled) notFound();

  const [floors, tables, orders] = await Promise.all([
    prisma.diningFloor.findMany({
      where: { stallId: stall.id, organizationId: stall.organizationId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, sortOrder: true },
    }),
    prisma.diningTable.findMany({
      where: { stallId: stall.id, organizationId: stall.organizationId },
      orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
      select: {
        id: true,
        floorId: true,
        code: true,
        label: true,
        isActive: true,
        layoutX: true,
        layoutY: true,
        shape: true,
        rotationDegrees: true,
        serviceState: true,
        seatedAt: true,
        cleanedAt: true,
      },
    }),
    getDiningFloorOrders(stall),
  ]);

  return (
    <DiningFloorBoard
      stall={{ slug: stall.slug, name: stall.name }}
      floors={floors}
      tables={tables.map((table) => ({
        ...table,
        seatedAt: table.seatedAt?.toISOString() ?? null,
        cleanedAt: table.cleanedAt?.toISOString() ?? null,
      }))}
      initialOrders={orders}
      account={{ displayName: principal.user.displayName, role }}
    />
  );
}
