---
name: immersive-story-pitch
description: Design and build an immersive, scroll-driven story website with a coherent visual metaphor, meaningful motion, interactive evidence, and an optional playable pitch. Use when adapting an existing story or creating a new themed narrative experience.
---

# Immersive story pitch

Create a distinctive narrative experience, not a reskin of a space website. The
goal is to make the story, art direction, movement, interactions, and pitch
reinforce one another while remaining accessible and useful without sound.

## Start with the story

1. Inspect the target project, its existing stack, content, assets, deployment,
   and conventions. Reuse them unless the user asks for a change.
2. Identify the audience, intended action, subject, tone, factual material,
   and any required length or presentation format. Ask when a missing decision
   would materially change the experience; do not invent facts to fill gaps.
3. Choose a central metaphor that explains the actual subject, plus a visual
   motif that can change meaning as the narrative progresses. Define its
   emotional arc, palette, typography, imagery, motion, and sound together.
4. Outline the story as short acts. A useful starting arc is: cold open and
   stakes; human relevance; a surprising insight; why current approaches fall
   short; the idea; its components; evidence and feasibility; people and
   tradeoffs; a hopeful callback and specific next action. Adapt the number
   and order to the content, not to a fixed slide count.
5. Draft each act with one clear message, a concise heading, supporting
   evidence, an appropriate visual or interaction, and optional speaker notes.
   Use contrast, repetition, and a closing callback to make the idea memorable.

For example, an ocean story might use a changing tide as its motif, a depth
profile as its progress indicator, and currents or bioluminescence as motion.
Choose these only if they fit the actual story. Space imagery, medical language,
colours, figures, and the heartbeat motif are not requirements.

## Build the experience

- **Art direction:** Define a small set of design tokens for backgrounds,
  surfaces, text, semantic accents, typography, spacing, and easing. Give the
  subject its own visual identity. Use large expressive headings, readable
  body text, restrained data labels, atmospheric layers, and purposeful
  negative space. Maintain legible contrast.
- **Story layout:** Combine full-viewport hero or finale moments with shorter
  text-led and split art/text acts. Let each section breathe; do not force
  every act to be a full screen. Use artwork-only crops alongside real HTML
  text so slide text is not duplicated as an image. Give images meaningful alt
  text, and provide intrinsic dimensions and lazy loading where appropriate.
- **Progression:** Offer named section navigation and a clear current-section
  state. If the story has a meaningful indicator, let it evolve with the
  narrative and explain what it represents. A metric must not imply real
  measurement when it is illustrative. Avoid fixed overlays obscuring content
  on small screens.
- **Motion:** Use reveals, subtle depth, ambient movement, and transitions to
  direct attention and express the metaphor, not as decoration everywhere.
  Animate the motif or environment as the story changes. Respect
  `prefers-reduced-motion`, provide a static equivalent, and keep essential
  information visible if JavaScript or an animation fails. Avoid excessive
  flashing, animation, and continuous work in background tabs.
- **Opening and sound:** If a cinematic opening helps the story, provide an
  immediate skip and a silent route. Sound and narration must be opt-in,
  started by a user gesture, easy to mute or stop, and never essential to
  understanding. Show a usable fallback if audio or speech is unavailable.
- **Interactive evidence:** Include a small, relevant interaction only where
  it helps the audience understand a tradeoff or cause and effect. Give it
  labelled controls, readable values and a text alternative. Disclose
  assumptions and label hypothetical, illustrative, or simulated results.
  Never invent sources, data, or claims.
- **Close and depth:** End with a visual and verbal callback and an action that
  fits the user's goal. Add accessible supporting details, sources, limitations
  and frequently asked questions where the subject calls for them. Do not
  represent a local demonstration as a real-world action or shared counter.

## Playable pitch

When a presentation is appropriate or requested, make the story playable as
well as scrollable. Keep a single ordered source of truth for act titles,
visuals, scripts, and durations so the two views cannot drift apart.

- Provide a visible entry point and, when useful, a way to open the pitch at
  a particular act. Use complete slide visuals or accessible HTML compositions;
  include the spoken script as selectable text.
- Include play/pause, previous/next, current position, progress, close, and
  keyboard operation. Fullscreen is optional: the presentation must still work
  when it is denied or unavailable. Opening a pitch need not start playback.
- Make timing appropriate to the actual script and requested total duration.
  If narration is offered, provide available voice choices, handle missing
  browser support, and avoid advancing while speech is still playing. Pausing,
  navigation, voice changes, and closing must cancel stale timers and speech.
  Communicate errors rather than silently pretending narration succeeded.
- Manage dialog focus, restore it on close, and keep controls usable by keyboard
  and touch. Script visibility and narration must be independently controllable.

## Implementation and checks

- Work with the target project's existing framework, build, and publishing
  setup. For a new static site, consider MkDocs with a custom theme and GitHub
  Pages when they fit the user's preferences; do not require them for existing projects.
  Keep dependencies minimal and use properly licensed assets with attribution.
- Use semantic headings, landmarks, buttons, links, labels, visible focus,
  sensible reading order, and sufficiently large touch targets. Do not rely on
  colour or motion alone to convey state. Test contrast and provide nonvisual
  alternatives for charts and canvas content.
- Check desktop and mobile layouts, navigation, skip and silent entry, reduced
  motion, keyboard and screen-reader access, and no-JavaScript content. Exercise
  the pitch controls, pause/resume, slide changes, close/reopen, narration
  unavailable/error cases, and denied fullscreen where applicable.
- Run the target project's relevant build and tests. Verify asset paths work
  under its actual deployment base path. Check that visuals, data, claims,
  sources, and the requested story all agree before considering it finished.
