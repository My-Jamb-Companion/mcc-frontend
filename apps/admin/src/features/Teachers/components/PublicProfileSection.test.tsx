// @vitest-environment jsdom
import {cleanup, render, screen} from "@testing-library/react";
import {QueryClient, QueryClientProvider} from "@tanstack/react-query";
import {afterEach, describe, expect, it, vi} from "vitest";
import {PublicProfileSection} from "./PublicProfileSection";

const m = vi.hoisted(() => ({get: vi.fn()}));
vi.mock("../services/teacherDirectory.service", () => ({getTeacherDirectorySettings: m.get, setTeacherDirectorySettings: vi.fn()}));

const profile = (over = {}) => ({
  teacher_id: "t1", name: "Ada Obi", photo_url: "https://cdn.example.com/ada.jpg", tagline: "Maths made simple", has_intro_video: true,
  subjects: ["mathematics", "physics"], curricula: ["waec"], grade_levels: ["sss"], teaching_style: ["interactive"],
  experience: "6to10", highest_qualification: "bachelors", max_weekly_students: 10, available: true, fully_booked_reason: null,
  open_times: 4, spaces_left: 6, bio: "I teach maths and physics to senior students.", intro_video_url: "https://cdn.example.com/ada.mp4",
  institution: "UNILAG", graduation_year: 2012, experience_summary: "Eight years in lagos secondary schools.",
  weekly_times: [{day_of_week: 1, start_time: "16:00", open: true}], similar: [],
  listed: false, not_listed_reason: "not_approved", hidden_reason: null, chosen_by: 0, ...over,
});

const renderIt = () =>
  render(
    <QueryClientProvider client={new QueryClient({defaultOptions: {queries: {retry: false}}})}>
      <PublicProfileSection teacherId="t1" />
    </QueryClientProvider>,
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("PublicProfileSection", () => {
  it("shows an unapproved teacher's whole public profile, so an admin can read it before approving", async () => {
    m.get.mockResolvedValue(profile());
    renderIt();
    expect(await screen.findByText("Maths made simple")).toBeInTheDocument();
    expect(screen.getByText("I teach maths and physics to senior students.")).toBeInTheDocument();
    expect(screen.getByText("Eight years in lagos secondary schools.")).toBeInTheDocument();
    expect(screen.getByText(/UNILAG/)).toBeInTheDocument();
    expect(screen.getByText("Physics")).toBeInTheDocument();
    expect(screen.getByText("4:00 pm")).toBeInTheDocument();
    expect(screen.getByLabelText("Ada Obi's introduction")).toHaveAttribute("src", "https://cdn.example.com/ada.mp4");
    expect(m.get).toHaveBeenCalledWith("t1");
  });

  it("does not repeat the heading or show the family-only parts", async () => {
    m.get.mockResolvedValue(profile({available: false, fully_booked_reason: "capacity", similar: [{teacher_id: "t2", name: "Bayo"}]}));
    renderIt();
    await screen.findByText("Maths made simple");
    expect(screen.queryByRole("heading", {name: "Ada Obi"})).toBeNull();
    expect(screen.queryByText("Similar teachers with space")).toBeNull();
    expect(screen.queryByText(/onboarding call/)).toBeNull();
  });

  it("says what the teacher has not filled in yet", async () => {
    m.get.mockResolvedValue(profile({photo_url: null, tagline: null, bio: null, intro_video_url: null}));
    renderIt();
    expect(await screen.findByRole("status")).toHaveTextContent("Not filled in yet: a photo, a tagline, an About text, an intro video.");
  });

  it("has no warning when the profile is complete", async () => {
    m.get.mockResolvedValue(profile());
    renderIt();
    await screen.findByText("Maths made simple");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("says when the profile cannot be loaded", async () => {
    m.get.mockRejectedValue(new Error("boom"));
    renderIt();
    expect(await screen.findByText("Couldn't load the public profile.")).toBeInTheDocument();
  });
});
