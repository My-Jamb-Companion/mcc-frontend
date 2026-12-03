// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from "@testing-library/react";
import {QueryClient, QueryClientProvider} from "@tanstack/react-query";
import {afterEach, describe, expect, it, vi} from "vitest";
import {DirectorySettings} from "./DirectorySettings";

const m = vi.hoisted(() => ({get: vi.fn(), set: vi.fn()}));
vi.mock("../services/teacherDirectory.service", () => ({
  getTeacherDirectorySettings: m.get,
  setTeacherDirectorySettings: m.set,
}));
vi.mock("@mcc/ui", async (real) => ({...(await real<object>()), showSuccess: vi.fn(), showError: vi.fn()}));

const settings = (over = {}) => ({
  listed: true, not_listed_reason: null, hidden_reason: null, chosen_by: 3, available: true, spaces_left: 5,
  max_weekly_students: 10, ...over,
});

const renderIt = () =>
  render(
    <QueryClientProvider client={new QueryClient({defaultOptions: {queries: {retry: false}}})}>
      <DirectorySettings teacherId="t1" />
    </QueryClientProvider>,
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("DirectorySettings", () => {
  it("shows where the teacher stands", async () => {
    m.get.mockResolvedValue(settings());
    renderIt();
    expect(await screen.findByText("Showing to families")).toBeInTheDocument();
    expect(screen.getByText(/3 students have chosen them · 5 spaces left/)).toBeInTheDocument();
  });

  it("hides the profile with a reason", async () => {
    m.get.mockResolvedValue(settings());
    m.set.mockResolvedValue(settings({listed: false, not_listed_reason: "hidden", hidden_reason: "Photo needed"}));
    renderIt();
    fireEvent.click(await screen.findByRole("button", {name: "Hide from families"}));
    fireEvent.change(screen.getByLabelText("Reason (the teacher sees this)"), {target: {value: " Photo needed "}});
    fireEvent.click(screen.getByRole("button", {name: "Hide profile"}));
    await waitFor(() => expect(m.set).toHaveBeenCalledWith("t1", {hidden: true, hidden_reason: "Photo needed"}));
    expect(await screen.findByText("Hidden by an admin")).toBeInTheDocument();
    expect(screen.getByRole("button", {name: "Show profile"})).toBeInTheDocument();
  });

  it("changes the weekly limit", async () => {
    m.get.mockResolvedValue(settings());
    m.set.mockResolvedValue(settings({max_weekly_students: 15}));
    renderIt();
    fireEvent.click(await screen.findByRole("button", {name: "Change"}));
    fireEvent.change(screen.getByLabelText("Most students a week"), {target: {value: "15"}});
    fireEvent.click(screen.getByRole("button", {name: "Save"}));
    await waitFor(() => expect(m.set).toHaveBeenCalledWith("t1", {max_weekly_students: 15}));
  });
});
