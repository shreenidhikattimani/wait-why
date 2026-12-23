# Wait, Why? — Successive Percentages

An original, board-first React + TypeScript exam tutor chapter built for **Windows Chrome** and **iPhone Safari** with warm white paper, dark ink, one deep teal accent, silent-first study, and zero paid API calls.

## Design highlights

- **Home**: Shows **Successive percentages · 15 min** with **Teach me** and **Quiz me** on first visit. When a review question is due (or during Day-4 preview), the first action becomes **Try your review question**.
- **Lesson board (`₹100 → ₹120 → ₹96`)**:
  - Real crisp HTML text and `<button>` elements for every calculation line (`₹100`, `₹120`, `₹96`) so ₹ signs, decimals, and fractions stay sharp, tappable, and keyboard-selectable.
  - Hand-drawn inline SVG reserved strictly for teal **circles, arrows, and underlines**. As sentence 3 says *"the discount uses the new price"*, a teal hand-drawn underline animates beneath **`₹120`**.
  - Original small creature with three readable states (**teaching**, **waiting**, **listening**) that quietly glances toward the active number on the board instead of bouncing continuously.
  - **Manual step** control by default (`Next step →`) so you control when each line appears during silent study, plus an optional **Auto-advance** toggle.
  - Local recording hook (`audioSrc` on each sentence and reply) with automatic fallback to `window.speechSynthesis` and silent captions.
- **Interruption layout**:
  - Tap **`₹120`** while **`₹96`** plays to stop speech and writing immediately.
  - **`You asked about this`** appears beside `₹120` and **`Paused here`** stays beside `₹96`, while the doubt panel also keeps **`Asking about ₹120`** and **`Paused at ₹96`** visible together.
  - On desktop (`> 760px`), the explanation opens **alongside the board**. On iPhone (`≤ 760px` / 390px), a **short bottom panel** slides up keeping both numbers visible above it, with **Another way** and **Continue lesson** within thumb reach.
  - Only **Continue lesson** restarts the whole `₹96` sentence once, and monotonic interaction tokens discard stale delayed replies and delayed audio even when timer cancellation fails.
- **Practice**:
  - Full-screen distraction-free layout with 2 original practice questions (`q1`, `q2`) and 3 linked fresh retries (`r_base`, `r_combined`, `r_steps`), excluding `₹100 → ₹120 → ₹96`, `₹2,400`, and `600 → 750`.
  - Answers stay hidden until submission. On a miss, asks **“What was your first step?”** before revealing the explanation, with **Confirm**, **Change**, or **Skip** tagging.
  - Schedules conceptual misses three days later with concrete copy (e.g., **“I’ll bring you a fresh one on Saturday.”**) and strict deduplication.
- **Developer tools** (footer toggle or `?dev=1`): **Preview Day 4 (+3 days)** (in-memory only, never alters real `dueAt`), **Delay next reply & audio by 5s**, live token/stale-drop telemetry, and safe reset.

## Run instructions

```bash
npm install
npm test
npm run build
npm run dev
```

## Checks that still require a real iPhone (Safari)

1. **Silent study test (390px phone, muted)**: Mute the tutor halfway through `₹100 → ₹120 → ₹96`. Confirm you can still tell what changed, which number the tutor means (teal underline under `₹120`), and tap **Next step →** or **₹120** one-handed.
2. **Keyboard-open bottom sheet check**: Tap `₹120` mid-`₹96`, tap into the **Ask about ₹120…** field so the iOS keyboard opens, and confirm `₹120` / `₹96` and thumb controls (**Another way**, **Continue lesson**) remain reachable after dismissing the keyboard.
3. **Sound-on speech unlock & cut**: With hardware Ring-Silent switch off and **Sound on**, start playback, tap **`₹120`** mid-`₹96`, and confirm speech stops immediately and restarts cleanly once on **Continue lesson**.
4. **Delayed reply test with sound on**: Arm **Developer tools → Delay next reply & audio by 5s**, tap **Another way**, press **Continue lesson** before 5s elapses, and verify zero late audio bleed-through.
5. **Safe-area insets & 3-day reopen**: Confirm nothing hides under the Dynamic Island / home indicator, preview a retry in Day-4 preview mode, and verify the real scheduled retry appears as **Try your review question** when reopened three days later.
