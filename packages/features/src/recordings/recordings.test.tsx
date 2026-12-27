// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from "@testing-library/react";
import {afterEach, describe, expect, it, vi} from "vitest";
import {RecordingCard} from "./RecordingCard";
import {RecordingPermission} from "./RecordingPermission";
import type {VoiceRecording} from "./types";

afterEach(cleanup);

const recording = (over: Partial<VoiceRecording> = {}): VoiceRecording => ({
  recording_id: "r1", purpose: "course", target_id: "c1", lecture_id: "l1", course_title: "Yoruba", child_name: "Ayo",
  phrase_text: "Ẹ kú àárọ̀", translation: "Good morning", model_audio_url: "https://a.test/model.mp3",
  audio_url: "https://a.test/child.m4a", duration_ms: 2000, created_at: "2026-10-01T10:00:00Z", reviews: [], ...over,
});

describe("a recording to review", () => {
  it("shows the Yoruba marks and sends a star and a comment", async () => {
    const onReview = vi.fn().mockResolvedValue({});
    render(<RecordingCard recording={recording()} onReview={onReview} />);
    expect(screen.getByText("Ẹ kú àárọ̀")).toBeTruthy();
    const save = screen.getByRole("button", {name: "Save"}) as HTMLButtonElement;
    expect(save.disabled).toBe(true);

    fireEvent.click(screen.getByRole("button", {name: "Give a star"}));
    fireEvent.change(screen.getByLabelText("A short comment (optional)"), {target: {value: "  O ṣe!  "}});
    fireEvent.click(save);

    await waitFor(() => expect(onReview).toHaveBeenCalledWith({star: true, comment: "O ṣe!"}));
    expect(await screen.findByText("Saved")).toBeTruthy();
  });

  it("asks for fresh addresses when the audio will not load", () => {
    const onStale = vi.fn();
    const {container} = render(<RecordingCard recording={recording()} onStale={onStale} />);
    fireEvent.error(container.querySelector("audio")!);
    expect(onStale).toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("wouldn't play");
  });
});

describe("the parent's switch", () => {
  it("turns recording on and off", async () => {
    const onChange = vi.fn().mockResolvedValue({});
    const {rerender} = render(
      <RecordingPermission consent={{needed: true, allowed: false, decided_at: null}} childName="Ayo" onChange={onChange} />);
    expect(screen.getByText("Voice recording is off")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", {name: /turn it on/}));
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(true));

    rerender(<RecordingPermission consent={{needed: true, allowed: true, decided_at: null}} childName="Ayo" onChange={onChange} />);
    fireEvent.click(await screen.findByRole("button", {name: "Turn recording off"}));
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(false));
  });

  it("is not shown for an adult", () => {
    const {container} = render(
      <RecordingPermission consent={{needed: false, allowed: false, decided_at: null}} childName="Ada" onChange={vi.fn()} />);
    expect(container.innerHTML).toBe("");
  });
});
