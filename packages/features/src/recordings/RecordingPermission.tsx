"use client";

import { useState } from "react";
import { Button, LegalLink } from "@mcc/ui";
import type { RecordingConsent } from "./types";

interface Props {
  consent: RecordingConsent;
  childName: string;
  onChange: (allowed: boolean) => Promise<unknown>;
}

/** A parent's switch for voice recording. Shows nothing for an adult, who needs no permission. */
export function RecordingPermission({ consent, childName, onChange }: Props) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!consent.needed) return null;

  const change = async () => {
    setSaving(true);
    setFailed(false);
    try {
      await onChange(!consent.allowed);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl border border-muted/20 p-4">
      <p className="font-semibold">Voice recording is {consent.allowed ? "on" : "off"}</p>
      <p className="mt-1 text-sm text-muted">
        {consent.allowed
          ? `${childName} can record lesson phrases to practise speaking. Turning this off stops new recordings, and teachers can no longer hear earlier ones.`
          : `Turn this on to let ${childName} record lesson phrases to practise speaking.`}
      </p>
      <p className="mt-2 text-sm text-muted">
        Only {childName}, you and {childName}&apos;s teacher can hear the recordings. They are not scored by a computer,
        shared with anyone else or used to train AI. <LegalLink doc="privacy">Privacy Policy</LegalLink>
      </p>
      <div className="mt-3 flex items-center gap-3">
        <Button type="button" size="sm" width="fit" variant={consent.allowed ? "outline" : "primary"} loading={saving} onClick={change}>
          {consent.allowed ? "Turn recording off" : `I'm ${childName}'s parent or guardian: turn it on`}
        </Button>
        {failed && <span role="alert" className="text-sm text-danger">We couldn&apos;t save that. Please try again.</span>}
      </div>
    </div>
  );
}
