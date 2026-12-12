# Motion catalogue (Tether staff UI)

The owner asked (Dec 2026) that these transitions be used across the staff workspaces from now on. They came from
a review of "20 high-craft transitions", filtered by the house rule: **motion says that something changed; it never
decorates.** Parts live in `components/tether-kit/motion.tsx`; keyframes in `components/tether-kit/kit.css`.

Every part:
- uses the kit curve `ease-tk` (`cubic-bezier(0.16, 1, 0.3, 1)`) and only the 100/150/250/400 ms durations;
- stands still under `prefers-reduced-motion` (`motion-reduce:animate-none`);
- never plays on the first paint of a page or tab: it animates only what changes once it is on screen
  (`useSettled()`, and the private `Moving` span that reads it once at mount);
- carries the meaning in words too: motion only draws the eye.

## Use

| # | Transition | Part | When | Values |
|---|---|---|---|---|
| 2 | Number pop-in, staggered digits | `RollNumber value=…` | A count or amount that changes because of something the reader did: tab and panel counts (`Views`, `Panel` in desk-frame), tile figures, a running total | Only changed digits move; 250 ms, rise 45 %, blur 2 px, 40 ms apart |
| 3 | Text state swap | `SwapText` | Words that name a state and change in place: a footer's "what is missing", "Paused" / "Moves on…", "Send" to "Sent" | 150 ms, rise 3 px, blur 2 px |
| 6 | Icon swap | `SwapIcon k=…` | An icon that changes with a state: pause and play, a tick appearing | 150 ms, fade and blur only (nothing scales) |
| 7 | Success check, draws itself | `DrawCheck` (`ring` for a circled tick) | Only the tick the user's own action just earned: identity matched, a medicine line decided, a check answered | 250 ms stroke draw |
| 20 | Checkbox tick draws itself | CSS in `scripts/tether-kit/mono.css` (`clip-path` transition) | Every checkbox in the mono look | 150 ms, short stroke then long; never delays the change |
| 10 | Error shake, smaller each swing | `Shake n=…` | A wrong answer the reader just gave: identity does not match, a quantity above what the batch holds. Bump `n` per attempt | 250 ms, 3 px then 3, 1.5, 1 |
| 17 | Toast leaves faster than it arrives | `ToastRegion` / `useToasts` | Every toast | In: `tk-rise` 250 ms from 6 px below. Out: `tk-out` 150 ms |
| 11 | Input clear with dissolve | `SearchBox` | Search boxes with a clear button; focus returns to the box | Old words fade and blur out in 150 ms |

**Owner rule on icon motion (December 2026): attach it only where necessary.** An icon moves only when it is the
answer to something the user just did, and only once for that action. A tick that is simply the state on arrival
(a prescription that opens "Complete", a step badge that turns done at the same moment as another tick) is a
static icon. One moving tick per action, never two at once; never on page load, on hover, or on a status that
changes by itself.

Also sanctioned before this catalogue: `UNFOLD` / `ARRIVE` / `arrive(i)` in `core.ts` (a card unfolding in place,
250 ms, parts 40 ms apart) and `EASE` (colour-only 150 ms changes).

## Do not use (decorative; DESIGN-medsync.md forbids)

3D tilt, confetti burst, gooey plus reveal, avatar group hover lift, card stack hover, shimmer text, organic
shimmer, like-button particles, "learn more" hover flourish, text reveal of a second line, skeleton loaders where
nothing loads. Nothing scales on press, nothing springs or bounces, nothing moves on high-frequency keyboard actions
(menus, the palette, row selection: craft rule I10).

## Checking a change

Playwright: `document.getAnimations().map(a => a.animationName)` right after the action. It must list the part's
keyframe after the action and be empty on first load and under `reducedMotion: 'reduce'`
(example: the scratch walk `motion.cjs` used when this was built).
