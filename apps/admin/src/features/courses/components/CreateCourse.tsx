"use client";

import {useRef, useState} from "react";
import {useQueryClient} from "@tanstack/react-query";
import Link from "next/link";
import {Button, confettiCelebrate, Icon, showError, showSuccess} from "@mcc/ui";
import {useForm, FormProvider} from "@mcc/features";
import ContentStep, {hasCompleteContent, uid} from "./CreateCoursesSteps/Step2";
import CreateDetails from "./CreateCoursesSteps/Step1";
import PromotionalCoverUpload, {
  hasCompleteUpload,
} from "./CreateCoursesSteps/Step3";
import CourseStudentView from "./studentPreview/CourseStudentView";
import {calculateTotalHours} from "../helper/helper";
import {nextVersion, withCourseVersion} from "../helper/contentVersion";
import {AdditionalCourseTypes, CoursesFormValues, LEVELS, UpdateCoursePayload} from "../types/types";
import {
  serializeModulesPayload,
  toApiLevel,
  unfinishedLessonCount,
  unfinishedUploadsNotice,
} from "../helper/course.mapper";
import {
  createCourseDetails,
  getApiErrorMessage,
  publishCourse,
  updateCourse,
} from "../services/course.service";
import {toCreateCourseDetailsPayload} from "../helper/helper";
export {LEVELS};

type Step = "details" | "content" | "upload";

const STEPS: {id: Step; label: string}[] = [
  {id: "details", label: "Details"},
  {id: "content", label: "Content"},
  {id: "upload", label: "Upload"},
];

// STEP 1

function Step1({
  onNext,
  saveDraft,
}: {
  onNext: () => void;
  saveDraft: () => void;
}) {
  return <CreateDetails onNext={onNext} saveDraft={saveDraft} />;
}

// STEP 2

function Step2({
  onNext,
  onBack,
  courseName,
  saveDraft,
}: {
  onNext: () => void;
  onBack: () => void;
  courseName: string;
  saveDraft: () => void;
}) {
  return (
    <div className="mt-5 min-h-[420px] flex-1 rounded-xl border border-muted/20 p-6">
      <ContentStep
        onNext={onNext}
        onBack={onBack}
        courseName={courseName}
        onSaveDraft={saveDraft}
      />
    </div>
  );
}

// STEP 3

function Step3({
  onBack,
  courseName,
  isPublished,
  saveDraft,
}: {
  onBack: () => void;
  courseName: string;
  isPublished: boolean;
  saveDraft: () => void;
}) {
  return (
    <div className="mt-5 flex flex-1 flex-col rounded-xl border border-muted/20 p-6">
      <PromotionalCoverUpload
        courseName={courseName}
        isPublished={isPublished}
      />

      <div className="flex items-center justify-between border-t border-gray-100 pt-5">
        {!isPublished && (
          <Button type="button" onClick={onBack} variant={"ghost"}>
            Back
          </Button>
        )}

        <Button type="button" variant={"outline"} onClick={saveDraft}>
          Save as draft
        </Button>
      </div>
    </div>
  );
}

// ROOT FORM SHELL

export default function CreateCourseForm() {
  const [activeStep, setActiveStep] = useState("details");

  const [isPublished, setIsPublished] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [previewView, setPreviewView] = useState(false);
  const [pricingBannerDismissed, setPricingBannerDismissed] = useState(false);

  // ─────────────────────────────────────────────
  // FORM
  // ─────────────────────────────────────────────

  const queryClient = useQueryClient();
  // The content version this editor holds: unknown until its first content save, then the server's after each one. Sent with
  // every later save so a save made from an out-of-date copy is refused instead of deleting newer work.
  const contentVersion = useRef<number | null>(null);
  async function saveContent(courseId: string, payload: UpdateCoursePayload) {
    const result = await updateCourse(courseId, withCourseVersion(payload, contentVersion.current));
    contentVersion.current = nextVersion(contentVersion.current, result.data.content_version);
    queryClient.invalidateQueries({queryKey: ["course"]});
    queryClient.invalidateQueries({queryKey: ["courses"]});
    return result;
  }

  const methods = useForm<CoursesFormValues>({
    mode: "onChange",

    defaultValues: {
      id: uid(),
      status: "draft",

      courseName: "",
      category: "",
      instructorName: "",
      price: "",
      level: "all",
      description: "",

      learnItems: [],
      tags: [],

      content: {
        topics: [],
      },

      upload: {
        coverImage: null,
        promoVideo: null,
      },
    },
  });

  // ─────────────────────────────────────────────
  // FORM DATA
  // ─────────────────────────────────────────────

  const activeIndex = STEPS.findIndex((step) => step.id === activeStep);

  // uid() generates 7-char strings; an API-issued id is always longer, so
  // this only becomes true once Step1's "Save & continue" has actually
  // created the course.
  const courseId = methods.watch("id");
  const hasApiId = Boolean(courseId && courseId.length > 7);

  const topics = methods.watch("content.topics") ?? [];

  const upload = methods.watch("upload") ?? {
    coverImage: null,
    promoVideo: null,
  };

  const isDetailsComplete = methods.formState.isValid;

  const isContentComplete = hasCompleteContent(topics);

  const isUploadComplete = hasCompleteUpload(upload);

  const canPublish = isDetailsComplete && isContentComplete && isUploadComplete;

  // ─────────────────────────────────────────────
  // BUILD COMPLETE COURSE
  // ─────────────────────────────────────────────

  function buildCoursePayload(
    status: "draft" | "published",
  ): CoursesFormValues {
    // Get EVERYTHING currently in React Hook Form
    const rawFormValues = methods.getValues();

    const moduleCount = rawFormValues.content.topics.reduce(
      (total, topic) => total + topic.modules.length,
      0,
    );

    const basePrice = Number(rawFormValues.price || 0);
    const modulePrice =
      moduleCount > 0 ? Math.round(basePrice / moduleCount) : 0;

    // Additional metadata
    const additionalData: AdditionalCourseTypes = {
      stats: {
        rating: 0,
        reviewCount: 0,
        enrolledStudents: 0,
        totalHours: calculateTotalHours(rawFormValues.content.topics),
        practiceTests: 0,
        additionalResources: 0,
        downloadableResources: 0,
      },
      features: {
        assignments: false,
        mobileAndTVAccess: false,
        fullLifetimeAccess: false,
        certificateOnCompletion: false,
      },

      currency: "$",

      modulePrice,

      lastUpdated: new Date().toISOString(),

      availableLanguage: ["English"],

      certificate: "Certificate of Completion",
    };

    return {
      ...rawFormValues,

      ...additionalData,

      // This is deliberately set LAST
      // so the button determines the status.
      status,
    };
  }

  // ─────────────────────────────────────────────
  // SAVE AS DRAFT (PATCH)
  // ─────────────────────────────────────────────

  async function handleSaveDraft() {
    try {
      setApiError(null);
      setIsSavingDraft(true);
      const finalPayload = buildCoursePayload("draft");
      const skipped = unfinishedLessonCount(finalPayload.content.topics);
      let savedCourse = finalPayload;

      // Construct PATCH payload matching target API schema
      const updatePayload: UpdateCoursePayload = {
        title: finalPayload.courseName,
        category: finalPayload.category,
        teacher_id: finalPayload.instructorName,
        price: Number(finalPayload.price || 0),
        level: toApiLevel(finalPayload.level),
        description: finalPayload.description,
        learning_outcomes: finalPayload.learnItems,
        tags: finalPayload.tags,
        cover_image_url:
          finalPayload.upload?.coverImageUrl ||
          finalPayload.upload?.coverImage?.remoteUrl ||
          finalPayload.upload?.coverImage?.previewUrl,
        promo_video_url:
          finalPayload.upload?.promoVideoUrl ||
          finalPayload.upload?.promoVideo?.remoteUrl ||
          finalPayload.upload?.promoVideo?.previewUrl,
        modules: serializeModulesPayload(finalPayload.content.topics),
      };

      // uid() generates 7-char strings; an API-issued id is always longer.
      // savedCourse.id starts as uid() until Step1's "Save & continue" replaces
      // it with the real backend id via setValue("id", created.id).
      const hasApiId = savedCourse.id && savedCourse.id.length > 7;

      if (hasApiId) {
        await saveContent(savedCourse.id, updatePayload);
      } else {
        // First save — create the course on the backend and adopt the real id.
        const created = await createCourseDetails(
          toCreateCourseDetailsPayload(finalPayload),
        );
        savedCourse = {...savedCourse, id: created.id};
      }

      // Keep React Hook Form in sync.
      methods.reset(savedCourse);
      setIsPublished(false);
      showSuccess("Course draft saved successfully!");
      if (skipped > 0) showError(unfinishedUploadsNotice(skipped));
    } catch (err) {
      console.error("Failed to save draft:", err);
      const errorMsg = getApiErrorMessage(
        err,
        "Failed to save course draft. Please try again.",
      );
      setApiError(errorMsg);
      showError(errorMsg);
    } finally {
      setIsSavingDraft(false);
    }
  }

  // ─────────────────────────────────────────────
  // PUBLISH (PATCH)
  // ─────────────────────────────────────────────

  async function handlePublish() {
    if (!canPublish) return;

    const unfinished = unfinishedLessonCount(methods.getValues("content.topics"));
    if (unfinished > 0) {
      const message = `Wait for ${unfinished === 1 ? "a lesson" : `${unfinished} lessons`} to finish uploading before publishing.`;
      setApiError(message);
      showError(message);
      return;
    }

    try {
      setApiError(null);
      setIsPublishing(true);
      const finalPayload = buildCoursePayload("published");
      const publishedCourse = finalPayload;

      // Construct PATCH payload matching target API schema
      const updatePayload: UpdateCoursePayload = {
        title: finalPayload.courseName,
        category: finalPayload.category,
        teacher_id: finalPayload.instructorName,
        price: Number(finalPayload.price || 0),
        level: toApiLevel(finalPayload.level),
        description: finalPayload.description,
        learning_outcomes: finalPayload.learnItems,
        tags: finalPayload.tags,
        cover_image_url:
          finalPayload.upload?.coverImageUrl ||
          finalPayload.upload?.coverImage?.remoteUrl ||
          finalPayload.upload?.coverImage?.previewUrl,
        promo_video_url:
          finalPayload.upload?.promoVideoUrl ||
          finalPayload.upload?.promoVideo?.remoteUrl ||
          finalPayload.upload?.promoVideo?.previewUrl,
        modules: serializeModulesPayload(finalPayload.content.topics),
      };

      if (!publishedCourse.id || publishedCourse.id.length <= 7) {
        // The course was never saved to the backend (id is still the local
        // uid() sentinel) — surface a clear error instead of silently skipping
        // the publish API calls and showing a false success.
        throw new Error(
          "Course has not been saved yet. Please complete Step 1 (Save & continue) before publishing.",
        );
      }

      await saveContent(publishedCourse.id, updatePayload);
      await publishCourse(publishedCourse.id);

      // Keep React Hook Form in sync.
      methods.reset(publishedCourse);
      confettiCelebrate(undefined, 1000, 300);
      setIsPublished(true);
      showSuccess("Course published successfully!");
    } catch (err) {
      console.error("Failed to publish course:", err);
      const errorMsg = getApiErrorMessage(
        err,
        "Failed to publish course. Please try again.",
      );
      setApiError(errorMsg);
      showError(errorMsg);
    } finally {
      setIsPublishing(false);
    }
  }

  // ─────────────────────────────────────────────
  // NAVIGATION
  // ─────────────────────────────────────────────

  function goNext() {
    const next = STEPS[activeIndex + 1];

    if (next) {
      setActiveStep(next.id);
    }
  }

  function goBack() {
    const prev = STEPS[activeIndex - 1];

    if (prev) {
      setActiveStep(prev.id);
    }
  }

  return (
    <>
      {previewView ? (
        <>
          <div className="flex items-center justify-between mb-5">
            <Button
              variant={"secondary"}
              size={"sm"}
              className="bg-gray-200"
              leftIcon={
                <div className="w-3 h-3 rounded-full bg-gray-500 animate-pulse" />
              }
            >
              Preview Mode
            </Button>

            <Button
              variant={"outline"}
              onClick={() => setPreviewView(false)}
              leftIcon={<Icon icon="lucide:pen" size={14} />}
              size={"sm"}
            >
              Back to edit view
            </Button>
          </div>

          <CourseStudentView course={methods.getValues()} />
        </>
      ) : (
        <FormProvider {...methods}>
          <div className="flex flex-col h-full">
            {apiError && (
              <div className="mb-4 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                <div className="flex items-center gap-2">
                  <Icon icon="lucide:alert-circle" size={18} className="shrink-0 text-red-500" />
                  <span>{apiError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setApiError(null)}
                  className="font-semibold text-xs text-red-500 hover:text-red-700"
                >
                  Dismiss
                </button>
              </div>
            )}

            {hasApiId && !pricingBannerDismissed && (
              <div className="mb-4 flex items-center justify-between rounded-xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-800">
                <div className="flex items-center gap-2">
                  <Icon icon="lucide:banknote" size={18} className="shrink-0 text-violet-500" />
                  <span>
                    This course doesn&apos;t have a real price yet. Set one up in{" "}
                    <Link
                      href={`/finance/pricing/programs/course/${encodeURIComponent(courseId)}/self_paced`}
                      className="font-semibold underline hover:text-violet-900"
                    >
                      Finance &gt; Pricing
                    </Link>
                    .
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPricingBannerDismissed(true)}
                  className="font-semibold text-xs text-violet-500 hover:text-violet-700"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="text-xl font-semibold text-gray-900">
                Create course
              </h1>

              {/* Step indicators read-only; navigation is via footer buttons */}
              <div className="flex items-center gap-2">
                {STEPS.map((step, i) => (
                  <div key={step.id} className="flex items-center gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full border-2 ${
                          i <= activeIndex
                            ? "border-violet-600 bg-violet-600"
                            : "border-gray-300 bg-white"
                        }`}
                      >
                        {i <= activeIndex && (
                          <span className="h-1.5 w-1.5 rounded-full bg-white" />
                        )}
                      </span>
                      <span
                        className={`text-sm font-medium ${
                          i === activeIndex ? "text-gray-900" : "text-gray-500"
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                    {i < STEPS.length - 1 && (
                      <span className="h-px w-10 bg-gray-200" />
                    )}
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  variant={!canPublish ? "secondary" : "outline"}
                  className={!canPublish ? "text-muted/60" : ""}
                  shadow={"sm"}
                  size={"sm"}
                  leftIcon={<Icon icon="lucide:eye" size={16} />}
                  disabled={!canPublish || isPublishing || isSavingDraft}
                  onClick={() => setPreviewView(true)}
                >
                  View as a student
                </Button>
                <Button
                  type="button"
                  variant={canPublish ? "primary" : "secondary"}
                  size={"sm"}
                  disabled={!canPublish || isPublishing || isSavingDraft}
                  loading={isPublishing}
                  loadingText="Publishing..."
                  className={!canPublish ? "text-muted/60" : ""}
                  onClick={handlePublish}
                >
                  Publish
                </Button>
              </div>
            </div>

            <>
              {/* Steps */}
              {activeStep === "details" && (
                <Step1 onNext={goNext} saveDraft={handleSaveDraft} />
              )}
              {activeStep === "content" && (
                <Step2
                  onNext={goNext}
                  onBack={goBack}
                  courseName={methods.watch("courseName")}
                  saveDraft={handleSaveDraft}
                />
              )}
              {activeStep === "upload" && (
                <Step3
                  courseName={methods.watch("courseName")}
                  onBack={goBack}
                  isPublished={isPublished}
                  saveDraft={handleSaveDraft}
                />
              )}
            </>
          </div>
        </FormProvider>
      )}
    </>
  );
}

