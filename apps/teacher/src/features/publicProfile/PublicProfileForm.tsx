"use client";

import Link from "next/link";
import {useRef, useState} from "react";
import {useQueryClient} from "@tanstack/react-query";
import {
  IntroVideo, TeacherAvatar, TeacherProfileView, uploadIntroVideo, useOwnTeacherProfile, useUpdateOwnTeacherProfile,
  type ApiOwnTeacherProfile, type OwnTeacherProfileUpdate,
} from "@mcc/features";
import {Button, Modal, showError, showSuccess} from "@mcc/ui";
import {extractApiError} from "@mcc/api";
import {useUploadProfilePhoto} from "../account/useAccount";

const TAGLINE_MAX = 120;
const BIO_MAX = 2000;
const VIDEO_MAX_BYTES = 200 * 1024 * 1024;
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const OWN_KEY = ["teacher-directory", "own"];

const inputClass =
  "w-full rounded-xl border border-muted/30 bg-background px-4 py-2.5 text-sm text-foreground outline-none focus:border-primary";

function Field({label, hint, htmlFor, children}: {label: string; hint?: React.ReactNode; htmlFor: string; children: React.ReactNode}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-foreground">{label}</label>
      {children}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

function ListingStatus({profile}: {profile: ApiOwnTeacherProfile}) {
  if (profile.listed) {
    return (
      <div className="rounded-2xl border border-green-500/30 bg-green-500/5 p-4 text-sm">
        <p className="font-semibold text-green-700 dark:text-green-400">Your profile is live</p>
        <p className="mt-1 text-subtle">
          Families and students can find you in the teacher list.{" "}
          {profile.chosen_by > 0
            ? `${profile.chosen_by} ${profile.chosen_by === 1 ? "student has" : "students have"} chosen you.`
            : "Nobody has chosen you yet."}
        </p>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
      <p className="font-semibold text-amber-800 dark:text-amber-300">Your profile isn&apos;t showing to families</p>
      <p className="mt-1 text-subtle">
        {profile.not_listed_reason === "hidden"
          ? `The SmartLearnersHQ team has hidden it${profile.hidden_reason ? `: ${profile.hidden_reason}` : "."} Message the team if you have questions.`
          : "It will show once your teacher application is approved."}
      </p>
    </div>
  );
}

export function PublicProfileForm() {
  const {data: profile, isLoading, isError} = useOwnTeacherProfile();
  if (isLoading) return <p className="text-sm text-muted">Loading your profile…</p>;
  if (isError || !profile) return <p role="alert" className="text-sm text-red-600">Couldn&apos;t load your profile. Please refresh.</p>;
  return <ProfileForm key={profile.teacher_id} profile={profile} />;
}

/** Starts from the saved profile; edits stay local until saved. */
function ProfileForm({profile}: {profile: ApiOwnTeacherProfile}) {
  const queryClient = useQueryClient();
  const update = useUpdateOwnTeacherProfile();
  const photo = useUploadProfilePhoto();
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);

  const [tagline, setTagline] = useState(profile.tagline ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [videoLink, setVideoLink] = useState(profile.intro_video_url ?? "");
  const [maxStudents, setMaxStudents] = useState(String(profile.max_weekly_students));
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [previewing, setPreviewing] = useState(false);

  const save = (change: OwnTeacherProfileUpdate, done = "Profile saved") =>
    update.mutate(change, {
      onSuccess: () => showSuccess(done),
      onError: (error) => showError(extractApiError(error, "Couldn't save your profile")),
    });

  const max = Number(maxStudents);
  const maxValid = Number.isInteger(max) && max >= 1 && max <= 100;

  const onSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!maxValid) return showError("Weekly students must be a whole number from 1 to 100.");
    const link = videoLink.trim();
    if (link && !link.startsWith("https://")) return showError("The video link must start with https://");
    save({tagline: tagline.trim(), bio: bio.trim(), intro_video_url: link, max_weekly_students: max});
  };

  const onPhoto = (file?: File) => {
    if (!file) return;
    photo.mutate(file, {
      onSuccess: () => {
        showSuccess("Photo updated");
        queryClient.invalidateQueries({queryKey: OWN_KEY});
      },
    });
  };

  const onVideo = async (file?: File) => {
    if (!file) return;
    if (!VIDEO_TYPES.includes(file.type)) return showError("Please choose an MP4, WebM or MOV video.");
    if (file.size > VIDEO_MAX_BYTES) return showError("The video is too large. Please keep it under 200 MB.");
    setUploadingVideo(true);
    try {
      const url = await uploadIntroVideo(file);
      setVideoLink(url);
      save({intro_video_url: url}, "Intro video uploaded");
    } catch (error) {
      showError(extractApiError(error, "Couldn't upload the video. Please try again."));
    } finally {
      setUploadingVideo(false);
      if (videoInput.current) videoInput.current.value = "";
    }
  };

  const onRemoveVideo = () => {
    setVideoLink("");
    save({intro_video_url: ""}, "Intro video removed");
  };

  // What families would see with the unsaved edits.
  const preview = {
    ...profile,
    tagline: tagline.trim() || null,
    bio: bio.trim() || null,
    intro_video_url: videoLink.trim().startsWith("https://") ? videoLink.trim() : null,
  };

  return (
    <div className="space-y-6">
      <ListingStatus profile={profile} />

      <form onSubmit={onSave} className="space-y-6">
        <div className="flex items-center gap-4">
          <TeacherAvatar name={profile.name} photoUrl={profile.photo_url} size={72} />
          <div className="space-y-1">
            <p className="font-semibold text-foreground">{profile.name}</p>
            <input
              ref={photoInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              aria-label="Profile photo"
              onChange={(e) => onPhoto(e.target.files?.[0])}
            />
            <Button type="button" variant="outline" size="sm" width="fit" disabled={photo.isPending} onClick={() => photoInput.current?.click()}>
              {photo.isPending ? "Uploading…" : profile.photo_url ? "Change photo" : "Add a photo"}
            </Button>
          </div>
        </div>

        <Field label="Tagline" htmlFor="tagline" hint={`${tagline.length}/${TAGLINE_MAX}. One line families see on your card, e.g. "Making WAEC maths feel easy".`}>
          <input id="tagline" value={tagline} maxLength={TAGLINE_MAX} onChange={(e) => setTagline(e.target.value)} className={inputClass} />
        </Field>

        <Field label="About you" htmlFor="bio" hint={`${bio.length}/${BIO_MAX}. Who you are, how you teach, and what students achieve with you.`}>
          <textarea id="bio" value={bio} maxLength={BIO_MAX} rows={7} onChange={(e) => setBio(e.target.value)} className={inputClass} />
        </Field>

        <div className="space-y-3">
          <Field
            label="Intro video"
            htmlFor="intro-video"
            hint="Paste a YouTube or Vimeo link, or upload a short video (MP4, WebM or MOV, up to 200 MB). One or two minutes is ideal."
          >
            <input
              id="intro-video"
              type="url"
              value={videoLink}
              placeholder="https://www.youtube.com/watch?v=…"
              onChange={(e) => setVideoLink(e.target.value)}
              className={inputClass}
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <input
              ref={videoInput}
              type="file"
              accept={VIDEO_TYPES.join(",")}
              className="hidden"
              aria-label="Intro video file"
              onChange={(e) => onVideo(e.target.files?.[0])}
            />
            <Button type="button" variant="outline" size="sm" width="fit" disabled={uploadingVideo} onClick={() => videoInput.current?.click()}>
              {uploadingVideo ? "Uploading video…" : "Upload a video"}
            </Button>
            {profile.intro_video_url && (
              <Button type="button" variant="ghost" size="sm" width="fit" disabled={update.isPending} onClick={onRemoveVideo}>
                Remove video
              </Button>
            )}
          </div>
          {profile.intro_video_url && <IntroVideo url={profile.intro_video_url} title="Your intro video" />}
        </div>

        <Field
          label="Most students a week"
          htmlFor="max-students"
          hint="When you reach this many students, families see you as fully booked and are shown similar teachers."
        >
          <input
            id="max-students"
            type="number"
            min={1}
            max={100}
            value={maxStudents}
            onChange={(e) => setMaxStudents(e.target.value)}
            className={`${inputClass} max-w-[8rem]`}
          />
        </Field>

        <p className="text-sm text-subtle">
          Your subjects, qualifications, exams and levels come from your onboarding answers, and your free times
          from your availability.{" "}
          <Link href="/onboarding" className="font-medium text-primary hover:underline">Update onboarding</Link>
          {" · "}
          <Link href="/availability" className="font-medium text-primary hover:underline">Update availability</Link>
        </p>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" width="fit" loading={update.isPending}>Save profile</Button>
          <Button type="button" variant="outline" width="fit" onClick={() => setPreviewing(true)}>Preview as a family</Button>
        </div>
      </form>

      <Modal open={previewing} onClose={() => setPreviewing(false)} maxWidth="max-w-2xl" x>
        <TeacherProfileView profile={preview} />
      </Modal>
    </div>
  );
}
