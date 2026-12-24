import { Suspense } from "react";
import ProfilePageClient, { ProfileSkeleton } from "@/components/profile/ProfilePageClient";

export default function ProfilePage() {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-page"><div className="mx-auto max-w-[1240px] px-4 py-24 lg:px-8"><ProfileSkeleton /></div></main>}>
      <ProfilePageClient />
    </Suspense>
  );
}
