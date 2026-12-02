import { Link } from 'react-router-dom';
import {
  ArrowRight,
  GitBranch,
  MessageCircle,
  Mic,
  Radio,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { VoiceOrb } from '../components/VoiceOrb';
import { useAuth } from '../context/AuthContext';

export function LandingPage() {
  const { user } = useAuth();

  const features = [
    {
      icon: Mic,
      title: 'Voice Gateway',
      desc: 'Speak freely about a crossroads. UNWRITTEN extracts your goals, fears, facts, and constraints—and asks thoughtful follow-ups.',
    },
    {
      icon: Sparkles,
      title: 'Three Parallel Lives',
      desc: 'Explore three genuinely distinct 5-year trajectories, complete with milestones, opportunities, difficulties, and honest sacrifices.',
    },
    {
      icon: MessageCircle,
      title: 'Meet Your Future Self',
      desc: 'Converse by voice or text with the version of you living inside each timeline, grounded in their own memories and costs.',
    },
    {
      icon: GitBranch,
      title: 'Reality Branch Engine',
      desc: 'Change a pivotal decision and fork a new timeline visually—while preserving every original branch intact.',
    },
    {
      icon: Radio,
      title: 'The Echo System',
      desc: 'Listen to intimate, spoken voice messages sent back from your alternate selves, with replay and full transcripts.',
    },
    {
      icon: Scale,
      title: 'Convergence & Regret Mirror',
      desc: 'Compare shared lessons, tradeoffs, potential regrets, and unresolved questions side by side. Never prescriptive.',
    },
  ];

  return (
    <Layout>
      <section className="relative overflow-hidden py-16 sm:py-24 px-4 sm:px-6">
        <div className="mx-auto max-w-6xl grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-violet-400/30 bg-violet-500/10 text-xs text-violet-200 tracking-wide">
              <Sparkles className="h-3.5 w-3.5 text-sky-300" />
              Voice-First Alternate Life Exploration
            </div>

            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-semibold text-white leading-[1.03]">
              Meet the lives you{' '}
              <span className="bg-gradient-to-r from-violet-300 via-sky-300 to-indigo-300 bg-clip-text text-transparent">
                haven&apos;t lived.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              Before you make an irreversible turn, speak your dilemma aloud. Step inside three parallel futures, talk with the versions of you who chose differently, fork new branches, and look into the Regret Mirror.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              {user ? (
                <>
                  <Link
                    to="/explore/new"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full text-sm font-semibold bg-gradient-to-r from-violet-600 to-sky-500 text-white shadow-xl shadow-violet-600/30 hover:brightness-110 transition"
                  >
                    <Mic className="h-4 w-4" />
                    Speak a New Dilemma
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full text-sm font-medium border border-white/15 bg-white/5 text-slate-100 hover:bg-white/10 transition"
                  >
                    Open Dashboard
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to="/auth/signup"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full text-sm font-semibold bg-gradient-to-r from-violet-600 to-sky-500 text-white shadow-xl shadow-violet-600/30 hover:brightness-110 transition"
                  >
                    Begin Your Exploration
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/auth/login"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full text-sm font-medium border border-white/15 bg-white/5 text-slate-100 hover:bg-white/10 transition"
                  >
                    Sign In &amp; Continue
                  </Link>
                </>
              )}
            </div>

            <div className="flex items-center gap-3 pt-3 text-xs text-slate-400">
              <ShieldCheck className="h-4 w-4 text-sky-300 shrink-0" />
              <span>
                Hypothetical mirrors, never predictions. Known facts are always separated from assumptions, and UNWRITTEN never chooses for you.
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <div className="glass-panel rounded-3xl p-8 flex flex-col items-center text-center max-w-sm w-full relative">
              <div className="absolute -inset-px rounded-3xl bg-gradient-to-br from-violet-500/20 via-transparent to-sky-500/20 pointer-events-none" />
              <VoiceOrb mode="speaking" size={210} />
              <p className="mt-4 font-display text-2xl text-white italic">
                &ldquo;What happens if I finally leave the familiar shore?&rdquo;
              </p>
              <div className="mt-5 w-full space-y-2 text-left text-xs">
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-violet-300 font-medium">Timeline A · The Leap</span>
                  <span className="text-slate-400">5-year arc</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-sky-300 font-medium">Timeline B · Deepened Anchor</span>
                  <span className="text-slate-400">5-year arc</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-indigo-200 font-medium">Timeline C · Staged Bridge</span>
                  <span className="text-slate-400">5-year arc</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6 pb-20">
        <div className="mb-8">
          <h2 className="font-display text-3xl sm:text-4xl text-white">
            Designed for depth, agency, and clarity
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Every exploration is persistently saved across timelines, branches, voice dialogues, and reflections.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="glass-panel glass-panel-hover rounded-2xl p-6 space-y-3">
                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-violet-500/20 to-sky-500/20 border border-white/10 flex items-center justify-center">
                  <Icon className="h-5 w-5 text-sky-300" />
                </div>
                <h3 className="text-lg font-semibold text-white">{f.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </Layout>
  );
}
