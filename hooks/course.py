"""Publish the course manuscript as linked, individually addressable MkDocs pages."""

import re
from pathlib import Path

import yaml
from mkdocs.structure.files import File


ACT_HEAD = re.compile(r"^# \*\*ACT (\d+) — (.+?)\*\*$", re.M)
SLIDE_HEAD = re.compile(r"^## \*\*Slide (\d+) — (.+?)\*\*$", re.M)
APPENDIX_HEAD = re.compile(r"^# \*\*(\d+)\. (.+?)\*\*$", re.M)

ACT_CARDS = [
    ("Foundations", "Meet Alex at Northstar and find the work hiding inside a weekly report.", "spark"),
    ("The workspace", "Turn scattered requests into issues, project views and reviewable decisions.", "layers"),
    ("Delegation", "Give Copilot the context, tools and definition of done that good work needs.", "signal"),
    ("Workflow design", "Build a repeatable reporting process with triggers, limits and quality checks.", "workflow"),
    ("Human oversight", "Choose where people approve, investigate failures and verify the evidence.", "shield"),
    ("Exam readiness", "Bring the process together and rehearse the distinctions that matter.", "flag"),
]

STORY_SCENES = [
    dict(label="The seed", heading="Make room for what matters.", seconds=21,
         script="It's Monday morning. Alex has forty-seven open work items and a report to deliver. "
                "Somewhere in that tangle is a better way to work. Like a seed, it starts small: "
                "one clear question, and room for a person to decide what matters."),
    dict(label="The trail map", heading="Find the shape of the work.", seconds=18,
         script="First, find the trail. Issues capture the work; project views bring it into focus. "
                "One shared picture gives Alex a starting point, without pretending that a different "
                "view is a different truth."),
    dict(label="The roots", heading="Give an idea room to grow.", seconds=19,
         script="Now give the idea roots. An agent needs context, useful tools, and a clear definition "
                "of done. Delegation is not disappearing from the work. It is giving a capable "
                "collaborator a better place to begin."),
    dict(label="The pathway", heading="Make a good path repeatable.", seconds=19,
         script="A path appears when good steps can be repeated. Choose a trigger, gather the evidence, "
                "draft the report, and build in checks. Some steps need judgement; others are better "
                "left to predictable rules."),
    dict(label="The canopy", heading="Let trust take shape.", seconds=20,
         script="Under the canopy, trust has structure. People set boundaries, review consequential "
                "decisions, and check the evidence. A finished run is not the same thing as a good "
                "answer. Alex remains accountable for what goes out."),
    dict(label="The clearing", heading="Bring better work into the light.", seconds=21,
         script="Back in the clearing, the seed has become a practice: start with a human need, give "
                "the work shape, and keep people in the loop. Now take the next step. Explore the "
                "lessons, then put your judgement to work."),
]

# Zero-based answer, coaching feedback and a relevant lesson for each source question.
ANSWERS = [
    (1, "Project views present the same items in different ways without duplicating them.", 6),
    (2, "Required reviews enforce approval outside the model. A prompt alone cannot.", 9),
    (0, "A skill packages a reusable procedure, not just the instructions for today's task.", 29),
    (3, "An approved MCP server can expose the external tools and data the agent needs.", 29),
    (1, "A known event and fixed outcome need a deterministic rule, not AI judgement.", 24),
    (2, "Evaluator-optimiser pairs generation with evaluation and bounded revision.", 23),
    (0, "Version the workflow definition and its compiled Actions lock file together.", 28),
    (3, "Least privilege separates reading the evidence from permission to publish a report.", 32),
    (1, "Plan mode lets stakeholders review the approach before implementation.", 31),
    (2, "A completed run is not proof of quality. Check each consequential claim.", 35),
    (0, "Cancellation stops further execution. It does not undo external side effects.", 34),
    (3, "Evaluate representative tasks against quality, latency, cost and business need.", 14),
]


def sections(pattern, text):
    matches = list(pattern.finditer(text))
    for i, match in enumerate(matches):
        end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        yield int(match[1]), match[2], text[match.end():end].strip()


def clean(text):
    # Strip citation-widget remnants without removing the manuscript's real source links.
    text = re.sub(r"^\[image\]\(https://www.google.com/s2/favicons[^\n]*\n\n[^\n]+\s*$", "", text, flags=re.M)
    return text.replace("?utm_source=chatgpt.com", "").replace("&#x20;", "").strip()


def subordinate_headings(text):
    """Keep the original headings in example code, but not additional page-level h1s."""
    blocks = text.split("```")
    for i in range(0, len(blocks), 2):
        blocks[i] = re.sub(r"^#{1,3} ", "### ", blocks[i], flags=re.M)
    return "```".join(blocks)


def on_files(files, config):
    text = clean((Path(config.docs_dir) / "course-context.md").read_text(encoding="utf-8"))
    main, tail = text.split("# **2. GH-700 exam preparation exercise**", 1)
    appendix = {n: body for n, _, body in sections(APPENDIX_HEAD, "# **2. GH-700 exam preparation exercise**" + tail)}
    acts, lessons = [], []

    def page(path, title, kind, body="", **fields):
        meta = yaml.safe_dump(dict(title=title, kind=kind, **fields), allow_unicode=True)
        files.append(File.generated(config, path, content=f"---\n{meta}---\n\n{body}"))

    for number, title, act_body in sections(ACT_HEAD, main):
        start, end = map(int, re.match(r"(\d+):00–(\d+):00", act_body).groups())
        short, summary, icon = ACT_CARDS[number - 1]
        weight = re.search(r"Exam weighting: ([\d–]+%)", act_body.splitlines()[0])
        act = dict(number=number, title=title, minutes=end - start, short=short, summary=summary, icon=icon,
                   weight=weight[1] if weight else None, scene=STORY_SCENES[number - 1], lessons=[])
        for slide, label, body in sections(SLIDE_HEAD, act_body):
            path = f"lessons/{slide:02}/"
            act["lessons"].append(dict(number=slide, title=label, url=path))
            screen, script = body.split("**Speaker script:**", 1)
            notes, extra = re.match(r'^\s*"(.*?)"(?=\n\n|$)(.*)$', script, re.S).groups()
            lead = ""
            if screen.startswith("**On-screen text:**"):
                screen = screen.removeprefix("**On-screen text:**").strip()
                if slide != 36:
                    lead, _, screen = screen.partition("\n\n")
                    lead = lead.strip("*")
            fields = dict(slide=slide, act=number, lead=lead)
            if slide == 6:
                # Both views must describe the same work items, not parallel copies.
                groups = re.split(r"^(Todo|In progress|Done)$", screen, flags=re.M)
                fields["board"] = [
                    dict(status=status, items=re.findall(r"\\#(\d+)\n\n([^\n]+)", items))
                    for status, items in zip(groups[1::2], groups[2::2], strict=True)
                ]
                screen = ""
            # The template substitutes an interactive calculator for the static sample.
            if slide == 10:
                extra = re.sub(r"### \*\*Interactive teaching example.*?(?=Teach participants)", '<div class="calculator-slot"></div>\n\n', extra, flags=re.S)
            body = f"{screen}\n\n<details markdown=\"1\" class=\"notes\" open>\n<summary>Speaker notes</summary>\n\n{notes}\n\n</details>\n\n{extra.strip()}"
            lessons.append((path, label, fields, subordinate_headings(body)))
        acts.append(act)

    if [row[2]["slide"] for row in lessons] != list(range(1, 37)) or len(acts) != 6:
        raise ValueError("Expected the six acts and 36 consecutive slides in the course manuscript")
    config.extra["acts"] = acts
    for path, label, fields, body in lessons:
        page(path + "index.md", label, "lesson", body, **fields)

    exercise = appendix[2].split("Check my answers")[0]
    raw_questions = sections(re.compile(r"^\*\*(\d+)\. (.+?)\*\*$", re.M), exercise)
    questions = []
    for (number, prompt, options), (answer, feedback, slide) in zip(raw_questions, ANSWERS, strict=True):
        choices = [line for line in options.splitlines() if line.strip()]
        if number != len(questions) + 1 or len(choices) != 4:
            raise ValueError(f"Unexpected practice question format at question {number}")
        questions.append(dict(prompt=prompt, options=choices, answer=answer, feedback=feedback, slide=slide))
    config.extra["questions"] = questions

    page("index.md", "Course overview", "overview")
    page("practice/index.md", "Practice lab", "practice")
    plan, checklist = appendix[5].split("0 of 18 completed\n\nReset", 1)
    config.extra["checklist"] = [line for line in checklist.splitlines() if line.strip()]
    bites = appendix[6].split("\n\n")[1:]
    quotes = "\n".join(f"| {topic} | {quote} |" for topic, quote in zip(bites[::2], bites[1::2], strict=True))
    guide = (
        "## Skills coverage\n\n" + appendix[3][appendix[3].index("| Exam objective"):]
        + "\n\n## Further reading\n\n" + appendix[4][appendix[4].index("## **Learning Path 1"):].replace("## **Learning Path", "### **Learning Path")
        + "\n\n## Exam distinctions\n\n" + appendix[7][:appendix[7].index("## **Final instructor recommendation**")]
        + "\n\n## Soundbite cheat sheet\n\n| Topic | Takeaway |\n| --- | --- |\n" + quotes
        + "\n\n## Instructor delivery plan\n\n" + plan.split("## **Demo environment preparation**")[0]
    )
    page("guide/index.md", "Field guide", "guide", guide)
    return files
