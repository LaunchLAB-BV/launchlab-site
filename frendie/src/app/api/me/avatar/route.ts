import { apiUser, handler, ok } from "@/server/api";
import { badRequest } from "@/server/errors";
import { rateLimit } from "@/server/ratelimit";
import { deleteAvatar, setAvatar } from "@/server/services/profile";

export const POST = handler(async (req) => {
  const user = await apiUser(req);
  await rateLimit(`avatar:${user.id}`, 10, 3600_000);
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > 1.2 * 1024 * 1024) throw badRequest("Deze foto is groter dan 1 MB. Kies een kleinere foto.");
  const form = await req.formData();
  const file = form.get("photo");
  if (!(file instanceof Blob)) throw badRequest("Kies een foto.");
  await setAvatar(user.id, Buffer.from(await file.arrayBuffer()));
  return ok();
});

export const DELETE = handler(async (req) => {
  await deleteAvatar((await apiUser(req)).id);
  return ok();
});
