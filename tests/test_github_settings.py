"""Exercise the owner's setup helper against a fake GitHub API."""
import unittest
from unittest.mock import patch

from tools import configure_github as settings


class SettingsTests(unittest.TestCase):
    def setUp(self):
        self.policies = {}
        self.writes = []
        self.statuses = [{"context": "dotmint-pages-artifact", "state": "success",
                          "creator": {"login": "github-actions[bot]"}}]
        mock = patch.object(settings, "api", self.api)
        mock.start()
        self.addCleanup(mock.stop)

    def api(self, path, method="GET", data=None):
        if method != "GET":
            self.writes.append((method, path))
        if path == "/vulnerability-alerts":
            return None
        if path == "/rulesets?per_page=100":
            return list(self.policies.values())
        if path == "/commits/main/check-runs":
            return {"check_runs": [{"app": {"id": 15368}, "name": "check", "conclusion": "success"}]}
        if path == "/commits/gh-pages/statuses":
            return self.statuses
        if path == "/rulesets" and method == "POST":
            self.assertEqual(data["enforcement"], "active")
            self.assertFalse(data["bypass_actors"])
            branch = data["conditions"]["ref_name"]["include"][0].split("/")[-1]
            self.policies[branch] = dict(data, id=len(self.policies) + 1)
            return self.policies[branch]
        if path.startswith("/rules/branches/"):
            policy = self.policies[path.split("/")[-1]]
            return [dict(rule, ruleset_id=policy["id"]) for rule in policy["rules"]]
        self.fail("Unexpected GitHub request")

    def test_repeated_setup_preserves_existing_rules(self):
        settings.alerts(True)
        for apply in (True, True, False):
            for branch in ("main", "gh-pages"):
                settings.protect(branch, apply)
        self.policies["main"]["rules"].pop()
        with self.assertRaises(RuntimeError):
            settings.protect("main", True)
        self.assertEqual(self.writes, [("PUT", "/vulnerability-alerts"), ("POST", "/rulesets"),
                                       ("POST", "/rulesets")])

    def test_only_current_official_status_unlocks_setup(self):
        for change in ({"state": "failure"}, {"creator": None}, {"creator": {"login": "other"}}):
            self.statuses.insert(0, {**self.statuses[-1], **change})
            with self.assertRaises(RuntimeError):
                settings.protect("gh-pages", True)
        self.assertFalse(self.writes)
