"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { NotificationLink, SupportLink, useAuth } from "@mcc/features";
import { BrandLogo, Button, Icon } from "@mcc/ui";
import { useThemeStore } from "@mcc/store";

const LINKS = [
  { href: "/onboarding", label: "Onboarding" },
  { href: "/dashboard", label: "Sessions" },
  { href: "/profile", label: "Public profile" },
  { href: "/availability", label: "Availability" },
  { href: "/recordings", label: "Recordings" },
  { href: "/messages", label: "Messages" },
  { href: "/community", label: "Community" },
  { href: "/support", label: "SmartLearnersHQ team" },
  { href: "/earnings", label: "Earnings" },
  { href: "/notifications", label: "Notifications" },
  { href: "/account", label: "Account" },
];

export const Header = () => {
  const pathname = usePathname();
  const router = useRouter();
  const { logoutMutation } = useAuth();
  const { theme, toggleTheme } = useThemeStore();

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSettled: () => router.replace("/login"),
    });
  };

  return (
    <header className="border-b border-muted/20 px-6 py-3 flex items-center justify-between">
      <div className="flex min-w-0 items-center gap-8">
        <span className="flex shrink-0 items-center gap-2">
          <BrandLogo height={26} />
          <span className="text-sm font-semibold text-muted">Teacher</span>
        </span>
        <nav className="flex items-center gap-5 overflow-x-auto">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`whitespace-nowrap text-sm transition-colors ${
                pathname.startsWith(link.href)
                  ? "text-primary font-medium"
                  : "text-muted hover:text-primary"
              }`}
            >
              {link.href === "/notifications" ? <NotificationLink label={link.label} /> : link.href === "/support" ? <SupportLink label={link.label} /> : link.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          className="rounded-full p-2 text-foreground transition-colors hover:bg-muted/20"
        >
          <Icon
            icon={theme === "dark" ? "solar:sun-bold-duotone" : "solar:moon-bold"}
            size={20}
          />
        </button>
        <Button variant="ghost" onClick={handleLogout}>
          Log out
        </Button>
      </div>
    </header>
  );
};
