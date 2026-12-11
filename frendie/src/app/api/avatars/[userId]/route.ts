import { apiUser, handler } from "@/server/api";
import { notFound } from "@/server/errors";
import { getAvatar } from "@/server/services/profile";

// Alleen voor ingelogde gebruikers; geblokkeerde relaties krijgen geen foto. Privé-cache in de browser.
export const GET = handler<{ userId: string }>(async (req, ctx) => {
  const user = await apiUser(req);
  const { userId } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(userId)) throw notFound();
  const a = await getAvatar(user.id, userId);
  if (!a) throw notFound();
  return new Response(new Uint8Array(a.data), {
    headers: { "Content-Type": a.contentType, "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" },
  });
});
