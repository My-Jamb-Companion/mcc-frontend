// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen} from "@testing-library/react";
import {QueryClient, QueryClientProvider} from "@tanstack/react-query";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import type {ApiOwnTeacherProfile} from "@mcc/features";
import {PublicProfileForm} from "./PublicProfileForm";

const m = vi.hoisted(() => ({
  profile: null as unknown,
  mutate: vi.fn(),
  uploadIntroVideo: vi.fn(),
  showError: vi.fn(),
}));
vi.mock("@mcc/features", async (real) => ({
  ...(await real<object>()),
  useOwnTeacherProfile: () => ({data: m.profile, isLoading: false, isError: false}),
  useUpdateOwnTeacherProfile: () => ({mutate: m.mutate, isPending: false}),
  uploadIntroVideo: m.uploadIntroVideo,
}));
vi.mock("@mcc/ui", async (real) => ({...(await real<object>()), showSuccess: vi.fn(), showError: m.showError}));
vi.mock("../account/useAccount", () => ({useUploadProfilePhoto: () => ({mutate: vi.fn(), isPending: false})}));

const own = (over: Partial<ApiOwnTeacherProfile> = {}): ApiOwnTeacherProfile => ({
  teacher_id: "t1", name: "Ada Obi", photo_url: null, tagline: "Maths made simple", has_intro_video: false,
  subjects: ["mathematics"], curricula: [], grade_levels: [], teaching_style: [], experience: null,
  highest_qualification: null, max_weekly_students: 10, available: true, fully_booked_reason: null, open_times: 3,
  spaces_left: 7, bio: "I teach maths.", intro_video_url: null, institution: null, graduation_year: null,
  experience_summary: null, weekly_times: [], similar: [], listed: true, not_listed_reason: null, hidden_reason: null,
  chosen_by: 2, ...over,
});

const renderIt = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PublicProfileForm />
    </QueryClientProvider>,
  );

beforeEach(() => {
  m.profile = own();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("PublicProfileForm", () => {
  it("fills the form from the saved profile and says it is live", () => {
    renderIt();
    expect(screen.getByLabelText("Tagline")).toHaveValue("Maths made simple");
    expect(screen.getByLabelText("About you")).toHaveValue("I teach maths.");
    expect(screen.getByLabelText("Most students a week")).toHaveValue(10);
    expect(screen.getByText("Your profile is live")).toBeInTheDocument();
    expect(screen.getByText(/2 students have chosen you/)).toBeInTheDocument();
  });

  it("saves the edited profile", () => {
    renderIt();
    fireEvent.change(screen.getByLabelText("Tagline"), {target: {value: "  WAEC maths, made easy "}});
    fireEvent.change(screen.getByLabelText("Intro video"), {target: {value: "https://youtu.be/abc"}});
    fireEvent.change(screen.getByLabelText("Most students a week"), {target: {value: "12"}});
    fireEvent.click(screen.getByRole("button", {name: "Save profile"}));
    expect(m.mutate).toHaveBeenCalledWith(
      {tagline: "WAEC maths, made easy", bio: "I teach maths.", intro_video_url: "https://youtu.be/abc", max_weekly_students: 12},
      expect.anything(),
    );
  });

  it("refuses a weekly limit outside 1 to 100 and a link that isn't https", () => {
    renderIt();
    fireEvent.change(screen.getByLabelText("Most students a week"), {target: {value: "0"}});
    fireEvent.click(screen.getByRole("button", {name: "Save profile"}));
    fireEvent.change(screen.getByLabelText("Most students a week"), {target: {value: "8"}});
    fireEvent.change(screen.getByLabelText("Intro video"), {target: {value: "http://example.com/v.mp4"}});
    fireEvent.click(screen.getByRole("button", {name: "Save profile"}));
    // A limit of 0 is stopped (by the browser's own check or ours); the http link by ours.
    expect(m.showError).toHaveBeenCalledWith("The video link must start with https://");
    expect(m.mutate).not.toHaveBeenCalled();
  });

  it("tells the teacher when an admin has hidden the profile, with the reason", () => {
    m.profile = own({listed: false, not_listed_reason: "hidden", hidden_reason: "Please add a real photo"});
    renderIt();
    expect(screen.getByText("Your profile isn't showing to families")).toBeInTheDocument();
    expect(screen.getByText(/Please add a real photo/)).toBeInTheDocument();
  });

  it("rejects a video file of the wrong type before uploading", () => {
    renderIt();
    const file = new File(["x"], "intro.avi", {type: "video/x-msvideo"});
    fireEvent.change(screen.getByLabelText("Intro video file"), {target: {files: [file]}});
    expect(m.showError).toHaveBeenCalledWith("Please choose an MP4, WebM or MOV video.");
    expect(m.uploadIntroVideo).not.toHaveBeenCalled();
  });

  it("uploads a video and saves its link", async () => {
    m.uploadIntroVideo.mockResolvedValue("https://cdn.example.com/teacher-intros/t1/x.mp4");
    renderIt();
    const file = new File(["x"], "intro.mp4", {type: "video/mp4"});
    fireEvent.change(screen.getByLabelText("Intro video file"), {target: {files: [file]}});
    await vi.waitFor(() =>
      expect(m.mutate).toHaveBeenCalledWith({intro_video_url: "https://cdn.example.com/teacher-intros/t1/x.mp4"}, expect.anything()),
    );
  });
});
