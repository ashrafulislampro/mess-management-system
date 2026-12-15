import { Suspense } from "react";
import { connection } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import LandingContent from "@/components/landing/LandingContent";

async function SessionLanding() {
  await connection();
  const session = await getServerSession(authOptions);
  return <LandingContent isLoggedIn={!!session} />;
}

// স্থির পেজ সঙ্গে সঙ্গে দেখায় (লগআউট অবস্থার রূপে); সেশন জানার পর প্রয়োজনে Dashboard বাটন বসে যায়
export default function LandingPage() {
  return (
    <Suspense fallback={<LandingContent isLoggedIn={false} />}>
      <SessionLanding />
    </Suspense>
  );
}
