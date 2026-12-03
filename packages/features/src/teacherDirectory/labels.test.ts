import {describe, expect, it} from "vitest";
import {embedUrl, experienceLabel, fullyBookedLabel, initials, subjectLabel, timeLabel} from "./labels";

describe("teacher directory labels", () => {
  it("names subjects and experience", () => {
    expect(subjectLabel("english_language")).toBe("English Language");
    expect(subjectLabel("unknown_thing")).toBe("Unknown thing");
    expect(experienceLabel("10plus")).toBe("10+ years teaching");
    expect(experienceLabel(null)).toBeNull();
  });

  it("writes times the way families read them", () => {
    expect(timeLabel("16:00")).toBe("4:00 pm");
    expect(timeLabel("00:30")).toBe("12:30 am");
    expect(timeLabel("12:00")).toBe("12:00 pm");
  });

  it("explains why a teacher is fully booked", () => {
    expect(fullyBookedLabel("capacity")).toMatch(/no student spaces/);
    expect(fullyBookedLabel("no_times")).toMatch(/no free weekly times/);
  });

  it("turns YouTube and Vimeo links into players and leaves video files alone", () => {
    expect(embedUrl("https://www.youtube.com/watch?v=abc123")).toBe("https://www.youtube-nocookie.com/embed/abc123");
    expect(embedUrl("https://youtu.be/abc123")).toBe("https://www.youtube-nocookie.com/embed/abc123");
    expect(embedUrl("https://youtube.com/shorts/xyz")).toBe("https://www.youtube-nocookie.com/embed/xyz");
    expect(embedUrl("https://vimeo.com/76979871")).toBe("https://player.vimeo.com/video/76979871");
    expect(embedUrl("https://cdn.example.com/intro.mp4")).toBeNull();
    expect(embedUrl("not a url")).toBeNull();
  });

  it("makes initials for a teacher without a photo", () => {
    expect(initials("Ada Obi")).toBe("AO");
    expect(initials("Tolu")).toBe("TO");
  });
});
