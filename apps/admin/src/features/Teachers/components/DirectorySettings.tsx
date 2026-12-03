import {useState} from "react";
import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {Button, showError, showSuccess} from "@mcc/ui";
import {extractApiError} from "@mcc/api";
import {
  getTeacherDirectorySettings, setTeacherDirectorySettings, type TeacherDirectorySettings,
} from "../services/teacherDirectory.service";

const key = (teacherId: string) => ["teacher-directory-settings", teacherId];

/**
 * Where this teacher stands in the list families choose from: whether they show, how many weekly students they
 * take, how many have chosen them. Admins can hide the profile (with a reason the teacher sees) or change the limit.
 */
export function DirectorySettings({teacherId}: {teacherId: string}) {
  const queryClient = useQueryClient();
  const {data, isLoading, isError} = useQuery({
    queryKey: key(teacherId),
    queryFn: () => getTeacherDirectorySettings(teacherId),
  });
  const save = useMutation({
    mutationFn: (settings: TeacherDirectorySettings) => setTeacherDirectorySettings(teacherId, settings),
    onSuccess: (profile) => queryClient.setQueryData(key(teacherId), profile),
  });

  const [hiding, setHiding] = useState(false);
  const [reason, setReason] = useState("");
  const [editingMax, setEditingMax] = useState(false);
  const [max, setMax] = useState("");

  const run = (settings: TeacherDirectorySettings, done: string, after?: () => void) =>
    save.mutate(settings, {
      onSuccess: () => {
        showSuccess(done);
        after?.();
      },
      onError: (error) => showError(extractApiError(error, "Couldn't save the change. Please try again.")),
    });

  const hidden = data?.not_listed_reason === "hidden";
  const maxNumber = Number(max);
  const maxValid = Number.isInteger(maxNumber) && maxNumber >= 1 && maxNumber <= 100;

  return (
    <div className="w-full border-t border-muted/30 mt-6 pt-4">
      <h2 className="text-sm font-semibold text-subtle mb-2">Teacher directory</h2>
      {isLoading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : isError || !data ? (
        <p className="text-xs text-red-600">Couldn&apos;t load the directory settings.</p>
      ) : (
        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                data.listed ? "bg-green-50 text-green-700" : hidden ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"
              }`}
            >
              {data.listed ? "Showing to families" : hidden ? "Hidden by an admin" : "Not shown: not approved yet"}
            </span>
            <span className="text-xs text-gray-500">
              {data.chosen_by} {data.chosen_by === 1 ? "student has" : "students have"} chosen them ·{" "}
              {data.available ? `${data.spaces_left} spaces left` : "fully booked"}
            </span>
          </div>
          {hidden && data.hidden_reason && <p className="text-xs text-gray-600">Reason given: {data.hidden_reason}</p>}

          {hidden ? (
            <Button size="sm" variant="outline" width="fit" loading={save.isPending} onClick={() => run({hidden: false}, "Profile is showing again.")}>
              Show profile
            </Button>
          ) : hiding ? (
            <div className="space-y-2">
              <label htmlFor="hide-reason" className="block text-xs font-semibold text-gray-700">
                Reason (the teacher sees this)
              </label>
              <textarea
                id="hide-reason"
                rows={2}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-violet-500"
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="danger"
                  width="fit"
                  loading={save.isPending}
                  onClick={() => run({hidden: true, hidden_reason: reason.trim()}, "Profile hidden.", () => setHiding(false))}
                >
                  Hide profile
                </Button>
                <Button size="sm" variant="ghost" width="fit" onClick={() => setHiding(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <Button size="sm" variant="outline" width="fit" onClick={() => { setReason(""); setHiding(true); }}>
              Hide from families
            </Button>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-gray-700">Most students a week:</span>
            {editingMax ? (
              <>
                <input
                  type="number"
                  min={1}
                  max={100}
                  aria-label="Most students a week"
                  value={max}
                  onChange={(e) => setMax(e.target.value)}
                  className="w-20 rounded-lg border border-gray-200 px-2 py-1 text-sm outline-none focus:border-violet-500"
                />
                <Button
                  size="xs"
                  width="fit"
                  disabled={!maxValid}
                  loading={save.isPending}
                  onClick={() => run({max_weekly_students: maxNumber}, "Weekly limit saved.", () => setEditingMax(false))}
                >
                  Save
                </Button>
                <Button size="xs" variant="ghost" width="fit" onClick={() => setEditingMax(false)}>Cancel</Button>
              </>
            ) : (
              <>
                <span className="text-sm text-gray-900">{data.max_weekly_students}</span>
                <button
                  type="button"
                  onClick={() => { setMax(String(data.max_weekly_students)); setEditingMax(true); }}
                  className="text-xs font-semibold text-violet-600 hover:text-violet-800"
                >
                  Change
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
