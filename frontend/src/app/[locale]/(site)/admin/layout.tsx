// Route guard for the admin area (Taher, C2: ACC-11). The pages under it may belong to other
// teams (e.g. new airline, new hotel); this layout only checks the role. The backend checks it
// again on every call.

import { RoleGate } from "@/features/auth/components/role-gate";

export default function AdminLayout({ children }: LayoutProps<"/[locale]/admin">) {
  return <RoleGate allow={["ADMIN"]}>{children}</RoleGate>;
}
