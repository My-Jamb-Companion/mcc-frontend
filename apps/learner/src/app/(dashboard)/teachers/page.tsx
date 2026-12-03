import {RoleLayout} from "@/src/components/RoleLayout";
import Teachers from "@/src/features/teachers/Teachers";

export const metadata = {
  title: "Teachers",
};

export default function TeachersPage() {
  return (
    <RoleLayout allowedRoles={["student"]}>
      <Teachers />
    </RoleLayout>
  );
}
