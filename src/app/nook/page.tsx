import type { Metadata } from "next";
import Link from "next/link";
import CopyPrompt from "./CopyPrompt";

export const metadata: Metadata = {
  title: "Nook: design your home in 3D on your Mac",
  description:
    "Nook is a free, open source Mac app for designing your home in 3D. Paste one prompt into Claude Code and it sets everything up for you.",
};

const REPO = "https://github.com/mws75/nook";

const PROMPT = `Please set up Nook, a free Mac app for designing my home in 3D. Clone ${REPO} into ~/nook, then read SETUP.md in that folder and follow it step by step. Check the requirements first and tell me in plain words if anything is missing. When it is installed, open the app and show me how to use "Make from photos with Claude".`;

const FEATURES = [
  {
    title: "Draw your real floor plan",
    text: "Trace a picture of your plan or draw the rooms yourself. Everything is to scale, down to the half inch.",
    tint: "bg-primary/30",
  },
  {
    title: "Furnish it like a game",
    text: "Pick furniture from the catalog, drop it in, then drag, turn and recolor it in 3D until the room feels right.",
    tint: "bg-secondary/60",
  },
  {
    title: "Make your own furniture from photos",
    text: "Show Claude a photo of your actual couch or lamp, give its size, and it builds a 3D copy you can place.",
    tint: "bg-accent/30",
  },
];

const NEEDS = [
  {
    name: "A Mac with Apple Silicon",
    detail: "Any M1 or newer, running macOS 26.",
  },
  {
    name: "Xcode",
    detail: "Free from the App Store. Nook is built on your own Mac, and Xcode is what builds it.",
  },
  {
    name: "Claude Code",
    detail: "Signed in with your Claude plan. It does the setup, and later it makes furniture from your photos.",
  },
  {
    name: "Blender (optional)",
    detail: "Free. Adds a more detailed way to make furniture, and lets you fix a piece by hand. Claude will offer to install it.",
  },
];

function Step({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex gap-4 sm:gap-5">
      <div className="shrink-0 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-primary border border-border flex items-center justify-center font-extrabold text-text text-lg sm:text-xl">
        {number}
      </div>
      <div className="min-w-0 flex-1 pt-1">
        <h3 className="text-lg sm:text-xl font-bold text-text mb-1.5">{title}</h3>
        <div className="text-text-secondary text-base leading-relaxed space-y-3">
          {children}
        </div>
      </div>
    </li>
  );
}

export default function NookPage() {
  return (
    <div className="min-h-screen bg-background overflow-x-hidden">
      {/* Top bar */}
      <header className="max-w-5xl mx-auto px-5 pt-6 flex items-center justify-between">
        <Link href="/" className="font-extrabold text-text text-lg">
          Let Em Cook.
        </Link>
        <Link
          href="/explore_recipes"
          className="bg-surface hover:bg-muted border border-border rounded-xl px-4 py-2 text-sm font-bold text-text transition-all"
        >
          Explore recipes
        </Link>
      </header>

      {/* Hero */}
      <section className="relative px-5 pt-14 pb-12 sm:pt-20 sm:pb-16">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-20 -right-20 w-72 h-72 bg-primary/10 rounded-full blur-3xl" />
          <div className="absolute top-1/2 -left-16 w-56 h-56 bg-secondary/15 rounded-full blur-3xl" />
        </div>
        <div className="relative z-10 text-center max-w-3xl mx-auto">
          <p className="text-xl sm:text-2xl font-bold text-text mb-2 tracking-tight">
            A side dish from the Let Em Cook kitchen.
          </p>
          <h1 className="text-5xl sm:text-7xl font-extrabold text-text leading-[1.1] mb-5 tracking-tight">
            <span className="relative inline-block">
              <span className="relative z-10">Nook.</span>
              <span className="absolute bottom-1 left-0 w-full h-3 sm:h-4 bg-primary/25 -z-0 rounded-sm" />
            </span>
          </h1>
          <p className="text-lg sm:text-xl text-text-secondary max-w-xl mx-auto mb-8 leading-relaxed">
            Design your real home in 3D on your Mac. Draw your floor plan, move
            furniture around like a game, and see what fits before you lift a
            single couch. Free and open source.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a
              href="#setup"
              className="bg-accent hover:bg-accent/85 border border-accent/80 text-white rounded-2xl px-8 py-3.5 text-lg font-bold transition-all duration-200"
            >
              Set it up in 5 steps
            </a>
            <a
              href={REPO}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-surface hover:bg-muted border border-border text-text rounded-2xl px-8 py-3.5 text-lg font-bold transition-all duration-200"
            >
              See the code on GitHub
            </a>
          </div>
        </div>
      </section>

      {/* Screenshot */}
      <section className="px-5 pb-12 sm:pb-16">
        <figure className="max-w-5xl mx-auto">
          <img
            src="/nook-sample-apartment.jpg"
            alt="Nook showing a furnished one-bedroom apartment in 3D, with the furniture catalog on the left"
            width={2000}
            height={1149}
            className="w-full h-auto rounded-3xl border border-border bg-surface"
          />
          <figcaption className="text-center text-sm text-text-secondary mt-3">
            The sample apartment that comes with Nook. Everything in it can be moved, swapped and recolored.
          </figcaption>
        </figure>
      </section>

      {/* What it does */}
      <section className="px-5 pb-12 sm:pb-16">
        <div className="max-w-5xl mx-auto grid gap-4 sm:grid-cols-3">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="border border-border rounded-3xl bg-surface p-5 sm:p-6"
            >
              <div className={`w-10 h-2.5 rounded-full mb-4 ${f.tint}`} />
              <h2 className="text-lg font-bold text-text mb-2">{f.title}</h2>
              <p className="text-text-secondary leading-relaxed">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Setup steps */}
      <section id="setup" className="px-5 py-12 sm:py-16 scroll-mt-4">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-text mb-3">
              How to get it on your Mac
            </h2>
            <p className="text-text-secondary text-base sm:text-lg">
              You do not need to know how to code. Claude does the typing. It
              takes about ten minutes, most of it waiting.
            </p>
          </div>

          <ol className="border border-border rounded-3xl bg-surface px-5 py-7 sm:px-9 sm:py-9 space-y-9">
            <Step number={1} title="Install Xcode from the App Store">
              <p>
                Open the App Store, search for Xcode and install it. It is free
                and large, so start it first. When it finishes, open Xcode once
                and agree to what it asks, then you can close it.
              </p>
              <p>Already have Xcode? Skip to step 2.</p>
            </Step>

            <Step number={2} title="Open Claude Code">
              <p>
                Open the Terminal app, type <Code>claude</Code> and press
                Return. If you use the Claude desktop app, open its Code tab
                instead. Either one works.
              </p>
              <p>
                New to Claude Code? Get it at{" "}
                <a
                  href="https://claude.com/claude-code"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-text underline decoration-primary decoration-2 underline-offset-2"
                >
                  claude.com/claude-code
                </a>{" "}
                and sign in first.
              </p>
            </Step>

            <Step number={3} title="Paste in this prompt">
              <p>Copy the prompt below, paste it into Claude Code and press Return.</p>
              <CopyPrompt text={PROMPT} />
            </Step>

            <Step number={4} title="Say yes when Claude asks">
              <p>
                Claude checks your Mac, downloads Nook and builds it. Along the
                way it asks permission to run commands, and whether to put Nook
                in your Applications folder. It will also offer to install
                Blender, which is optional.
              </p>
              <p>
                If something is missing, Claude tells you what it is and how to
                fix it.
              </p>
            </Step>

            <Step number={5} title="Start designing">
              <p>
                Nook opens by itself. Choose <strong className="text-text">Explore a sample</strong>{" "}
                to play with a furnished apartment, or start a new project and
                draw your own rooms.
              </p>
              <p>
                To make your own furniture, go to{" "}
                <strong className="text-text">Design</strong>, choose{" "}
                <strong className="text-text">Add your own</strong>, then{" "}
                <strong className="text-text">Make from photos with Claude</strong>.
                The setup connects this to your Claude Code for you.
              </p>
            </Step>
          </ol>
        </div>
      </section>

      {/* What you need */}
      <section className="px-5 py-12 sm:py-16">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-text mb-5 text-center">
            What you need
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {NEEDS.map((n) => (
              <div
                key={n.name}
                className="border border-border rounded-2xl bg-surface px-5 py-4"
              >
                <p className="font-bold text-text mb-1">{n.name}</p>
                <p className="text-text-secondary text-sm leading-relaxed">
                  {n.detail}
                </p>
              </div>
            ))}
          </div>
          <p className="text-text-secondary text-sm leading-relaxed mt-5 text-center max-w-xl mx-auto">
            Your floor plans and projects stay on your Mac. Photos you use to
            make furniture go to Claude, the same as attaching them in a chat,
            and count toward your normal Claude usage.
          </p>
        </div>
      </section>

      {/* Recipes call to action */}
      <section className="px-5 py-16 sm:py-24">
        <div className="max-w-2xl mx-auto text-center border border-border rounded-3xl bg-surface px-6 py-10 sm:px-10 sm:py-14">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-text mb-3">
            Kitchen sorted. Now, what is for dinner?
          </h2>
          <p className="text-text-secondary text-base sm:text-lg mb-7 max-w-md mx-auto leading-relaxed">
            Let Em Cook is where the recipes live. Browse what other home cooks
            are making, no account needed.
          </p>
          <Link
            href="/explore_recipes"
            className="inline-block bg-accent hover:bg-accent/85 border border-accent/80 text-white rounded-2xl px-10 py-4 text-xl font-bold transition-all duration-200"
          >
            Explore the recipes
          </Link>
        </div>
      </section>

      <footer className="border-t border-border px-5 py-8 text-center">
        <p className="text-text-secondary text-sm">
          © {new Date().getFullYear()} Let Em Cook. Nook is open source under the MIT license.{" "}
          <a
            href={REPO}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2"
          >
            GitHub
          </a>
        </p>
      </footer>
    </div>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-sm text-text">
      {children}
    </code>
  );
}
