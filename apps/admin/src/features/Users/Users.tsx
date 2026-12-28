"use client";

import React, {useState} from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  ColumnDef,
  SortingState,
} from "@tanstack/react-table";
import {Search, SlidersHorizontal} from "lucide-react";
import {showError, showSuccess} from "@mcc/ui";
import EnhancedTable from "@/src/components/Table";
import TabbedButton from "@/src/components/TabbedButton";
import {ApiUser, getApiErrorMessage} from "./services/users.service";
import {useActivateUser, useUsers} from "./hooks/useUsers";
import UserRowMenu from "./components/UserRowMenu";
import UpdateUserModal from "./components/UpdateUserModal";
import DeactivateUserModal from "./components/DeactivateUserModal";
import ReferralSourceDashboard from "./components/ReferralSourceDashboard";
import PurposeDashboard from "./components/PurposeDashboard";
import OnboardingAnswersDashboard from "./components/OnboardingAnswersDashboard";
import AdminUsersPanel from "@/src/features/admin-access/components/AdminUsersPanel";
import {useMyAccess} from "@/src/features/admin-access/hooks/useAdminAccess";
import DeleteUserModal from "./components/DeleteUserModal";
import AdminAccessModal from "@/src/features/admin-access/components/AdminAccessModal";
import {canMakeAdmin} from "./helper/promote";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatDateTime(iso: string): string {
  return `${formatDate(iso)}, ${new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  })}`;
}

export default function Users() {
  const {users, isLoading} = useUsers();
  const activateUser = useActivateUser();
  const [sorting, setSorting] = useState<SortingState>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [editingUser, setEditingUser] = useState<ApiUser | null>(null);
  const [deactivatingUser, setDeactivatingUser] = useState<ApiUser | null>(null);
  const [promotingUser, setPromotingUser] = useState<ApiUser | null>(null);
  const [deletingUser, setDeletingUser] = useState<ApiUser | null>(null);
  const [activeTab, setActiveTab] = useState<"users" | "referrals" | "admins">("users");
  const {data: myAccess} = useMyAccess();
  // Only a super admin creates and manages admins; for everyone else the tab is not there.
  const isSuper = !!myAccess?.is_super;

  const filtered = searchQuery.trim()
    ? users.filter(
        (u) =>
          u.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          u.email.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : users;

  function handleActivate(user: ApiUser) {
    activateUser.mutate(user.user_id, {
      onSuccess: () => showSuccess("User has been activated."),
      onError: (error) =>
        showError(getApiErrorMessage(error, "Failed to activate user. Please try again.")),
    });
  }

  const columns: ColumnDef<ApiUser>[] = [
    {
      accessorKey: "full_name",
      header: "Name",
      cell: ({row}) => {
        const user = row.original;
        return (
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-slate-100 flex items-center justify-center text-xs font-semibold text-slate-500 uppercase">
              {(user.full_name || user.email).slice(0, 1)}
            </div>
            <div>
              <p className="font-semibold text-slate-900 leading-tight">
                {user.full_name || "—"}
              </p>
              <p className="text-xs text-slate-500 lowercase">{user.email}</p>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "role",
      header: "User Role",
      cell: ({getValue, row}) => (
        <span className="inline-flex items-center gap-2 font-medium text-slate-700 capitalize">
          {getValue() as string}
          {row.original.is_qa_tester && (
            <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-violet-700">
              QA
            </span>
          )}
        </span>
      ),
    },
    {
      accessorKey: "is_active",
      header: "Status",
      enableSorting: true,
      cell: ({getValue}) => {
        const isActive = getValue() as boolean;
        return (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
              isActive
                ? "bg-emerald-50 text-emerald-600"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${isActive ? "bg-emerald-500" : "bg-slate-400"}`}
            />
            {isActive ? "Active" : "Inactive"}
          </span>
        );
      },
    },
    {
      accessorKey: "created_at",
      header: "Date Created",
      cell: ({getValue}) => (
        <span className="text-slate-500">{formatDate(getValue() as string)}</span>
      ),
    },
    {
      accessorKey: "last_login_at",
      header: "Last login",
      cell: ({getValue}) => {
        const value = getValue() as string | null | undefined;
        return (
          <span className="whitespace-nowrap text-slate-500">
            {value ? formatDateTime(value) : "Never"}
          </span>
        );
      },
    },
    {
      accessorKey: "auth_provider",
      header: "Sign-up method",
      cell: ({getValue}) => (
        <span className="font-medium text-slate-700 capitalize">
          {getValue() as string}
        </span>
      ),
    },
  ];

  const table = useReactTable({
    data: filtered,
    columns,
    state: {
      sorting,
    },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className="h-full">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-slate-900">Users</h1>
        <TabbedButton
          tabs={[
            {key: "users", label: "Users", icon: "ri:group-line"},
            {key: "referrals", label: "Onboarding Insights", icon: "ri:bar-chart-2-line"},
            ...(isSuper ? [{key: "admins", label: "Admin users", icon: "ri:shield-user-line"}] : []),
          ]}
          active={activeTab}
          onChange={(key) => setActiveTab(key as "users" | "referrals" | "admins")}
        />
      </div>

      {activeTab === "admins" && isSuper ? (
        <AdminUsersPanel />
      ) : activeTab === "referrals" ? (
        <div className="flex flex-col gap-6">
          <ReferralSourceDashboard />
          <PurposeDashboard />
          <OnboardingAnswersDashboard />
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-900">All users</h2>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative w-72">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-full border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-4 text-sm text-slate-800 placeholder-slate-400 outline-none transition-all focus:border-[#6C2BD9] focus:bg-white focus:ring-1 focus:ring-[#6C2BD9]"
                />
              </div>

              <button className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 shadow-sm transition-colors hover:bg-slate-50">
                <SlidersHorizontal className="h-4 w-4 text-slate-500" />
                Filter
              </button>
            </div>
          </div>

          {isLoading ? (
            <p className="py-10 text-center text-sm text-slate-500">Loading users…</p>
          ) : filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No users found.</p>
          ) : (
            <EnhancedTable
              table={table}
              enableSelection={true}
              enableRowActions={true}
              renderRowActions={(user) =>
                // Editing an admin account is for super admins (the server refuses anyone else).
                user.role === "admin" && !isSuper ? null : (
                <UserRowMenu
                  user={user}
                  onEdit={() => setEditingUser(user)}
                  onDeactivate={() => setDeactivatingUser(user)}
                  onActivate={() => handleActivate(user)}
                  onMakeAdmin={isSuper && canMakeAdmin(user) ? () => setPromotingUser(user) : undefined}
                  onDelete={isSuper && user.role !== "admin" ? () => setDeletingUser(user) : undefined}
                />
                )
              }
            />
          )}
        </div>
      )}

      <UpdateUserModal user={editingUser} onClose={() => setEditingUser(null)} />
      <DeactivateUserModal user={deactivatingUser} onClose={() => setDeactivatingUser(null)} />
      <DeleteUserModal user={deletingUser} onClose={() => setDeletingUser(null)} />
      <AdminAccessModal open={!!promotingUser} existing={null} promote={promotingUser} onClose={() => setPromotingUser(null)} />
    </div>
  );
}
