// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor, within} from "@testing-library/react";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";

const m = vi.hoisted(() => ({path: "/dashboard", unread: 0, access: undefined as unknown}));
vi.mock("next/navigation", () => ({usePathname: () => m.path}));
vi.mock("@/src/features/admin-access/hooks/useAdminAccess", () => ({useMyAccess: () => ({data: m.access})}));
vi.mock("@/src/features/Messaging/hooks/useConversations", () => ({useUnreadMessages: () => ({data: m.unread})}));

import SideNav from "./SideNav";
import {SIDEBAR_STORAGE_KEY} from "./sidebarPreference";

const sidebar = () => document.getElementById("admin-sidebar") as HTMLElement;

beforeEach(() => {
  m.path = "/dashboard";
  m.unread = 0;
  m.access = undefined;
  // Start every test narrow (the default).
  window.localStorage.setItem(SIDEBAR_STORAGE_KEY, "0");
});
afterEach(cleanup);

describe("SideNav: narrow by default", () => {
  it("is the icon rail, with a button that opens the menu", () => {
    render(<SideNav />);
    expect(sidebar().dataset.expanded).toBe("false");
    expect(sidebar().className).toContain("w-[60px]");
    expect(screen.queryByRole("navigation", {name: "Main"})).toBeNull();
    expect(screen.getByRole("button", {name: "Expand sidebar"})).toHaveAttribute("aria-expanded", "false");
    // The icons are still links, and now have names a screen reader can read.
    expect(screen.getByRole("link", {name: "Dashboard"})).toHaveAttribute("href", "/dashboard");
    expect(screen.getByRole("link", {name: "Dashboard"})).toHaveAttribute("aria-current", "page");
  });

  it("opens a parent's children in a flyout", () => {
    render(<SideNav />);
    fireEvent.click(screen.getByRole("button", {name: "Programs"}));
    expect(screen.getByRole("link", {name: "Courses"})).toHaveAttribute("href", "/dashboard/courses");
    expect(screen.getByRole("link", {name: "Question Bank"})).toBeInTheDocument();
  });
});

describe("SideNav: open", () => {
  const open = () => {
    render(<SideNav />);
    fireEvent.click(screen.getByRole("button", {name: "Expand sidebar"}));
  };

  it("shows each entry's name beside its icon when the button is pressed", () => {
    open();
    expect(sidebar().dataset.expanded).toBe("true");
    expect(sidebar().className).toContain("w-60");
    const nav = screen.getByRole("navigation", {name: "Main"});
    for (const name of ["Dashboard", "Performance Overview", "Live sessions", "Teachers", "CRAs", "Programs", "Students", "Finance", "Messaging", "Moderation", "Users"]) {
      expect(within(nav).getByText(name)).toBeVisible();
    }
    expect(screen.getByRole("button", {name: "Collapse sidebar"})).toHaveAttribute("aria-expanded", "true");
    expect(within(sidebar()).getByText("Account")).toBeInTheDocument();
  });

  it("goes back to the icons when the button is pressed again", () => {
    open();
    fireEvent.click(screen.getByRole("button", {name: "Collapse sidebar"}));
    expect(sidebar().dataset.expanded).toBe("false");
    expect(screen.queryByRole("navigation", {name: "Main"})).toBeNull();
  });

  it("remembers the choice for next time", () => {
    open();
    expect(window.localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBe("1");
    cleanup();
    render(<SideNav />);
    expect(sidebar().dataset.expanded).toBe("true");
    fireEvent.click(screen.getByRole("button", {name: "Collapse sidebar"}));
    expect(window.localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBe("0");
  });

  it("unfolds a section underneath instead of a flyout, and folds it again", async () => {
    open();
    expect(screen.queryByRole("link", {name: "Courses"})).toBeNull();
    const programs = screen.getByRole("button", {name: "Programs"});
    expect(programs).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(programs);
    expect(await screen.findByRole("link", {name: "Courses"})).toHaveAttribute("href", "/dashboard/courses");
    expect(programs).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(programs);
    await waitFor(() => expect(screen.queryByRole("link", {name: "Courses"})).toBeNull());
  });

  it("has the section you are in already unfolded, with your page marked", () => {
    m.path = "/dashboard/courses";
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, "1");
    render(<SideNav />);
    expect(screen.getByRole("button", {name: "Programs"})).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", {name: "Courses"})).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", {name: "Students"})).toHaveAttribute("aria-expanded", "false");
  });

  it("marks only the page you are on, not the Dashboard home that fronts every page", () => {
    m.path = "/dashboard/teachers";
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, "1");
    render(<SideNav />);
    expect(screen.getByRole("link", {name: "Teachers"})).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", {name: "Dashboard"})).not.toHaveAttribute("aria-current");
  });

  it("shows the unread message count after Messaging", () => {
    m.unread = 3;
    open();
    expect(screen.getByLabelText("3 unread messages")).toBeInTheDocument();
  });

  it("opens the account section upward and unfolds it", async () => {
    open();
    fireEvent.click(screen.getByRole("button", {name: "Account"}));
    expect(await screen.findByRole("link", {name: "Settings"})).toHaveAttribute("href", "/settings");
    expect(screen.getByRole("link", {name: "User Profile"})).toBeInTheDocument();
  });
});

describe("SideNav: what each admin can open", () => {
  it("hides the QA testers entry from admins who are not super admins, in both looks", () => {
    m.access = {is_super: false, permissions: {}};
    render(<SideNav />);
    expect(screen.queryByRole("link", {name: "QA testers"})).toBeNull();
    fireEvent.click(screen.getByRole("button", {name: "Expand sidebar"}));
    expect(screen.queryByText("QA testers")).toBeNull();
  });
});

describe("SideNav: the onboarding form", () => {
  it.each([
    [true, 1],
    [false, 0],
  ])("is listed under Students for a super admin only (super: %s)", (isSuper, shown) => {
    m.access = {is_super: isSuper, permissions: {students: "manage"}};
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, "1");
    render(<SideNav />);
    fireEvent.click(screen.getByRole("button", {name: "Students"}));
    expect(screen.getByRole("link", {name: "Active Students"})).toBeInTheDocument();
    expect(screen.queryAllByRole("link", {name: "Onboarding form"})).toHaveLength(shown);
  });
});

describe("SideNav: the narrow menu in a short window", () => {
  const icon = (name: string) => screen.getByRole("button", {name});
  const placeAt = (element: HTMLElement, top: number) =>
    vi.spyOn(element, "getBoundingClientRect").mockReturnValue({top, bottom: top + 40, right: 50, left: 6, width: 44, height: 40} as DOMRect);
  const flyout = () => screen.getByRole("link", {name: "Courses"}).parentElement as HTMLElement;

  beforeEach(() => vi.stubGlobal("innerHeight", 600));
  afterEach(() => vi.unstubAllGlobals());

  it("places a flyout against the window, moved up to show all of it from an icon low down", () => {
    render(<SideNav />);
    placeAt(icon("Programs"), 500);
    fireEvent.click(icon("Programs"));

    expect(flyout().className).toContain("fixed");
    expect(flyout().style.top).toBe("184px"); // not at the icon's 500: nine rows would run off the window
    expect(flyout().style.maxHeight).toBe("408px");
  });

  it("grows the account flyout upward from the foot of the menu", () => {
    render(<SideNav />);
    placeAt(icon("Account"), 540);
    fireEvent.click(icon("Account"));

    const account = screen.getByRole("link", {name: "Settings"}).parentElement as HTMLElement;
    expect(account.style.bottom).toBe("20px");
    expect(account.style.maxHeight).toBe("572px");
  });

  it("closes the flyout when the list scrolls its icon away", async () => {
    render(<SideNav />);
    const at = placeAt(icon("Programs"), 100);
    fireEvent.click(icon("Programs"));
    fireEvent.scroll(window);
    expect(icon("Programs")).toHaveAttribute("aria-expanded", "true");

    at.mockReturnValue({top: 40, bottom: 80, right: 50} as DOMRect);
    fireEvent.scroll(window);
    fireEvent.scroll(window);

    expect(icon("Programs")).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(screen.queryByRole("link", {name: "Courses"})).toBeNull());
  });

  it("shows an icon's name beside it only while the pointer is over it", () => {
    render(<SideNav />);
    const link = screen.getByRole("link", {name: "Teachers"});
    placeAt(link, 200);
    expect(screen.queryByText("Teachers")).toBeNull();

    fireEvent.mouseEnter(link);
    expect(screen.getByText("Teachers").style.top).toBe("220px");
    fireEvent.mouseLeave(link);
    expect(screen.queryByText("Teachers")).toBeNull();
  });
});
