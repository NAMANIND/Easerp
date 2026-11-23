"use client";
import { Button } from "../primitives/button";

/** Sets the ease_view cookie so the proxy serves the other client, then reloads. */
export function ViewSwitch({ to }: { to: "mobile" | "desktop" }) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        document.cookie = `ease_view=${to}; path=/; max-age=31536000; samesite=lax`;
        window.location.reload();
      }}
    >
      Use {to} view
    </Button>
  );
}

/** The same switch as a settings row. */
export function switchView(to: "mobile" | "desktop") {
  document.cookie = `ease_view=${to}; path=/; max-age=31536000; samesite=lax`;
  window.location.reload();
}
