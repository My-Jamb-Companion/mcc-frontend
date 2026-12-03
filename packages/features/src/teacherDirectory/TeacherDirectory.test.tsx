// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor, within} from "@testing-library/react";
import {QueryClient, QueryClientProvider} from "@tanstack/react-query";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {TeacherDirectory} from "./TeacherDirectory";
import type {ApiTeacherCard, ApiTeacherProfile} from "./teacherDirectory.service";

const api = vi.hoisted(() => ({
  getTeacherDirectory: vi.fn(),
  getTeacherProfile: vi.fn(),
  getTeacherChoices: vi.fn(),
  chooseTeacher: vi.fn(),
  removeTeacherChoice: vi.fn(),
}));
vi.mock("./teacherDirectory.service", async (real) => ({...(await real<object>()), ...api}));
vi.mock("@mcc/ui", async (real) => ({...(await real<object>()), showSuccess: vi.fn(), showError: vi.fn()}));

const card = (over: Partial<ApiTeacherCard>): ApiTeacherCard => ({
  teacher_id: "t1", name: "Ada Obi", photo_url: null, tagline: "Maths made simple", has_intro_video: false,
  subjects: ["mathematics"], curricula: ["waec"], grade_levels: ["sss"], teaching_style: ["interactive"],
  experience: "6to10", highest_qualification: "bachelors", max_weekly_students: 10, available: true,
  fully_booked_reason: null, open_times: 4, spaces_left: 6, ...over,
});
const profile = (over: Partial<ApiTeacherProfile>): ApiTeacherProfile => ({
  ...card({}), bio: "I teach maths.", intro_video_url: null, institution: "UNILAG", graduation_year: 2012,
  experience_summary: null, weekly_times: [{day_of_week: 1, start_time: "16:00", open: true}], similar: [], ...over,
});

const renderIt = (props = {}) =>
  render(
    <QueryClientProvider client={new QueryClient({defaultOptions: {queries: {retry: false}}})}>
      <TeacherDirectory {...props} />
    </QueryClientProvider>,
  );

beforeEach(() => {
  api.getTeacherDirectory.mockResolvedValue([card({}), card({teacher_id: "t2", name: "Bayo Full", available: false, fully_booked_reason: "capacity", spaces_left: 0})]);
  api.getTeacherChoices.mockResolvedValue({student_id: "me", items: []});
  api.getTeacherProfile.mockImplementation(async (id: string) =>
    id === "t2"
      ? profile({teacher_id: "t2", name: "Bayo Full", available: false, fully_booked_reason: "capacity", spaces_left: 0, similar: [card({teacher_id: "t3", name: "Chi Similar"})]})
      : profile({}),
  );
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("TeacherDirectory", () => {
  it("lists teachers with their availability", async () => {
    renderIt();
    expect(await screen.findByRole("button", {name: "View Ada Obi's profile"})).toHaveTextContent("6 spaces left");
    expect(screen.getByRole("button", {name: "View Bayo Full's profile"})).toHaveTextContent("Fully booked: no student spaces left");
  });

  it("filters by subject", async () => {
    renderIt();
    await screen.findByText("Ada Obi");
    fireEvent.change(screen.getByLabelText("Subject"), {target: {value: "physics"}});
    await waitFor(() => expect(api.getTeacherDirectory).toHaveBeenLastCalledWith({subject: "physics", q: ""}));
  });

  it("opens a profile and chooses the teacher for a parent's child", async () => {
    api.chooseTeacher.mockResolvedValue({student_id: "c1", items: [{id: "x", teacher_id: "t1", teacher_name: "Ada Obi", available: true, still_listed: true, open_times: 4, chosen_at: "", purpose: null}]});
    renderIt({studentId: "c1", studentName: "Tolu Ade"});
    fireEvent.click(await screen.findByRole("button", {name: "View Ada Obi's profile"}));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("I teach maths.")).toBeInTheDocument();
    expect(within(dialog).getByText("4:00 pm")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", {name: "Choose Ada for Tolu"}));
    await waitFor(() => expect(api.chooseTeacher).toHaveBeenCalledWith("t1", "c1"));
  });

  it("shows a fully booked teacher without a choose button, with similar teachers", async () => {
    renderIt();
    fireEvent.click(await screen.findByRole("button", {name: "View Bayo Full's profile"}));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("Similar teachers with space")).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", {name: /^Choose/})).toBeNull();
    expect(within(dialog).getByRole("button", {name: "View Chi Similar's profile"})).toBeInTheDocument();
  });

  it("shows the chosen teacher at the top and lets it be removed", async () => {
    api.getTeacherChoices.mockResolvedValue({student_id: "me", items: [{id: "ch1", teacher_id: "t1", teacher_name: "Ada Obi", available: true, still_listed: true, open_times: 4, chosen_at: "", purpose: null}]});
    api.removeTeacherChoice.mockResolvedValue({student_id: "me", items: []});
    renderIt();
    expect(await screen.findByText("Chosen teacher")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {name: "Remove"}));
    await waitFor(() => expect(api.removeTeacherChoice).toHaveBeenCalledWith("ch1"));
  });

  it("does not offer choosing until a parent has picked a child", async () => {
    renderIt({canChoose: false});
    fireEvent.click(await screen.findByRole("button", {name: "View Ada Obi's profile"}));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("I teach maths.")).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", {name: /^Choose/})).toBeNull();
    expect(api.getTeacherChoices).not.toHaveBeenCalled();
  });
});
