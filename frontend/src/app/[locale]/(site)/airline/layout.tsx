// Route guard for the airline moderator area (Taher, C2: ACC-11). The pages are Marawan's (A2);
// this layout only checks the role. The backend checks it again on every call.

import { RoleGate } from "@/features/auth/components/role-gate";

export default function AirlineLayout({ children }: LayoutProps<"/[locale]/airline">) {
  return <RoleGate allow={["AIRLINE_MODERATOR"]}>{children}</RoleGate>;
}
