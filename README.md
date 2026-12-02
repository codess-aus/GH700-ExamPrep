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

## Build for GitHub Pages

```sh
python -m mkdocs build --strict
```

The generated `site/` directory is the static Pages artifact for `/GH700-ExamPrep/`. It requires no application server, credentials or runtime API. The repository uses the GitHub Actions publishing source; a Pages deployment workflow must upload `site/` and deploy that artifact before the site is live.

Run `python -m unittest discover -s tests` to check lesson continuity and internal links under the Pages project path.

Lessons and navigation work without JavaScript. Theme, last-read lesson and checklist settings stay in the learner’s browser. Audio is off until enabled; animations respect reduced-motion preferences.