import { redirect } from "react-router";
import type { Route } from "./+types/redeem.$code";

// Seat links sent before the rename point at /redeem/:code. They are in
// people's inboxes and cannot be reissued, so this outlives the rename.
export function loader({ params }: Route.LoaderArgs) {
  throw redirect(`/claim/${params.code}`, 301);
}
