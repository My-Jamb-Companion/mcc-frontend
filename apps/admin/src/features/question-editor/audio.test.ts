// @vitest-environment jsdom
import {describe, expect, it} from "vitest";
import {fromBankQuestion, parsedToBankPayload, toBankQuestion} from "./bank";
import {blankQuestion, fromApiPhrases, questionAudio, toApiPhrases, type CreatPracticeQuestionType} from "./types";
import {toApiQuestion} from "@/src/features/Exam-program/helper/content.mapper";
import {toUiQuestion} from "@/src/features/Exam-program/helper/detail.mapper";
import {deserializeModulesPayload, serializeModulesPayload} from "@/src/features/courses/helper/course.mapper";
import {moveItem} from "@/src/components/MoveButtons";

const question = (): CreatPracticeQuestionType => ({
  id: "q1", type: "single", question: "Which is hoe?", audioId: "a-q",
  options: [
    {id: "1", text: "ọkọ", isCorrect: false, audioId: "a-1", response: "husband", responseAudioId: "a-r1"},
    {id: "2", text: "ọkọ́", isCorrect: true, audioId: "a-2"},
  ],
});

describe("recordings travel with a question", () => {
  it("are sent lined up with the options, and response recordings only where responses go", () => {
    expect(questionAudio(question())).toEqual({question: "a-q", options: ["a-1", "a-2"], responses: ["a-r1", null]});
    expect(questionAudio(question(), false)?.responses).toEqual([null, null]);
    expect(questionAudio(blankQuestion())).toBeUndefined();
  });

  it("follow their option when options are reordered", () => {
    const moved = {...question(), options: moveItem(question().options, 0, 1)};
    expect(questionAudio(moved)).toEqual({question: "a-q", options: ["a-2", "a-1"], responses: [null, "a-r1"]});
  });

  it("survive the Question Bank both ways", () => {
    const payload = toBankQuestion(question());
    expect(payload.audio).toEqual(questionAudio(question()));
    const copy = fromBankQuestion(payload, true);
    expect(questionAudio(copy)).toEqual(payload.audio);
    expect(fromBankQuestion(payload, false).options[0].responseAudioId).toBeUndefined();
  });

  it("survive an uploaded file into the bank", () => {
    const audio = {question: "a-q", options: [null, "a-2"], responses: [null, null]};
    const parsed = {row: 2, question_text: "Q", question_type: "single_choice" as const, options: ["x", "y"], correct_answers: ["y"],
      explanation: null, option_feedback: null, subject_id: null, subject_name: null, topic: null, difficulty: null, audio};
    expect(parsedToBankPayload(parsed).audio).toEqual(audio);
  });

  it("survive saving and reopening an exam program", () => {
    const sent = toApiQuestion(question(), true);
    const back = toUiQuestion({...sent, question_id: "q1", description: null, explanation: "", order_index: 0, parent_id: "m",
      parent_type: "module", usage_type: "practice", created_at: ""});
    expect(questionAudio(back)).toEqual(questionAudio(question()));
  });

  it("survive saving and reopening a course, with the lesson's phrases", () => {
    const phrases = [{id: "p", text: " Ẹ kú àárọ̀ ", translation: "Good morning", audioId: "a-p"}, {id: "e", text: "  "}];
    const payload = serializeModulesPayload([{id: "t", title: "T", modules: [{id: "m", label: "M", content: [
      {id: "l", type: "lesson", title: "Hello", format: "HTML", size: "", content: "<p>x</p>", phrases},
      {id: "s", type: "practice", name: "Practice", questions: [question()]},
    ]}]}] as never);
    expect(payload[0].lectures[0].phrases).toEqual([{text: "Ẹ kú àárọ̀", translation: "Good morning", audio_id: "a-p"}]);
    const module = deserializeModulesPayload(payload)[0].modules[0];
    const lesson = module.content.find((c) => c.type === "lesson") as {phrases?: {text: string; audioId?: string}[]};
    expect(lesson.phrases).toMatchObject([{text: "Ẹ kú àárọ̀", audioId: "a-p"}]);
    const set = module.content.find((c) => c.type === "practice") as {questions: CreatPracticeQuestionType[]};
    expect(questionAudio(set.questions[0])).toEqual(questionAudio(question()));
  });
});

describe("phrases", () => {
  it("leave out rows with no words and give nothing when there are none", () => {
    expect(toApiPhrases([{id: "1", text: ""}])).toBeUndefined();
    expect(toApiPhrases(undefined)).toBeUndefined();
    expect(fromApiPhrases(null)).toBeUndefined();
  });
});
