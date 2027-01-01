import { activeOrderStatuses } from "@/lib/orders";
import { prisma } from "@/lib/prisma";

export async function getDiningFloorOrders(stall: { id: string; organizationId: string }) {
  const orders = await prisma.order.findMany({
    where: {
      organizationId: stall.organizationId,
      stallId: stall.id,
      fulfillmentType: "DINE_IN",
      diningTableId: { not: null },
      status: { in: [...activeOrderStatuses] },
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      orderNo: true,
      customerName: true,
      diningTableId: true,
      tableLabel: true,
      fulfillmentType: true,
      status: true,
      createdAt: true,
      items: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          quantity: true,
          note: true,
          status: true,
          noteOptions: {
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
            select: { groupName: true, optionName: true },
          },
        },
      },
    },
  });
  return orders.map((order) => ({
    ...order,
    fulfillmentType: "DINE_IN" as const,
    createdAt: order.createdAt.toISOString(),
  }));
}
