# From Busywork to Business Value

An interactive GH-700 masterclass for business professionals. Follow Alex at Northstar through six acts and 36 lessons, change the assumptions in a business-value calculator, then practise with 12 scenario questions. The field guide collects the exam objectives, reading list and instructor checklist.

## Run locally

Use Python 3.10 or later:

```sh
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m mkdocs serve
```

Open the local address printed by MkDocs. Edit `docs/course-context.md` to change the curriculum. The build hook in `hooks/course.py` generates the lesson, practice and reference pages from that manuscript; the theme and browser interactions live in `theme/` and `docs/assets/`.

The overview also includes an optional, roughly two-minute guided story. Its six field notes and timings are in `hooks/course.py`, and its woodland illustration is in `theme/forest.html`. Each act can be read independently or used as a starting point for the story.

## Build for GitHub Pages

```sh
python -m mkdocs build --strict
```

The generated `site/` directory is the static Pages artifact for `/GH700-ExamPrep/`. It requires no application server, credentials or runtime API. Each push to `main` runs `.github/workflows/pages.yml`, which tests and builds the site, then deploys it to https://codess-aus.github.io/GH700-ExamPrep/. You can also run the workflow manually from the Actions tab.

Run `python -m unittest discover -s tests` to check lesson continuity and internal links under the Pages project path.

Lessons, navigation and field-note transcripts work without JavaScript. Theme, motion, sound, voice choice, last-read lesson and checklist settings stay in the learner’s browser. The story has play/pause, chapter, transcript and voice controls. Sound and narration are independently opt-in; narration uses device-provided voices and may be unavailable. Ambient motion can be paused and respects reduced-motion preferences.