import { route } from "@/server/http/route";
import { listNumbering, updateNumbering } from "@/server/modules/core/service";
import { numberingPatch } from "@/server/modules/core/settings.schemas";

/** GET /api/v1/settings/numbering — bill and pay-slip number series. */
export const GET = route({ auth: "tenant", handler: ({ ctx }) => listNumbering(ctx) });

/** PATCH /api/v1/settings/numbering { key, prefix?, next?, padding?, resetYearly? } — Owner only. */
export const PATCH = route({ auth: "tenant", permission: "settings:edit", body: numberingPatch, handler: ({ ctx, body }) => updateNumbering(ctx, body) });
