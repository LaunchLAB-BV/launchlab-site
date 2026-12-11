import { apiUser, handler, ok } from "@/server/api";
import { unreadCount } from "@/server/services/notifications";

export const GET = handler(async (req) => ok({ unread: await unreadCount((await apiUser(req)).id) }));
