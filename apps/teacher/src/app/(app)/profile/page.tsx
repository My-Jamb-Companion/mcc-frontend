import {PublicProfileForm} from "@/src/features/publicProfile/PublicProfileForm";

export const metadata = {
  title: "Public profile",
};

export default function PublicProfilePage() {
  return (
    <div>
      <h1 className="mb-1 text-xl font-semibold">Public profile</h1>
      <p className="mb-6 text-sm text-muted">
        This is what families and students see when they choose a teacher for live sessions.
      </p>
      <PublicProfileForm />
    </div>
  );
}
