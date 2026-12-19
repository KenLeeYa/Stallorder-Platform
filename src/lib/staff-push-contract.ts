export type StaffPushPayload = {
  type: "STAFF_NEW_ORDER";
  deliveryId: string;
  title: string;
  body: string;
  url: `/staff/${string}`;
  tag: `staff-order-${string}`;
  receiptToken: string;
};
