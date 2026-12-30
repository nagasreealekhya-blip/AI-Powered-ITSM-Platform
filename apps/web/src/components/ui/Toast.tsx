/**
 * Simple toast notification component.
 * Production: replace with sonner/hot-toast in Sprint 4+.
 */
export function toast(
  message: string,
  type: "info" | "success" | "error" = "info",
) {
  console[`${type === "error" ? "error" : "log"}`](
    `[${type.toUpperCase()}] ${message}`,
  );
  // TODO: Render toast UI in Sprint 4
}
