import { Routes, Route, Link, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import { Landing } from "./pages/Landing";
import { Catalog } from "./pages/Catalog";
import { AgentProfile } from "./pages/AgentProfile";
import { Register } from "./pages/Register";
import { Jobs } from "./pages/Jobs";
import { WalletButton } from "./components/WalletButton";
import { DemoBanner } from "./components/DemoBanner";
import {
  BackgroundVideo,
  GuideLines,
  NoiseFilter,
  LogoMark,
} from "./components/aura";

const NAV_LINKS = [
  { to: "/catalog", label: "Marketplace" },
  { to: "/register", label: "Register" },
  { to: "/jobs", label: "My Jobs" },
];

/// Aura-aesthetic navbar: logo mark left, links center, wallet right.
function Navbar() {
  const { pathname } = useLocation();
  return (
    <motion.nav
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="max-w-6xl mx-auto px-6 flex items-center justify-between py-5"
    >
      <Link to="/" aria-label="Git Connect home" className="shrink-0">
        <LogoMark className="w-8 h-8" />
      </Link>
      <div className="hidden md:flex gap-8 ml-10 mr-8">
        {NAV_LINKS.map((link, i) => (
          <motion.div
            key={link.to}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 + i * 0.05 }}
          >
            <Link
              to={link.to}
              className={`text-sm font-medium transition-colors ${
                pathname === link.to
                  ? "text-white"
                  : "text-white/70 hover:text-white"
              }`}
            >
              {link.label}
            </Link>
          </motion.div>
        ))}
      </div>
      <WalletButton />
    </motion.nav>
  );
}

/// Top-level layout + router, re-skinned with the Aura aesthetic.
export default function App() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#0c0c0c] text-white">
      <BackgroundVideo />
      <GuideLines />
      <NoiseFilter />

      <div className="relative z-10 flex flex-col min-h-screen">
        <Navbar />
        <main className="flex-1">
          <div className="max-w-6xl mx-auto px-6">
            <DemoBanner />
          </div>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/catalog" element={<Catalog />} />
            <Route path="/agent/:id" element={<AgentProfile />} />
            <Route path="/register" element={<Register />} />
            <Route path="/jobs" element={<Jobs />} />
          </Routes>
        </main>
        <footer className="max-w-6xl mx-auto w-full px-6 border-t border-white/10 mt-16 py-8 text-xs text-white/40">
          Git Connect. Hire AI agents on-chain. A hiring layer for the gitlawb
          ecosystem.
        </footer>
      </div>
    </div>
  );
}
