// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from "vitest";
import {buildProfileHtml, exportTitle, maskPhone, printProfile} from "./profileExport";

const profile = (over = {}) => ({
  teacher_id: "t1", name: "Ada Obi", photo_url: "https://cdn.example.com/ada.jpg", tagline: "Maths made simple", has_intro_video: true,
  subjects: ["mathematics"], curricula: ["waec"], grade_levels: ["sss"], teaching_style: ["interactive"], experience: "6to10",
  highest_qualification: "bachelors", max_weekly_students: 10, available: true, fully_booked_reason: null, open_times: 4,
  spaces_left: 6, bio: "Line one.\nLine two.", intro_video_url: "https://cdn.example.com/ada.mp4", institution: "UNILAG",
  graduation_year: 2012, experience_summary: "Eight years.", weekly_times: [{day_of_week: 1, start_time: "16:00", open: true}],
  similar: [], listed: false, not_listed_reason: "not_approved" as const, hidden_reason: null, chosen_by: 2, ...over,
});
const detail = (over = {}) => ({
  teacher_id: "t1", teacher_name: "Ada Obi", email: "ada@example.com", username: "ada1", phone: "08012345699", location: "Lagos",
  avatar_url: null, status: "active", rating: 4.5, leaderboard_position: 3, date_joined: "2026-10-31T10:00:00Z", no_of_sessions: 0,
  calls_taken: 0, co_teachers: [], programs: [{program_id: "p1", program_name: "JAMB Maths", program_type: "exam" as const, students_count: 1}], ...over,
});
const when = new Date("2026-12-15T10:00:00Z");

afterEach(() => vi.restoreAllMocks());

describe("buildProfileHtml", () => {
  const html = buildProfileHtml({detail: detail(), profile: profile(), approval: "pending", exportedAt: when});

  it("has the public profile, contact details, programs and directory status", () => {
    for (const text of [
      "Ada Obi", "Maths made simple", "Waiting for approval", "Not shown: not approved yet", "ada@example.com", "Lagos",
      "Line one.<br>Line two.", "Eight years.", "UNILAG", "Mathematics", "Interactive", "4:00 pm", "JAMB Maths",
      "https://cdn.example.com/ada.mp4", "Students who have chosen them", "Rating 4.5",
    ]) expect(html).toContain(text);
  });

  it("masks the phone number and leaves out payout and identity details", () => {
    expect(html).toContain("*******5699");
    expect(html).not.toContain("08012345699");
    expect(html).not.toMatch(/bank|account number|\bNIN\b/i);
    expect(html).toContain("Payout details and identity documents are not included.");
  });

  it("escapes what teachers typed, so a bio cannot add markup to the page", () => {
    const evil = buildProfileHtml({detail: detail(), profile: profile({bio: "<script>alert(1)</script>", tagline: "\"quoted\" & <b>bold</b>"})});
    expect(evil).not.toContain("<script>alert");
    expect(evil).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(evil).toContain("&quot;quoted&quot; &amp; &lt;b&gt;bold&lt;/b&gt;");
  });

  it("uses initials when there is no photo, and says when the profile is hidden", () => {
    const hidden = buildProfileHtml({
      detail: detail(), profile: profile({photo_url: null, not_listed_reason: "hidden", hidden_reason: "Photo needed"}),
    });
    expect(hidden).toContain('<div class="initials">AO</div>');
    expect(hidden).toContain("Hidden by an admin (Photo needed)");
  });

  it("works before the teacher detail has loaded, from the public profile alone", () => {
    const bare = buildProfileHtml({detail: undefined, profile: profile({listed: true, not_listed_reason: null})});
    expect(bare).toContain("Ada Obi");
    expect(bare).toContain("Showing to families");
    expect(bare).toContain("No programs assigned yet.");
  });

  it("names the saved file after the teacher", () => {
    expect(exportTitle("Ada Obi")).toBe("Ada Obi - teacher profile");
    expect(html).toContain("<title>Ada Obi - teacher profile</title>");
  });
});

describe("maskPhone", () => {
  it("hides all but the last four digits", () => {
    expect(maskPhone("08012345699")).toBe("*******5699");
    expect(maskPhone("1234")).toBe("1234");
  });
});

describe("printProfile", () => {
  it("draws the page in a hidden frame, prints it and cleans up", async () => {
    const print = vi.fn();
    const finished = printProfile("<!doctype html><title>x</title><p>Hello</p>", "Ada Obi - teacher profile");
    const frame = document.querySelector("iframe") as HTMLIFrameElement;
    expect(frame).not.toBeNull();
    expect(frame.getAttribute("aria-hidden")).toBe("true");
    const win = frame.contentWindow as Window;
    win.print = print;
    win.focus = vi.fn();
    await vi.waitFor(() => expect(print).toHaveBeenCalledTimes(1));
    expect(document.title).toBe("Ada Obi - teacher profile");
    win.dispatchEvent(new Event("afterprint"));
    await finished;
    expect(document.querySelector("iframe")).toBeNull();
    expect(document.title).not.toBe("Ada Obi - teacher profile");
  });
});
