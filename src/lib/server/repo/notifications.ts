import type { Notification } from "@/db/schema";

export const toNotif = (r: Notification) => ({
  id: r.id, title: r.title ?? "", body: r.body ?? "", url: r.url ?? "/", kind: r.kind ?? "manual",
  recipients: r.recipients ?? [], everyone: r.everyone ?? false, createdAt: r.createdAt?.toISOString() ?? null,
});
