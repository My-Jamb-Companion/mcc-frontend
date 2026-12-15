// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from "vitest";
import {shareTeacherProfile, teacherProfileLink} from "./shareProfile";

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "share");
});

const withClipboard = () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {value: {writeText}, configurable: true});
  return writeText;
};

describe("teacherProfileLink", () => {
  it("points at the teachers page with the teacher's id", () => {
    expect(teacherProfileLink("t 1", "https://admin.smartlearnershq.com")).toBe("https://admin.smartlearnershq.com/dashboard/teachers?teacher=t%201");
  });
});

describe("shareTeacherProfile", () => {
  it("copies the link when the browser has no share sheet", async () => {
    const writeText = withClipboard();
    await expect(shareTeacherProfile("t1", "Ada Obi")).resolves.toBe("copied");
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/dashboard/teachers?teacher=t1`);
  });

  it("uses the share sheet when there is one", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", {value: share, configurable: true});
    const writeText = withClipboard();
    await expect(shareTeacherProfile("t1", "Ada Obi")).resolves.toBe("shared");
    expect(share).toHaveBeenCalledWith(expect.objectContaining({url: `${window.location.origin}/dashboard/teachers?teacher=t1`}));
    expect(writeText).not.toHaveBeenCalled();
  });

  it("does nothing more when the admin closes the share sheet", async () => {
    Object.defineProperty(navigator, "share", {value: vi.fn().mockRejectedValue(new DOMException("closed", "AbortError")), configurable: true});
    const writeText = withClipboard();
    await expect(shareTeacherProfile("t1", "Ada Obi")).resolves.toBe("cancelled");
    expect(writeText).not.toHaveBeenCalled();
  });

  it("falls back to copying when sharing fails", async () => {
    Object.defineProperty(navigator, "share", {value: vi.fn().mockRejectedValue(new Error("nope")), configurable: true});
    const writeText = withClipboard();
    await expect(shareTeacherProfile("t1", "Ada Obi")).resolves.toBe("copied");
    expect(writeText).toHaveBeenCalled();
  });
});
