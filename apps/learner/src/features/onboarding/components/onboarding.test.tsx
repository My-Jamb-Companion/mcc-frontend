// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {cleanup, fireEvent, render, screen, waitFor} from "@testing-library/react";
import {QueryClient, QueryClientProvider} from "@tanstack/react-query";
import type {OnboardingForm} from "@mcc/features";
import Onboarding from "./Onboarding";
import {buildSteps, collectAnswers} from "../constants/buildSteps";
import type {FormValues} from "../types/formTypes";

const api = vi.hoisted(() => ({
  form: {data: undefined as unknown, isError: false, isFetching: false, refetch: vi.fn()},
  complete: vi.fn(),
  enroll: vi.fn(),
}));
vi.mock("@mcc/features", async (original) => ({
  ...(await original<typeof import("@mcc/features")>()),
  useOnboardingForm: () => api.form,
  useOnboarding: () => ({completeMutation: {mutateAsync: api.complete}}),
}));
vi.mock("next/navigation", () => ({useRouter: () => ({push: vi.fn()})}));
vi.mock("@/src/features/consent/hooks/useConsent", () => ({useConsentState: () => ({data: {age_known: false}})}));
vi.mock("@/src/features/account/hooks/useProfile", () => ({useProfile: () => ({data: {}})}));
vi.mock("@/src/features/courses/services/course.service", () => ({enrollCourse: api.enroll, initializeCoursePayment: vi.fn()}));
vi.mock("@/src/features/exams/services/exam.service", () => ({registerForProgram: vi.fn()}));
vi.mock("./CourseSelectRenderer", async () => {
  const {useFormContext} = await import("@mcc/features");
  return {
    CourseSelectRenderer: () => {
      const {setValue} = useFormContext();
      return <button type="button" onClick={() => setValue("selectedItems", [{id: "c1", kind: "course", price: 0}])}>Pick the free course</button>;
    },
  };
});

const choices = (...values: string[]) => values.map((value) => ({value, label: value.toUpperCase()}));
const question = (id: string, type: "text" | "single" | "multi", label: string, values: string[] = [], required = true) =>
  ({id, type, label, options: choices(...values), required, hidden: false});

const FORM: OnboardingForm = {
  title: "Tell us about you",
  nickname: {label: "Your name", placeholder: "Ada"},
  language: {label: "Language", options: choices("en-gb")},
  role: {label: "Who are you?", options: choices("primary", "undergrad")},
  date_of_birth: {label: "Date of birth"},
  guardian_email: {label: "Parent's email"},
  first_screen_questions: [question("q_town001", "text", "Your town", [], false)],
  screens: [
    question("referral", "multi", "How did you hear?", ["friend", "tiktok"]),
    question("q_class01", "single", "Your class?", ["jss1", "jss2"]),
    question("purpose", "multi", "What for?", ["skill"]),
    question("q_likes01", "multi", "What do you enjoy?", ["songs", "other"]),
    question("q_dream01", "text", "Your dream?", [], false),
  ],
  courses: {label: "Pick a course"},
};

const button = (name: string | RegExp) => screen.getByRole("button", {name}) as HTMLButtonElement;
const next = async () => {
  await waitFor(() => expect(button("Continue").disabled).toBe(false));
  fireEvent.click(button("Continue"));
};

beforeEach(() => {
  api.form = {data: {version: 3, form: FORM}, isError: false, isFetching: false, refetch: vi.fn()};
  api.complete.mockResolvedValue({redirect_url: "http://localhost/dashboard"});
  api.enroll.mockResolvedValue({});
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const start = () => render(<QueryClientProvider client={new QueryClient()}><Onboarding /></QueryClientProvider>);

describe("onboarding from the published form", () => {
  it("asks what was published and sends every answer", async () => {
    start();
    expect(screen.getByText("Hey there! Tell us about you")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Ada"), {target: {value: "Tola"}});
    fireEvent.change(document.querySelector("input[type=date]")!, {target: {value: "1995-03-04"}});
    // Nothing is pre-chosen for "who are you", so it can't be skipped.
    expect(button("Continue").disabled).toBe(true);
    fireEvent.click(screen.getByText("Choose one"));
    fireEvent.click(screen.getByText("PRIMARY"));
    await next();

    fireEvent.click(await screen.findByRole("button", {name: "FRIEND"}));
    await next();

    fireEvent.click(await screen.findByRole("button", {name: "JSS1"}));
    fireEvent.click(button("JSS2")); // one choice only: this replaces the first
    await next();

    fireEvent.click(await screen.findByRole("button", {name: "SKILL"}));
    await next();

    fireEvent.click(await screen.findByRole("button", {name: "SONGS"}));
    fireEvent.click(button("OTHER"));
    await waitFor(() => expect(button("Continue").disabled).toBe(true));
    fireEvent.change(screen.getByPlaceholderText("Tell us more"), {target: {value: "Drumming"}});
    await next();

    expect(await screen.findByText("Your dream? (optional)")).toBeTruthy();
    await next();

    fireEvent.click(await screen.findByRole("button", {name: "Pick the free course"}));
    await waitFor(() => expect(button("Submit").disabled).toBe(false));
    fireEvent.click(button("Submit"));

    await waitFor(() => expect(api.complete).toHaveBeenCalled());
    expect(api.complete.mock.calls[0][0]).toMatchObject({
      username: "Tola",
      self_description: "primary",
      referral_source: "friend",
      purpose: ["skill"],
      answers: {
        q_town001: {values: [], text: ""},
        q_class01: {values: ["jss2"]},
        q_likes01: {values: ["songs", "other"], text: "Drumming"},
        q_dream01: {values: [], text: ""},
      },
    });
  });

  it("finishes on a second try, when the course is already enrolled", async () => {
    api.enroll.mockRejectedValue({response: {status: 409}});
    api.form.data = {version: 0, form: {...FORM, first_screen_questions: [], screens: [FORM.screens[0], FORM.screens[2]]}};
    start();
    fireEvent.change(screen.getByPlaceholderText("Ada"), {target: {value: "Tola"}});
    fireEvent.change(document.querySelector("input[type=date]")!, {target: {value: "1995-03-04"}});
    fireEvent.click(screen.getByText("Choose one"));
    fireEvent.click(screen.getByText("UNDERGRAD"));
    await next();
    fireEvent.click(await screen.findByRole("button", {name: "FRIEND"}));
    await next();
    fireEvent.click(await screen.findByRole("button", {name: "SKILL"}));
    await next();
    fireEvent.click(await screen.findByRole("button", {name: "Pick the free course"}));
    await waitFor(() => expect(button("Submit").disabled).toBe(false));
    fireEvent.click(button("Submit"));

    await waitFor(() => expect(api.complete).toHaveBeenCalled());
  });

  it("offers to try again when the questions can't be loaded", () => {
    api.form = {data: undefined, isError: true, isFetching: false, refetch: vi.fn()};
    start();
    fireEvent.click(button("Try again"));
    expect(api.form.refetch).toHaveBeenCalled();
  });
});

describe("building the screens", () => {
  it("keeps the order the admin chose, with the course pick last", () => {
    expect(buildSteps(FORM).map((s) => s.id)).toEqual(
      ["about", "referral", "q_class01", "purpose", "q_likes01", "q_dream01", "courses"]);
  });

  it("sends a drop-down answer as one choice", () => {
    const form = {...FORM, first_screen_questions: [question("q_house01", "single", "House?", ["red", "blue"])], screens: []};
    expect(collectAnswers(form, {q_house01: "blue"} as unknown as FormValues)).toEqual({q_house01: {values: ["blue"]}});
  });
});
