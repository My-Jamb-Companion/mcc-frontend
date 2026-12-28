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

describe("deleting a recording", () => {
  it("is only offered to someone who may", () => {
    render(<RecordingCard recording={recording()} />);
    expect(screen.queryByRole("button", {name: "Delete recording"})).toBeNull();
  });

  it("asks first, and says when it could not be done", async () => {
    const onDelete = vi.fn().mockRejectedValue(new Error("offline"));
    render(<RecordingCard recording={recording()} onDelete={onDelete} />);

    fireEvent.click(screen.getByRole("button", {name: "Delete recording"}));
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog").textContent).toContain("Ẹ kú àárọ̀");
    fireEvent.click(screen.getByRole("button", {name: "Delete"}));

    await waitFor(() => expect(onDelete).toHaveBeenCalledTimes(1));
    expect((await screen.findByRole("alert")).textContent).toContain("couldn't delete");
  });
});

describe("the parent's switch", () => {
  it("turns recording on and off", async () => {
    const onChange = vi.fn().mockResolvedValue({});
    render(
      <RecordingPermission consent={{needed: true, allowed: false, decided_at: null}} childName="Ayo" retentionDays={90} onChange={onChange} />);
    expect(screen.getByText("Voice recording is off")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", {name: /turn it on/}));
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(true));

  });

  it("warns that turning it off deletes the recordings, and does nothing until that is confirmed", async () => {
    const onChange = vi.fn().mockResolvedValue({});
    render(<RecordingPermission consent={{needed: true, allowed: true, decided_at: null}} childName="Ayo" retentionDays={30} onChange={onChange} />);
    expect(screen.getByText(/deleted automatically after 30 days/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", {name: "Turn recording off"}));
    expect(screen.getByRole("dialog").textContent).toContain("will be deleted now. This can't be undone.");
    fireEvent.click(screen.getByRole("button", {name: "Keep it on"}));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(screen.getByRole("button", {name: "Turn recording off"}));
    fireEvent.click(screen.getByRole("button", {name: "Delete and turn off"}));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(false));
  });

  it("is not shown for an adult", () => {
    const {container} = render(
      <RecordingPermission consent={{needed: false, allowed: false, decided_at: null}} childName="Ada" retentionDays={90} onChange={vi.fn()} />);
    expect(container.innerHTML).toBe("");
  });
});
