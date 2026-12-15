import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Hero from "@/components/landing/Hero";
import Features from "@/components/landing/Features";
import HowItWorks from "@/components/landing/HowItWorks";
import Guidelines from "@/components/landing/Guidelines";
import Creator from "@/components/landing/Creator";
import Pricing from "@/components/landing/Pricing";

// পুরো landing page স্থির (static)। শুধু লগইন অবস্থা অনুযায়ী Navbar ও Hero-র বাটন বদলায়।
export default function LandingContent({ isLoggedIn }: { isLoggedIn: boolean }) {
  return (
    <>
      <Navbar isLoggedIn={isLoggedIn} />
      <main>
        <Hero isLoggedIn={isLoggedIn} />
        <Features />
        <HowItWorks />
        <Guidelines />
        <Creator />
        <Pricing />
      </main>
      <Footer />
    </>
  );
}
