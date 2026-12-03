import {TeacherDirectory} from "@mcc/features";
import {RoleLayout} from "@/src/components/RoleLayout";

export const metadata = {
  title: "Teachers",
};

export default function TeachersPage() {
  return (
    <RoleLayout allowedRoles={["student"]}>
      <div className="px-4 py-6 sm:px-6">
        <TeacherDirectory />
      </div>
    </RoleLayout>
  );
}
