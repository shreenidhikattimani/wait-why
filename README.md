# Wait, Why? — Quantitative Aptitude Tutor & Teaching Library

An offline-first, board-first React + TypeScript quantitative aptitude tutor for **Indian competitive exams** (SSC CGL, IBPS / Banking, UPSC CSAT, and CAT Quant), built for **Windows Chrome** and **iPhone Safari** with a crisp white board (`#FFFFFF`), ink (`#1D2433`), blue (`#2447D8`), yellow highlight (`#FFE45C`), green bookmark (`#0E8A6A`), **Kalam** handwriting for board math, **Atkinson Hyperlegible** for the interface, an original SVG corner creature with 3 color choices, mobile-first bottom action buttons, safe-area padding, reduced-motion support, and zero paid API calls.

## Ask Groq on a board

Use Node 24 or newer. From the repository root, run `npm ci` and `npm run build`. Put your Groq key in the ignored local file `.env.local` on the server:

```dotenv
GROQ_API_KEY=your_key_here
GROQ_MODEL=openai/gpt-oss-20b
```

Run `npm run tutor` and open `http://localhost:8787`. Select any chapter, open its teaching board, tap a revealed line and turn on **Ask Groq about this step**. Type a question, use the existing mic where available, or select **One hint** or **Use an analogy**. The tutor receives the question, the recent thread for that step and chapter resources. **Continue lesson** cancels the live turn. The offline reply buttons, verified quiz keys and local progress still work without Groq. Static-only hosting serves the saved explanations; live questions require the Node endpoint.

Each board also has **Try a fresh question**, with 12 numeric variants per chapter (96 total). These optional drills work offline. The existing 74-question bank still powers graded practice and scheduled retries.

For Vite development, leave the tutor server running on port 8787 in a second terminal and run `npm run dev`. The production Node process serves both the built app and its API. Its default binding is loopback. For personal hosted access from iPhone with the laptop asleep, deploy on an always-on Node host behind HTTPS, set `HOST=0.0.0.0`, `TUTOR_PASSWORD` and `GROQ_API_KEY` as server secrets, and preserve the public Host header. Sign in as `learner`. Browser progress remains device-local. Account usage is subject to your Groq plan. [Groq models](https://console.groq.com/docs/models) · [Rate limits](https://console.groq.com/docs/rate-limits)


## What’s inside

### 1. 8 Interactive Board-First Chapters
Every chapter pairs a calm tap-to-ask whiteboard (crisp HTML math + hand-drawn blue/yellow SVG circles, arrows & underlines + live animated **SVG visual-proof diagram** + toggleable **freehand drawing Scratchpad** + corner SVG creature with 3 color choices + optional browser **Mic voice input** + manual/auto-advance + monotonic stale-reply/audio guard) with a **Concept Guide**, **Worked Exam Examples**, **Verified Practice Bank**, and **Printable Revision Sheet**:

1. **Percentages & Successive Changes** — flagship `₹100 → ₹120 → ₹96` board (`8` practice + `3` Day-4 retries)
2. **Profit, Loss & Discounts** — `CP ₹1,000 → MP ₹1,400 → SP ₹1,050 → +5%` (`6` + `3` retries)
3. **Ratio, Proportion & Sharing** — `₹2,400 in 3:5 → 1 part = ₹300 → ₹900 : ₹1,500` (`6` + `3` retries)
4. **Simple & Compound Interest** — `₹10,000 @ 10%: Yr2 SI ₹12,000 vs CI ₹12,100` (`6` + `3` retries)
5. **Mixtures & Alligation** — `40L (30M+10W) + 10L Water → 50L (60% milk)` (`6` + `3` retries)
6. **Averages & Weighted Mean** — `5 friends avg ₹400 + ₹700 → ₹2,700 ÷ 6 = ₹450` (`6` + `3` retries)
7. **Time, Speed & Distance** — `120 km @ 40 (3h) + 120 km @ 60 (2h) → 48 km/h` (`6` + `3` retries)
8. **Time & Work (LCM Method)** — `A:12d, B:18d → LCM 36 → 5 u/d → 7.2d` (`6` + `3` retries)

**Total verified bank:** **74 unique questions** (`50` practice + `24` linked Day-4 spaced retries), every single one audited by exact `BigInt` rational arithmetic (`src/lib/mathCheck.ts`) — zero floating-point drift, exact 1 correct option, distinct values, step-by-step derivations, shortcut checks, and reverse checks.

### 2. Searchable Teaching Resource Library (`Library`)
- **30 Fraction ↔ Percentage ↔ Decimal conversions** (`1/1` to `1/20` + exam-gold multiples like `3/8`, `5/8`, `7/8`, `4/7`, `5/6`) with a built-in **Flash Conversion Drill**
- **32 Master Formulas & Shortcuts** (plain-English "Wait, Why?", guardrails for when NOT to use them, and quick mental examples)
- **20 Examiner Trap Field Guide cards** (wrong belief, why it fools you, counter-example, and instant fix — linked straight to mistake tags)
- **24 Worked Exam-Style Examples** (Foundation → Exam → Challenge across SSC CGL, IBPS, UPSC CSAT, and CAT with hide/reveal solution)
- **8 Mental Math & Estimation Toolkits**
- **90-Card Spaced Flashcards Deck** (Fractions, Formulas, Traps, Mental Math) with persisted **Got it / Review again** ratings
- **Offline "Paste a problem" topic matcher & saved study notes** on Home (detects chapter, extracts numbers, surfaces matching formulas & traps, saves locally)
- **8 Printable Revision Sheets** (`@media print` friendly)

### 3. Timed Mock Drills (`Drills`)
- Presets: **Quick Warm-up** (5 Qs / 5 min), **Exam Section Mock** (12 Qs / 15 min), and **CAT / CSAT Challenge** (8 Qs / 14 min)
- **Custom Drill Builder**: multi-select chapters, difficulty tier, question count (5/10/15/20), and optional timer (`Untimed` to `20 min`)
- Distraction-free runner with optional hide-timer toggle, question navigator palette, flagging, answers hidden until submission, per-chapter accuracy breakdown, and one-tap **Schedule fresh Day-4 retry** on misses

### 4. Progress Dashboard, Mistake Log & Backup (`Progress`)
- KPIs: lessons done, questions solved, unaided accuracy %, study streak (computed from real saved timestamps), due reviews, and mock drills logged
- **Chapter Mastery bars** and **Mistake-Pattern Breakdown** across all conceptual error tags
- Filterable **Attempt Log** and **JSON Export / Import** backup (100% local in `localStorage` under `wait-why:v1`, backwards-compatible with original prototype data)

### 5. Original Section 2 Guarantees (Preserved)
- Tapping `₹120` mid-`₹96` freezes speech & board immediately with `You asked about this` / `Paused here` badges, keeps both numbers visible above the bottom sheet on 390px iPhone Safari, restarts `₹96` cleanly once on **Continue lesson**, and discards stale delayed replies/audio via monotonic interaction tokens.
- Developer tools (footer toggle or `?dev=1`): **Preview Day 4 (+3 days)** (in-memory only), **Delay next reply & audio by 5s**, live token/stale-drop telemetry, and safe reset.

## Run instructions

```bash
npm install
npm test
npm run build
npm run dev
```

## Checks that still require a real iPhone (Safari)

1. **Silent study test (390px phone, muted)**: Mute mid-lesson and confirm board marks, captions, and tap-to-ask doubts stay clear one-handed.
2. **Keyboard-open bottom sheet check**: Tap `₹120` mid-`₹96`, open the ask input, and confirm thumb controls remain reachable.
3. **Sound-on speech unlock & cut**: Verify speech stops immediately on interruption and restarts once on **Continue lesson**.
4. **Delayed reply test with sound on**: Arm **Developer tools → Delay next reply & audio by 5s**, tap **Another way**, press **Continue lesson** early, and confirm zero late audio bleed-through.
5. **Safe-area insets & 3-day reopen**: Confirm nothing hides under Dynamic Island / home indicator and verify scheduled retries surface as **Try your review question** after 3 days.
