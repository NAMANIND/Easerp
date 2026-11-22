import { AppError } from "../../http/errors";
import { checkGstin } from "@/shared/gst";
import type { OrgSettingsPatch } from "./settings.schemas";

/** Validate the company GSTIN and fill state code and PAN from it, so nobody types them twice. */
export function normalizeSettingsPatch(patch: OrgSettingsPatch): OrgSettingsPatch {
  if (!patch.gstin) return patch;
  const gstin = patch.gstin.toUpperCase();
  const check = checkGstin(gstin);
  if (!check.valid) throw new AppError("VALIDATION", "That GSTIN is not valid", { gstin: check.reason });
  return { ...patch, gstin, stateCode: check.stateCode, pan: patch.pan ?? check.pan };
}
