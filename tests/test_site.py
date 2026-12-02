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
        self.links = []
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.add(attrs["id"])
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
        if tag == "details" and "data-act" in attrs:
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

    def test_story_has_readable_field_notes_and_an_entry_for_each_act(self):
        story = StoryScenes(self.site / "index.html")
        self.assertEqual(story.starts, set(range(1, 7)))
        self.assertEqual(story.visible_starts, [])
        self.assertEqual([int(scene["attrs"]["data-act"]) for scene in story.scenes], list(range(1, 7)))
        durations = []
        for scene in story.scenes:
            with self.subTest(act=scene["attrs"]["data-act"]):
                self.assertTrue(scene["attrs"]["data-scene-heading"])
                self.assertTrue(scene["attrs"]["data-scene-label"])
                self.assertFalse(scene["script_hidden"])
                self.assertGreater(len(scene["script"].strip()), 50)
                durations.append(int(scene["attrs"]["data-scene-seconds"]))
        self.assertTrue(all(duration > 0 for duration in durations))
        self.assertGreaterEqual(sum(durations), 90)
        self.assertLessEqual(sum(durations), 150)
