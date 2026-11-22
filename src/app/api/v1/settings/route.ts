import { route } from "@/server/http/route";
import { getSettings, updateSettings } from "@/server/modules/core/service";
import { orgSettingsPatch } from "@/server/modules/core/settings.schemas";

/** GET /api/v1/settings */
export const GET = route({ auth: "tenant", handler: ({ ctx }) => getSettings(ctx) });

/** PATCH /api/v1/settings — Owner only. */
export const PATCH = route({
  auth: "tenant",
  permission: "settings:edit",
  body: orgSettingsPatch,
  handler: ({ ctx, body }) => updateSettings(ctx, body),
});
