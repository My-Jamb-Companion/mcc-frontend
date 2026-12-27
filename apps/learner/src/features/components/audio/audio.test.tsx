// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {act, cleanup, fireEvent, render, screen} from "@testing-library/react";
import type {ApiModuleQuestion} from "@/src/features/learnings/services/moduleQuiz.service";
import {CoursePractice} from "@/src/features/learnings/components/course/CoursePractice";
import PracticeFeedbackCard from "@/src/features/learnings/components/PracticeFeedbackCard";
import {interpretZoneKey} from "@/src/features/smart-zone/keys";
import ListenButtons from "./ListenButtons";
import PhraseList from "./PhraseList";
import {stopClip} from "./player";

vi.mock("@/src/features/learnings/hooks/useModuleQuiz", () => ({useSubmitModuleAnswers: () => ({mutate: vi.fn(), isPending: false})}));
vi.mock("@/src/features/brainy/hooks/useAiFeedback", () => ({
  useAnalysis: () => ({mutate: vi.fn(), isPending: false}),
  useQuestionHelp: () => ({mutate: vi.fn(), isPending: false}),
}));
vi.mock("@/src/features/learnings/helper/helper", () => ({shuffleArray: <T,>(a: T[]) => [...a].reverse()}));
vi.mock("@/src/features/rewards/components/PointsEarnedCard", () => ({default: () => null}));

const played: {src: string; rate: number; pitch: boolean}[] = [];

beforeEach(() => {
  played.length = 0;
  window.HTMLMediaElement.prototype.play = vi.fn(function (this: HTMLAudioElement) {
    played.push({src: this.src, rate: this.playbackRate, pitch: this.preservesPitch});
    return Promise.resolve();
  });
  window.HTMLMediaElement.prototype.pause = vi.fn();
});
afterEach(() => {
  cleanup();
  act(() => stopClip());
});

describe("ListenButtons", () => {
  it("plays, plays again, and plays slowly at 0.75 keeping the voice's pitch", () => {
    render(<ListenButtons url="https://cdn/a.mp3" label="the question" />);
    fireEvent.click(screen.getByRole("button", {name: "Play the question"}));
    expect(screen.getByRole("button", {name: "Stop the question"})).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", {name: "Play the question again"}));
    fireEvent.click(screen.getByRole("button", {name: "Play the question slowly"}));
    expect(played.map((p) => p.rate)).toEqual([1, 1, 0.75]);
    expect(played.at(-1)).toMatchObject({src: "https://cdn/a.mp3", pitch: true});
    expect(screen.getByRole("button", {name: "Play the question slowly"})).toHaveAttribute("aria-pressed", "true");
  });

  it("only ever plays one recording", () => {
    render(<><ListenButtons url="https://cdn/a.mp3" label="A" /><ListenButtons url="https://cdn/b.mp3" label="B" /></>);
    fireEvent.click(screen.getByRole("button", {name: "Play A"}));
    fireEvent.click(screen.getByRole("button", {name: "Play B"}));
    expect(screen.getByRole("button", {name: "Play A"})).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", {name: "Stop B"})).toBeInTheDocument();
  });
});

const question = {
  question_id: "q1", question_text: "Which word means hoe?", question_type: "single_choice", options: ["ọkọ", "ọkọ́"],
  correct_answers: ["ọkọ́"], explanation: null, order_index: 0,
  audio: {question: "https://cdn/q.mp3", options: {"ọkọ": "https://cdn/husband.mp3", "ọkọ́": "https://cdn/hoe.mp3"}},
} as ApiModuleQuestion;

describe("a question with audio", () => {
  it("lets an option be heard without choosing it, and keeps each sound with its word when shuffled", () => {
    render(<CoursePractice courseId="c1" moduleId="m1" questions={[question]} />);
    expect(screen.getByRole("button", {name: "Play the question"})).toBeInTheDocument();
    // The options are shown reversed here: "ọkọ́" is now option A, with its own sound.
    fireEvent.click(screen.getByRole("button", {name: "Play option A"}));
    expect(played.at(-1)?.src).toBe("https://cdn/hoe.mp3");
    fireEvent.click(screen.getByRole("button", {name: "Play option B slowly"}));
    expect(played.at(-1)).toMatchObject({src: "https://cdn/husband.mp3", rate: 0.75});
    // Nothing was chosen, so there is nothing to submit yet.
    expect(screen.getByRole("button", {name: /Submit/})).toBeDisabled();
  });

  it("shows no sound buttons on a question without audio", () => {
    render(<CoursePractice courseId="c1" moduleId="m1" questions={[{...question, audio: undefined}]} />);
    expect(screen.queryByRole("button", {name: /^Play /})).toBeNull();
  });

  it("offers the response's recording after checking, even with no written response", () => {
    render(<PracticeFeedbackCard correct chosen={[{option: "ọkọ́", response: null, correct: true}]} correctAnswers={["ọkọ́"]}
      responseAudio={{"ọkọ́": "https://cdn/r.mp3"}} />);
    fireEvent.click(screen.getByRole("button", {name: "Play the response to ọkọ́"}));
    expect(played.at(-1)?.src).toBe("https://cdn/r.mp3");
    expect(screen.queryByText("No response written.")).toBeNull();
  });

  it("leaves Enter on a sound button to the button, not the Smart Zone", () => {
    render(<ListenButtons url="https://cdn/a.mp3" label="A" />);
    const button = screen.getByRole("button", {name: "Play A"});
    expect(interpretZoneKey({key: "Enter", target: button}, {optionCount: 2, helpOpen: false})).toBeNull();
    expect(interpretZoneKey({key: "Enter", target: document.body}, {optionCount: 2, helpOpen: false})).toEqual({type: "primary"});
  });
});

describe("PhraseList", () => {
  it("shows each phrase with its tone marks, meaning and recording", () => {
    render(<PhraseList phrases={[
      {text: "Ẹ kú àárọ̀", translation: "Good morning", audio_url: "https://cdn/m.mp3"},
      {text: "Ó dàbọ̀", translation: null, audio_url: null},
    ]} />);
    expect(screen.getByText("Ẹ kú àárọ̀")).toHaveAttribute("lang", "yo");
    expect(screen.getByText("Good morning")).toBeInTheDocument();
    expect(screen.getAllByRole("button", {name: /^Play /})).toHaveLength(3);
  });

  it("shows nothing when a lesson has no phrases", () => {
    const {container} = render(<PhraseList phrases={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
