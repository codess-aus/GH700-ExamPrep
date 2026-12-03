"""Check the real site artifact, including navigation below a Pages project prefix."""

import unittest
from html.parser import HTMLParser
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urljoin, urlsplit

from mkdocs.commands.build import build
from mkdocs.config import load_config


ROOT = Path(__file__).resolve().parents[1]
BASE = "https://example.test/GH700-ExamPrep/"


class References(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.ids = set()
        self.duplicate_ids = set()
        self.links = []
        self.scenes = []
        self.pitch_entries = []
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            if attrs["id"] in self.ids:
                self.duplicate_ids.add(attrs["id"])
            self.ids.add(attrs["id"])
        if "data-scene" in attrs:
            self.scenes.append(attrs["data-scene"])
        if "data-pitch-start" in attrs:
            self.pitch_entries.append(attrs["data-pitch-start"])
        if tag in {"a", "link", "use", "script"}:
            self.links.append(attrs.get("href") or attrs["src"])


class StoryScenes(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.scenes = []
        self.starts = set()
        self.visible_starts = []
        self.reading_script = False
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "section" and "data-scene" in attrs:
            self.scenes.append({"attrs": attrs, "script": "", "script_hidden": False})
        if tag == "p" and "scene-script" in attrs.get("class", "").split():
            self.reading_script = True
            self.scenes[-1]["script_hidden"] = "hidden" in attrs
        if tag == "button" and "data-pitch-start" in attrs:
            self.starts.add(int(attrs["data-pitch-start"]))
            if "hidden" not in attrs:
                self.visible_starts.append(attrs["data-pitch-start"])

    def handle_data(self, data):
        if self.reading_script:
            self.scenes[-1]["script"] += data

    def handle_endtag(self, tag):
        if tag == "p" and self.reading_script:
            self.reading_script = False


class CourseSiteTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        directory = TemporaryDirectory()
        cls.addClassCleanup(directory.cleanup)
        cls.site = Path(directory.name)
        config = load_config(config_file=str(ROOT / "mkdocs.yml"), site_dir=str(cls.site), strict=True)
        build(config)

    def test_local_references_at_project_prefix(self):
        pages = {urljoin(BASE, f"{p.parent.relative_to(self.site)}/"): References(p)
                 for p in self.site.rglob("index.html")}
        for source, page in pages.items():
            for link in page.links:
                target = urlsplit(urljoin(source, link))
                if target.netloc != "example.test":
                    continue
                with self.subTest(source=source, link=link):
                    self.assertTrue(target.path.startswith("/GH700-ExamPrep/"))
                    self.assertTrue((self.site / target.path.removeprefix("/GH700-ExamPrep/")).exists())
                    if target.fragment:
                        self.assertIn(target.fragment, pages[target._replace(fragment="").geturl()].ids)

    def test_lesson_sequence_keeps_scripts_and_examples(self):
        for n in range(1, 37):
            with self.subTest(slide=n):
                page = (self.site / f"lessons/{n:02}/index.html").read_text(encoding="utf-8")
                self.assertIn("<summary>Speaker notes</summary>", page)
                self.assertIn("Next lesson" if n < 36 else "Enter practice lab", page)
        # Headings inside the manuscript's sample agent must remain literal code.
        agent = (self.site / "lessons/19/index.html").read_text(encoding="utf-8")
        self.assertIn("\n# Role\n", agent)
        self.assertNotIn("<h1 id=\"role\"", agent)

    def test_personal_instructors_replace_academy_branding(self):
        for path in self.site.rglob("*"):
            if path.suffix not in {".html", ".js", ".css", ".svg", ".xml"}:
                continue
            content = path.read_text(encoding="utf-8")
            with self.subTest(path=path.relative_to(self.site)):
                self.assertNotRegex(content.lower(), r"northstar|academy")
                if path.suffix == ".html":
                    self.assertIn("Taught by Michelle and Coda", content)
                    self.assertIn('content="Michelle and Coda"', content)

        overview = (self.site / "index.html").read_text(encoding="utf-8")
        self.assertIn("Your instructors", overview)
        self.assertIn("your human instructor", overview)
        self.assertIn("my canine co-instructor", overview)
        self.assertIn("our fictional programme manager", overview)
        opening = (self.site / "lessons/01/index.html").read_text(encoding="utf-8")
        self.assertIn("Welcome! I'm Michelle", opening)
        self.assertIn("Coda, my canine co-instructor", opening)

    def test_story_and_trailer_share_all_six_acts(self):
        overview = References(self.site / "index.html")
        self.assertEqual(overview.scenes, [str(i) for i in range(6)])
        self.assertEqual(overview.pitch_entries, ["0"] + [str(i) for i in range(6)])
        self.assertFalse(overview.duplicate_ids)
        for i in range(1, 7):
            self.assertIn(f"scene-title-{i}", overview.ids)
            self.assertIn(f"act-{i}", overview.ids)
        self.assertTrue({
            "story-player", "pitch-title", "pitch-play", "pitch-prev", "pitch-next",
            "pitch-close", "pitch-progress", "pitch-transcript", "pitch-voice",
            "pitch-narrate", "pitch-sound", "motion", "forest-sound",
        } <= overview.ids)

    def test_cinematic_assets_do_not_load_in_the_lesson_reader(self):
        overview = (self.site / "index.html").read_text(encoding="utf-8")
        lesson = (self.site / "lessons/01/index.html").read_text(encoding="utf-8")
        for asset in ["cinema.js", "cinema.css"]:
            self.assertIn(asset, overview)
            self.assertNotIn(asset, lesson)

    def test_story_has_readable_transcripts_and_an_entry_for_each_act(self):
        story = StoryScenes(self.site / "index.html")
        self.assertEqual(story.starts, set(range(6)))
        self.assertEqual(story.visible_starts, [])
        self.assertEqual([int(scene["attrs"]["data-scene"]) for scene in story.scenes], list(range(6)))
        for scene in story.scenes:
            with self.subTest(act=scene["attrs"]["data-scene"]):
                self.assertFalse(scene["script_hidden"])
                self.assertGreater(len(scene["script"].strip()), 50)
