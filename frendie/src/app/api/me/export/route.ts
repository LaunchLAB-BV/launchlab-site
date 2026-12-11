import { apiUser, handler } from "@/server/api";
import { exportAccount } from "@/server/services/account";

export const GET = handler(async (req) => {
  const data = await exportAccount(await apiUser(req));
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="frendie-export-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
});
