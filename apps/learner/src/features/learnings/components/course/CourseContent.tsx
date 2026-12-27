"use client";
import PhraseList from "@/src/features/components/audio/PhraseList";

import {useCallback, useMemo, useState, useEffect, useSyncExternalStore} from "react";
import {useQueryClient} from "@tanstack/react-query";
import Link from "next/link";
import {useRouter, usePathname, useSearchParams} from "next/navigation";
import {Button, Icon, motion, AnimatePresence, showError, BrainyMark} from "@mcc/ui";
import CoursePlayModules from "./CourseModules";
import DailyLimitBanner from "./DailyLimitBanner";
import CoursePlayer from "./CoursePlayer";
import BrainyCourseSidePanel from "./BrainyCourseSidePanel";
import InteractiveLessonContent from "../InteractiveLessonContent";
import PdfLesson from "../PdfLesson";
import CommunityTab from "./tabs/CommunityTab";
import NotesTab from "./tabs/NotesTab";
import FacilitatorTab from "./tabs/FacilitatorTab";
import OverviewTab from "./tabs/OverviewTab";
import {CoursePractice} from "./CoursePractice";
import {BookingSection} from "@/src/features/booking/components/BookingSection";
import {Lesson, Module, groupContentRows, lessonKind} from "@/src/features/learnings/helper/content.mapper";
import {afterLesson} from "@/src/features/learnings/helper/lessonOrder";
import {youTubeEmbedUrl} from "@/src/features/learnings/helper/video";
import {useAllLessons, useLessonsDuration, formatDuration} from "@/src/features/learnings/hooks/useLesson";
import {useCertificates, useCompleteLecture, useCourseProgress, useOpenModule} from "@/src/features/courses/hooks/useCourses";
import {extractApiError} from "@mcc/api";
import type {ApiDailyLimit, CourseContentResult} from "@/src/features/courses/services/course.service";
import {limitState, timeUntil} from "@/src/features/learnings/helper/dailyLimit";
import {useModuleQuestions, useQuizGrades} from "@/src/features/learnings/hooks/useModuleQuiz";
import {gradeKey, indexGrades} from "@/src/features/learnings/helper/quizGrades";
import QuizGradesCard from "../QuizGradesCard";
import {testLabel} from "@/src/features/learnings/helper/testLabel";
import {smartZoneLabel} from "@/src/features/smart-zone/label";
import {chatReplyText, sendChatMessage} from "@/src/features/brainy/services/brainy.service";

interface CourseContentProps {
  courseId: string;
  title: string;
  description?: string | null;
  coverImageUrl?: string | null;
  modules: Module[];
  /** The free-course daily limit (one module a day) for this learner in this course. */
  dailyLimit: ApiDailyLimit;
}

// The screen width, from the browser: false on the server, and a change of width re-renders. The "measured" flag is
// false until the page is in the browser, so nothing acts on a guess.
const subscribeToResize = (notify: () => void) => {
  window.addEventListener("resize", notify);
  return () => window.removeEventListener("resize", notify);
};
const noSubscription = () => () => {};

// The order the tabs appear in. Course Content and AI Assistant only show below the lg breakpoint, where the side panel is hidden.
const TABS = ["overview", "content", "ai", "community", "notes", "facilitator"];

export default function CourseContent({
  courseId,
  title,
  description,
  coverImageUrl,
  modules,
  dailyLimit,
}: CourseContentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const completeLecture = useCompleteLecture();
  const {certificates} = useCertificates();

  const allLessons = useAllLessons(modules);
  const totalDuration = useLessonsDuration(allLessons);
  const certificate = certificates.find((c) => c.course_id === courseId) ?? null;

  // "Mobile" here is whatever shows the Course Content and AI Assistant as tabs rather than in the side panel: the side
  // panel only exists from the `lg` breakpoint (1024px), so a tablet needs the tabs too.
  const isMobile = useSyncExternalStore(subscribeToResize, () => window.innerWidth < 1024, () => false);
  // Until the screen has been measured, isMobile is only a guess, so nothing may act on it.
  const measured = useSyncExternalStore(noSubscription, () => true, () => false);
  const [sidePanel, setSidePanel] = useState<"course" | "ai">("course");
  const [isSidePanelOpen, setIsSidePanelOpen] = useState(true);
  // The lessons finished this visit, on top of the ones the server already has recorded.
  const [finishedHere, setFinishedHere] = useState<Set<string>>(new Set());
  const {data: savedProgress} = useCourseProgress(courseId);
  const completedLessonIds = useMemo(
    () => new Set([...(savedProgress?.completed_lecture_ids ?? []), ...finishedHere]),
    [savedProgress, finishedHere],
  );
  const lectureParam = searchParams.get("lecture");
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(
    (lectureParam && allLessons.find((l) => l.id === lectureParam)) || allLessons.find((l) => !l.locked) || allLessons[0] || null,
  );
  // A free learner opens one module a day; opening a locked one unlocks it, then its first lesson is shown.
  const openModule = useOpenModule(courseId);
  const queryClient = useQueryClient();
  const [activeQuizModuleId, setActiveQuizModuleId] = useState<string | null>(null);
  const [activeExercise, setActiveExercise] = useState<{moduleId: string; name: string} | null>(null);
  const [activeQuizSet, setActiveQuizSet] = useState<{moduleId: string; name: string} | null>(null);
  const [currentVideoTime, setCurrentVideoTime] = useState(0);
  const {grades: gradeList} = useQuizGrades(courseId);
  const grades = useMemo(() => indexGrades(gradeList, (g) => gradeKey(g.module_id, g.kind, g.set_name)), [gradeList]);
  // Choosing something already taken shows its grades first; "Take it again" (or taking it for the first time) plays it.
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const quizQuestions = useModuleQuestions(courseId, activeQuizModuleId);
  const exerciseQuestions = useModuleQuestions(
    courseId,
    activeExercise?.moduleId ?? null,
    activeExercise ? {exercise: activeExercise.name} : undefined,
  );
  const quizSetQuestions = useModuleQuestions(
    courseId,
    activeQuizSet?.moduleId ?? null,
    activeQuizSet ? {quiz: activeQuizSet.name} : undefined,
  );
  const activeQuizSetInfo = activeQuizSet
    ? modules.find((m) => m.id === activeQuizSet.moduleId)?.quizSets.find((q) => q.name === activeQuizSet.name)
    : undefined;

  const activeExerciseInfo = activeExercise
    ? modules.find((m) => m.id === activeExercise.moduleId)?.exerciseSets.find((e) => e.name === activeExercise.name)
    : undefined;

  const tabQuery = searchParams.get("tab");
  const activeTab = tabQuery && TABS.includes(tabQuery) ? tabQuery : "overview";

  const handleTabChange = useCallback(
    (name: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set(name, value);
      router.push(pathname + "?" + params.toString(), {scroll: false});
    },
    [searchParams, pathname, router],
  );

  const handleSelectLesson = (lesson: Lesson) => {
    setActiveLesson(lesson);
    setActiveQuizModuleId(null);
    setActiveExercise(null);
    setActiveQuizSet(null);
    setCurrentVideoTime(0);
  };

  /** The grade to show in place of the quiz, until the learner chooses to take it again. */
  const gradeToShow = (moduleId: string, kind: string, name: string) => {
    const key = gradeKey(moduleId, kind, name);
    return playingKey === key ? undefined : grades.get(key);
  };

  const choose = (key: string) => setPlayingKey(grades.has(key) ? null : key);

  const handleSelectQuiz = (moduleId: string) => {
    choose(gradeKey(moduleId, "practice", ""));
    setActiveExercise(null);
    setActiveQuizSet(null);
    setActiveQuizModuleId(moduleId);
  };

  const handleSelectExercise = (moduleId: string, name: string) => {
    choose(gradeKey(moduleId, "exercise", name));
    setActiveQuizModuleId(null);
    setActiveQuizSet(null);
    setActiveExercise({moduleId, name});
  };

  const handleSelectQuizSet = (moduleId: string, name: string) => {
    choose(gradeKey(moduleId, "quiz", name));
    setActiveQuizModuleId(null);
    setActiveExercise(null);
    setActiveQuizSet({moduleId, name});
  };

  const handleOpenModule = async (moduleId: string) => {
    try {
      // Resolves once the course content has been fetched again, so the module's lessons are there to show.
      await openModule.mutateAsync(moduleId);
    } catch (error) {
      showError(extractApiError(error, "Couldn't open this module. Please try again."));
      return;
    }
    const fresh = queryClient.getQueryData<CourseContentResult>(["courses", courseId, "content"]);
    const opened = fresh && groupContentRows(fresh.rows).find((m) => m.id === moduleId);
    if (opened && !opened.locked && opened.lessons[0]) handleSelectLesson(opened.lessons[0]);
  };

  // Finishing a lesson is the server's to record and count: the tick appears at once, and is taken
  // back if the server refuses.
  const markComplete = useCallback(
    (lessonId: string) => {
      if (completedLessonIds.has(lessonId)) return;
      setFinishedHere((prev) => new Set(prev).add(lessonId));
      completeLecture.mutate(
        {courseId, lectureId: lessonId},
        {
          onSuccess: (result) =>
            setFinishedHere((prev) => new Set([...prev, ...result.completed_lecture_ids])),
          onError: (error) => {
            setFinishedHere((prev) => {
              const next = new Set(prev);
              next.delete(lessonId);
              return next;
            });
            showError(extractApiError(error, "Couldn't save your progress. Please try again."));
          },
        },
      );
    },
    [completedLessonIds, completeLecture, courseId],
  );

  const handleLessonEnded = () => {
    if (!activeLesson) return;
    markComplete(activeLesson.id);
    const next = afterLesson(modules, activeLesson.id);
    if (next?.kind === "lesson") handleSelectLesson(next.lesson);
    else if (next?.kind === "quiz") handleSelectQuiz(next.moduleId);
  };

  const handleBrainySend = async (message: string): Promise<string> => {
    const result = await sendChatMessage(message, {
      context: {course_id: courseId, course_title: title, lesson_title: activeLesson?.title},
    });
    return chatReplyText(result);
  };

  useEffect(() => {
    // On a wide screen those two tabs do not exist (they live in the side panel), so leave them.
    if (measured && !isMobile && (activeTab === "content" || activeTab === "ai")) handleTabChange("tab", "overview");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile, measured]);

  const kind = activeLesson ? lessonKind(activeLesson) : null;

  return (
    <section className="flex flex-col">
      <nav className="flex items-center gap-1 text-sm py-8 px-4">
        <Link href="/learnings" className="text-subtle hover:underline">
          Course
        </Link>
        <span className="text-subtle">/</span>
        <span className="text-subtle cursor-default text-nowrap truncate">{title}</span>
      </nav>

      <DailyLimitBanner limit={dailyLimit} modules={modules} />

      <BookingSection purpose="course" targetId={courseId} />

      <div
        className={`grid grid-cols-1 ${isSidePanelOpen ? "lg:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_20rem]" : "lg:grid-cols-[minmax(0,1fr)_2rem]"} gap-6 transition-[grid-template-columns] duration-400 ease-in-out`}
      >
        <motion.div layout transition={{type: "spring", stiffness: 120, damping: 20}} className="min-w-0 pb-8">
          {!activeQuizModuleId && !activeExercise && !activeQuizSet && activeLesson && !activeLesson.locked && (
            <div className="mb-3 px-1">
              <p className="text-lg font-semibold">{activeLesson.title}</p>
              {!!activeLesson.duration && (
                <p className="text-sm text-muted">{formatDuration(activeLesson.duration)}</p>
              )}
            </div>
          )}
          <div className="w-full min-w-0 overflow-hidden">
            {activeQuizSet && gradeToShow(activeQuizSet.moduleId, "quiz", activeQuizSet.name) ? (
              <QuizGradesCard
                title={testLabel(activeQuizSet.name)}
                grade={gradeToShow(activeQuizSet.moduleId, "quiz", activeQuizSet.name)!}
                onRetake={() => setPlayingKey(gradeKey(activeQuizSet.moduleId, "quiz", activeQuizSet.name))}
              />
            ) : activeExercise && gradeToShow(activeExercise.moduleId, "exercise", activeExercise.name) ? (
              <QuizGradesCard
                title={smartZoneLabel(activeExercise.name)}
                grade={gradeToShow(activeExercise.moduleId, "exercise", activeExercise.name)!}
                onRetake={() => setPlayingKey(gradeKey(activeExercise.moduleId, "exercise", activeExercise.name))}
              />
            ) : activeQuizModuleId && gradeToShow(activeQuizModuleId, "practice", "") ? (
              <QuizGradesCard
                title="Practice quiz"
                grade={gradeToShow(activeQuizModuleId, "practice", "")!}
                onRetake={() => setPlayingKey(gradeKey(activeQuizModuleId, "practice", ""))}
              />
            ) : activeQuizSet ? (
              quizSetQuestions.isLoading ? (
                <div className="flex min-h-[300px] w-full items-center justify-center rounded-2xl bg-muted/10 text-sm text-muted">
                  Loading test…
                </div>
              ) : quizSetQuestions.questions.length === 0 ? (
                <div className="flex min-h-[300px] w-full items-center justify-center rounded-2xl bg-muted/10 px-8 text-center text-sm text-muted">
                  No questions in this test yet.
                </div>
              ) : (
                <CoursePractice
                  key={`quiz:${activeQuizSet.moduleId}:${activeQuizSet.name}`}
                  courseId={courseId}
                  moduleId={activeQuizSet.moduleId}
                  questions={quizSetQuestions.questions}
                  label={testLabel(activeQuizSet.name)}
                  timerMinutes={activeQuizSetInfo?.timerMinutes}
                  passingScore={activeQuizSetInfo?.passingScore}
                  showIntro
                  onDone={() => setActiveQuizSet(null)}
                />
              )
            ) : activeExercise ? (
              exerciseQuestions.isLoading ? (
                <div className="flex min-h-[300px] w-full items-center justify-center rounded-2xl bg-muted/10 text-sm text-muted">
                  Loading Smart Zone…
                </div>
              ) : exerciseQuestions.questions.length === 0 ? (
                <div className="flex min-h-[300px] w-full items-center justify-center rounded-2xl bg-muted/10 px-8 text-center text-sm text-muted">
                  No questions in this Smart Zone yet.
                </div>
              ) : (
                <CoursePractice
                  key={`${activeExercise.moduleId}:${activeExercise.name}`}
                  courseId={courseId}
                  moduleId={activeExercise.moduleId}
                  questions={exerciseQuestions.questions}
                  label={smartZoneLabel(activeExercise.name)}
                  smartZone
                  timerMinutes={activeExerciseInfo?.timerMinutes ?? null}
                  onDone={() => setActiveExercise(null)}
                />
              )
            ) : activeQuizModuleId ? (
              quizQuestions.isLoading ? (
                <div className="flex min-h-[300px] w-full items-center justify-center rounded-2xl bg-muted/10 text-sm text-muted">
                  Loading practice quiz…
                </div>
              ) : quizQuestions.questions.length === 0 ? (
                <div className="flex min-h-[300px] w-full items-center justify-center rounded-2xl bg-muted/10 px-8 text-center text-sm text-muted">
                  No practice questions for this module yet.
                </div>
              ) : (
                <CoursePractice
                  key={activeQuizModuleId}
                  courseId={courseId}
                  moduleId={activeQuizModuleId}
                  questions={quizQuestions.questions}
                  showFeedback
                  onDone={() => setActiveQuizModuleId(null)}
                />
              )
            ) : !activeLesson ? (
              <div className="flex aspect-video w-full items-center justify-center rounded-2xl bg-muted/10 text-sm text-muted">
                This course has no lessons yet.
              </div>
            ) : activeLesson.locked ? (
              <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-2xl bg-muted/10 px-8 text-center">
                <Icon icon="solar:lock-keyhole-bold" size={28} className="text-muted" />
                {limitState(dailyLimit, modules.map((m) => m.id)) === "choose" ? (
                  <>
                    <p className="text-sm font-medium">Choose today&apos;s module</p>
                    <p className="text-sm text-muted">
                      Open a module from the course content to start learning. The others unlock tomorrow.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium">Locked until tomorrow</p>
                    <p className="text-sm text-muted">
                      Come back in {timeUntil(dailyLimit.unlocks_at)} to continue learning, or sign up for a paid course to
                      learn without a daily limit.
                    </p>
                  </>
                )}
              </div>
            ) : kind === "youtube" ? (
              <iframe
                src={youTubeEmbedUrl(activeLesson.videoUrl) ?? undefined}
                className="aspect-video w-full rounded-2xl"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : kind === "pdf" ? (
              <PdfLesson src={activeLesson.videoUrl ?? ""} title={activeLesson.title} />
            ) : kind === "html" ? (
              <InteractiveLessonContent
                html={activeLesson.content ?? ""}
                lessonTitle={activeLesson.title}
                onComplete={handleLessonEnded}
                listen={{kind: "course", parentId: courseId, lectureId: activeLesson.id}}
              />
            ) : (
              <CoursePlayer
                src={activeLesson.videoUrl ?? undefined}
                poster={activeLesson.thumbnailUrl ?? coverImageUrl ?? undefined}
                onEnded={handleLessonEnded}
                onTimeUpdate={setCurrentVideoTime}
              />
            )}
          </div>

          {!activeQuizModuleId && !activeExercise && !activeQuizSet && activeLesson && !activeLesson.locked && !!activeLesson.phrases?.length && (
            <div className="mt-4">
              <PhraseList
                key={activeLesson.id}
                phrases={activeLesson.phrases}
                record={{purpose: "course", targetId: courseId, lectureId: activeLesson.id}}
              />
            </div>
          )}

          {!activeQuizModuleId && !activeExercise && !activeQuizSet && activeLesson && !activeLesson.locked && kind !== "html" && (
            <div className="mt-4 flex items-center justify-end px-1">
              <Button
                variant={completedLessonIds.has(activeLesson.id) ? "outline" : "primary"}
                width="fit"
                onClick={() => markComplete(activeLesson.id)}
                disabled={completedLessonIds.has(activeLesson.id)}
              >
                {completedLessonIds.has(activeLesson.id) ? "Completed" : "Mark as complete"}
              </Button>
            </div>
          )}

          <div className="flex min-w-0 items-center justify-between my-8">
            <div className="flex min-w-0 max-w-full items-center gap-6 p-4 max-lg:overflow-x-auto scrollbar-hide">
              {TABS.map((tab) => (
                <Button
                  key={tab}
                  variant={activeTab === tab ? "outline" : "ghost"}
                  size="sm"
                  className={`capitalize text-nowrap  ${activeTab === tab ? "font-bold text-foreground" : "text-muted"} ${
                    tab === "content" || tab === "ai" ? "lg:hidden" : ""
                  }`}
                  width="fit"
                  onClick={() => handleTabChange("tab", tab)}
                >
                  <span className="flex items-center gap-2">
                    {tab === "ai" && <BrainyMark size={18} />}
                    {tab === "ai" ? "AI Assistant" : tab === "content" ? "Course Content" : tab}
                  </span>
                </Button>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{opacity: 0, y: 10}}
              animate={{opacity: 1, y: 0}}
              exit={{opacity: 0, y: -10}}
              transition={{duration: 0.15}}
              className="px-4"
            >
              {activeTab === "content" && isMobile && (
                <CoursePlayModules
                  modules={modules}
                  completedLessonIds={completedLessonIds}
                  grades={grades}
                  activeLesson={activeLesson?.id ?? null}
                  activeQuizModuleId={activeQuizModuleId}
                  activeExercise={activeExercise}
                  activeQuizSet={activeQuizSet}
                  onSelectLesson={handleSelectLesson}
                  onSelectQuiz={handleSelectQuiz}
                  onSelectExercise={handleSelectExercise}
                  onSelectQuizSet={handleSelectQuizSet}
                  limit={dailyLimit}
                  onOpenModule={handleOpenModule}
                  openingModuleId={openModule.isPending ? openModule.variables : null}
                />
              )}
              {activeTab === "ai" && isMobile && (
                <div className="h-[75dvh] max-h-[680px] min-h-[420px] w-full">
                  <BrainyCourseSidePanel className="h-full" onSend={handleBrainySend} />
                </div>
              )}
              {activeTab === "overview" && (
                <OverviewTab
                  title={title}
                  description={description}
                  totalLessons={allLessons.length}
                  totalDurationLabel={totalDuration.formatted}
                  certificateEarnedAt={certificate?.issued_at ?? null}
                />
              )}
              {activeTab === "community" && <CommunityTab courseId={courseId} />}
              {activeTab === "notes" && (
                <NotesTab
                  courseId={courseId}
                  activeLessonId={activeLesson?.id ?? null}
                  currentTimestamp={currentVideoTime}
                />
              )}
              {activeTab === "facilitator" && (
                <FacilitatorTab courseId={courseId} currentTime={currentVideoTime} />
              )}
            </motion.div>
          </AnimatePresence>
        </motion.div>

        <AnimatePresence mode="wait">
          {!isSidePanelOpen ? (
            <motion.button
              key="open-btn"
              onClick={() => setIsSidePanelOpen(true)}
              className="max-lg:hidden p-1.5 text-subtle hover:bg-muted/10 transition-colors flex items-center gap-1.5 text-sm font-medium h-fit w-fit border rounded-full border-muted/40 cursor-pointer"
              initial={{opacity: 0, scale: 0.8}}
              animate={{opacity: 1, scale: 1}}
              exit={{opacity: 0, scale: 0.8}}
              transition={{duration: 0.2}}
            >
              <Icon icon="ri:sidebar-unfold-line" size={15} />
            </motion.button>
          ) : (
            <motion.div
              key="side-panel"
              className="w-full min-w-0 max-w-full pt-6 px-1 lg:flex flex-col rounded-xl overflow-hidden bg-background h-fit hidden"
              initial={{opacity: 0, x: 40}}
              animate={{opacity: 1, x: 0}}
              exit={{opacity: 0, x: 40}}
              transition={{type: "spring", stiffness: 300, damping: 30}}
            >
              <div className="flex gap-2 justify-between py-2">
                <div className="flex gap-2">
                  {(["course", "ai"] as const).map((tab) => (
                    <Button
                      key={tab}
                      variant={sidePanel === tab ? "outline" : "ghost"}
                      onClick={() => setSidePanel(tab)}
                      width="fit"
                      className={`text-nowrap py-1!  ${sidePanel == tab ? "" : "opacity-60"}`}
                    >
                      <p className="flex items-center gap-2">
                        {tab === "ai" && <BrainyMark size={18} />}
                        <span>{tab === "course" ? "Course content" : "AI assistant"}</span>
                      </p>
                    </Button>
                  ))}
                </div>

                <div className="flex items-center gap-1 px-2.5">
                  <button
                    type="button"
                    onClick={() => setIsSidePanelOpen(false)}
                    aria-label="Close Sidepanel"
                    className="p-1.5 rounded text-subtle hover:bg-muted/10 transition-colors"
                  >
                    <Icon icon="ri:sidebar-unfold-line" size={15} />
                  </button>
                </div>
              </div>

              {sidePanel === "course" && (
                <CoursePlayModules
                  modules={modules}
                  completedLessonIds={completedLessonIds}
                  grades={grades}
                  activeLesson={activeLesson?.id ?? null}
                  activeQuizModuleId={activeQuizModuleId}
                  activeExercise={activeExercise}
                  activeQuizSet={activeQuizSet}
                  onSelectLesson={handleSelectLesson}
                  onSelectQuiz={handleSelectQuiz}
                  onSelectExercise={handleSelectExercise}
                  onSelectQuizSet={handleSelectQuizSet}
                  limit={dailyLimit}
                  onOpenModule={handleOpenModule}
                  openingModuleId={openModule.isPending ? openModule.variables : null}
                />
              )}

              {sidePanel === "ai" && <BrainyCourseSidePanel onSend={handleBrainySend} />}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
