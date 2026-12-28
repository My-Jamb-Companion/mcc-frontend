// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {cleanup, fireEvent, render, screen, waitFor, within} from "@testing-library/react";
import {QueryClient, QueryClientProvider} from "@tanstack/react-query";
import type {OnboardingForm} from "@mcc/features";
import OnboardingFormEditor from "./components/OnboardingFormEditor";
import {problems, toPublish} from "./helper/edit";

const api = vi.hoisted(() => ({get: vi.fn(), publish: vi.fn()}));
vi.mock("./services/onboardingForm.service", () => ({getAdminOnboardingForm: api.get, publishOnboardingForm: api.publish}));

const choice = (value: string, label: string) => ({value, label});
const screenQuestion = (id: string, label: string) =>
  ({id, type: "multi" as const, label, options: [choice("a", "First"), choice("b", "Second")], required: true, hidden: false});

const FORM: OnboardingForm = {
  title: "Welcome",
  nickname: {label: "Your name", placeholder: "Ada"},
  language: {label: "Language", options: [choice("en-gb", "English")]},
  role: {label: "What best describes you?", options: [choice("undergrad", "Undergraduate")]},
  date_of_birth: {label: "Date of birth"},
  guardian_email: {label: "Parent's email"},
  first_screen_questions: [],
  screens: [screenQuestion("referral", "How did you hear?"), screenQuestion("purpose", "What for?")],
  courses: {label: "Pick a course"},
};

const view = (form = FORM, version = 2) => ({version, form, default_form: FORM, updated_at: null, updated_by: null});

beforeEach(() => {
  api.get.mockResolvedValue(view());
  api.publish.mockImplementation((version: number, form: OnboardingForm) => Promise.resolve(view(form, version + 1)));
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const open = async () => {
  render(<QueryClientProvider client={new QueryClient()}><OnboardingFormEditor /></QueryClientProvider>);
  await screen.findByRole("heading", {name: "Onboarding form"});
};
const button = (name: string | RegExp) => screen.getByRole("button", {name}) as HTMLButtonElement;
const type = (label: string, value: string) => fireEvent.change(screen.getByRole("textbox", {name: label}), {target: {value}});

describe("the super admin's onboarding editor", () => {
  it("adds a choice for under 18s and publishes it, keeping old values", async () => {
    await open();
    expect(button("Save and publish").disabled).toBe(true);

    const first = screen.getByRole("region", {name: "First screen"});
    fireEvent.click(within(first).getAllByRole("button", {name: "+ Add choice"})[0]);
    expect(screen.getByRole("alert").textContent).toContain("has an empty choice");
    type("Who are you, choice 2", "Primary school pupil");
    type("Who are you, choice 1", "University student");
    fireEvent.click(button("Save and publish"));
    fireEvent.click(button("Publish"));

    await waitFor(() => expect(api.publish).toHaveBeenCalled());
    const [version, sent] = api.publish.mock.calls[0];
    expect(version).toBe(2);
    expect(sent.role.options).toEqual([choice("undergrad", "University student"), choice("primary-school-pupil", "Primary school pupil")]);
  });

  it("adds a question on its own screen, which can be hidden or removed; built-in ones can't", async () => {
    await open();
    expect(screen.queryByRole("button", {name: "Remove How did you hear?"})).toBeNull();
    expect(screen.queryByRole("button", {name: "Hide What for?"})).toBeNull();

    const following = screen.getByRole("region", {name: "Following screens"});
    fireEvent.click(within(following).getByRole("button", {name: "Pick one"}));
    const added = screen.getByRole("region", {name: "new question"});
    fireEvent.change(within(added).getByRole("textbox", {name: "Question"}), {target: {value: "Your class?"}});
    type("Your class?, choice 1", "JSS1");
    type("Your class?, choice 2", "JSS2");
    fireEvent.click(button("Move Your class? up"));
    fireEvent.click(button("Hide Your class?"));
    fireEvent.click(button("Save and publish"));
    fireEvent.click(button("Publish"));

    await waitFor(() => expect(api.publish).toHaveBeenCalled());
    const screens = api.publish.mock.calls[0][1].screens;
    expect(screens.map((q: {label: string}) => q.label)).toEqual(["How did you hear?", "Your class?", "What for?"]);
    expect(screens[1]).toMatchObject({type: "single", hidden: true, required: true, options: [choice("jss1", "JSS1"), choice("jss2", "JSS2")]});
    expect(screens[1].id).toMatch(/^q_[a-z0-9]{6,32}$/);
  });

  it("can throw changes away", async () => {
    await open();
    type("Nickname question", "Changed");
    fireEvent.click(button("Discard changes"));
    fireEvent.click(button("Discard"));

    expect((screen.getByRole("textbox", {name: "Nickname question"}) as HTMLInputElement).value).toBe("Your name");
    expect(api.publish).not.toHaveBeenCalled();
  });
});

describe("edit helpers", () => {
  it("gives new choices distinct values", () => {
    const form = {...FORM, role: {label: "Who?", options: [choice("pupil", "Old"), choice("new:1", "Pupil!"), choice("new:2", "Ọmọ ilé"), choice("new:3", "🎒")]}};
    const values = toPublish(form).role.options.map((o) => o.value);
    expect(values.slice(0, 3)).toEqual(["pupil", "pupil-2", "omo-ile"]);
    expect(values[3]).toMatch(/^choice-[a-z0-9]+$/);
  });

  it("names what stops publishing", () => {
    const form = {...FORM, title: " ", screens: [{...FORM.screens[0], options: [choice("a", "Same"), choice("b", "same")]}]};
    expect(problems(form)).toEqual(["The first screen's heading is empty.", "“How did you hear?” has the same choice twice."]);
    expect(problems(FORM)).toEqual([]);
  });
});
