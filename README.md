# From Busywork to Business Value

An interactive GH-700 masterclass for business professionals, taught by **Michelle and Coda**. Join Michelle, your human instructor, and Coda, her canine co-instructor, for six acts and 36 lessons on turning everyday busywork into governed AI workflows.

Work through Alex's Monday reporting problem as a fictional teaching scenario, change the assumptions in a business-value calculator, then practise with 12 scenario questions. Bring a process from your own team to connect the lessons to your work. The field guide collects the exam objectives, reading list and instructor checklist.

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

The generated `site/` directory is the static Pages artifact for `/GH700-ExamPrep/`. It requires no application server, credentials or runtime API. Each push to `main` runs `.github/workflows/pages.yml`, which tests and builds the site, then deploys it to https://codess-aus.github.io/GH700-ExamPrep/. You can also run the workflow manually from the Actions tab.

Run `python -m unittest discover -s tests` to check lesson continuity and internal links under the Pages project path.

Lessons and navigation work without JavaScript. Theme, last-read lesson and checklist settings stay in the learner’s browser. Audio is off until enabled; animations respect reduced-motion preferences.