# From Busywork to Business Value

An interactive GH-700 masterclass for business professionals, taught by **Michelle and Coda**. Join Michelle, your human instructor, and Coda, her canine co-instructor, for six acts and 36 lessons on turning everyday busywork into governed AI workflows.

Work through Alex's Monday reporting problem as a fictional teaching scenario, change the assumptions in a business-value calculator, then practise with 12 scenario questions. Bring a process from your own team to connect the lessons to your work. The field guide collects the exam objectives, reading list and instructor checklist.

## The cinematic course introduction

The overview follows six scenes through an original, layered SVG woodland. A seed grows into a branching workflow and a canopy, connecting the visual story to the course's central idea: delegate the work, not the accountability. Chapter navigation, transcripts and lesson links work without JavaScript.

**Play the course trailer** opens a directed introduction using those same six scenes. It includes pause, previous/next, progress, keyboard navigation and a visible transcript. Silent scene durations follow the script length; narrated scenes wait for speech to finish. Closing restores focus, and leaving the tab pauses playback. The full 90-minute class remains in the 36 lessons.

Forest audio and device narration are separately opt-in. The soundscape is synthesised locally, with quieter ambience under narration. Browser speech is a selectable fallback, not a recording or imitation of Michelle; voice availability and quality depend on the device. Pause resumes from the last word reported by the speech engine, or the start of the passage if word boundaries are unavailable. No external audio service, artwork downloads or additional runtime packages are required.

Use **Pause motion** to stop environmental animation. Reduced-motion preferences start with a composed static woodland; page content and transcripts remain readable if scripting, audio or speech is unavailable. The visual overview stays in its art-directed woodland palette; the lesson reader retains the light/dark preference.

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

Lessons and navigation work without JavaScript. Theme, last-read lesson and checklist settings stay in the learner’s browser. Audio is off until enabled; animations respect reduced-motion preferences. The cinematic overview uses `theme/woodland.html`, `docs/assets/cinema.css` and `docs/assets/cinema.js`; its shared scene scripts are in `hooks/course.py`.
