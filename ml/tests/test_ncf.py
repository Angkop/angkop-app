"""Run from ml/ with the venv active: python -m unittest discover tests"""

import json
import random
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import torch

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT), str(ROOT / "scripts")]

import train_ncf  # noqa: E402
from app.services import ncf_service  # noqa: E402


def event(user: str, job: str, weight: float, at: int) -> dict:
    return {"userId": user, "jobId": job, "weight": weight, "at": at}


def simulate(users: int, taste: float | None) -> tuple[list[dict], dict[str, dict[str, float]]]:
    """Users in 4 groups acting on 200 jobs out of 1,000. `taste` is how often they pick a job of
    their own group, which they save. None means what they open and save is random."""
    rng = random.Random(1)
    jobs = [f"job-{i}" for i in range(1000)]
    events: list[dict] = []
    semantic: dict[str, dict[str, float]] = {}
    for number in range(users):
        user, group = f"user-{number}", number % 4
        semantic[user] = {job: min(1.0, max(0.0, rng.gauss(0.35, 0.1))) for job in jobs}
        seen: set[str] = set()
        for step in range(20):
            own = rng.random() < (0.25 if taste is None else taste)
            job = rng.choice([j for i, j in enumerate(jobs[:200]) if (i % 4 == group) == own and j not in seen])
            seen.add(job)
            saved = own if taste is not None else rng.random() < 0.5
            events.append(event(user, job, 3 if saved else 1, step))
    return events, semantic


class CollectActivity(unittest.TestCase):
    def test_actions_on_one_job_count_once_with_the_strongest(self):
        activity = train_ncf.collect_activity([event("u", "j", 5, 2), event("u", "j", 1, 1), event("u", "j", 1, 3)])
        self.assertEqual((activity["u"]["j"].weight, activity["u"]["j"].events), (5, 3))

    def test_a_later_dismissal_wins(self):
        activity = train_ncf.collect_activity([event("u", "j", 3, 1), event("u", "j", -2, 2)])
        self.assertEqual(activity["u"]["j"].weight, -2)


class Decide(unittest.TestCase):
    def decide(self, users: int, taste: float | None) -> dict:
        events, semantic = simulate(users, taste)
        return train_ncf.decide(train_ncf.collect_activity(events), semantic)

    def test_too_little_activity_is_not_trained_on(self):
        report = self.decide(4, 0.8)
        self.assertFalse(report["publish"])
        self.assertNotIn("quality", report)

    def test_a_real_pattern_is_published(self):
        self.assertTrue(self.decide(80, 0.8)["publish"])

    def test_activity_without_a_pattern_is_not_published(self):
        report = self.decide(80, None)
        self.assertIn("quality", report)
        self.assertFalse(report["publish"])


class PublishedModel(unittest.TestCase):
    def setUp(self):
        for name, value in {"_loaded": None, "_loaded_version": None, "_next_check_at": None}.items():
            setattr(ncf_service, name, value)
        patches = [
            mock.patch.object(ncf_service, "NCF_WEIGHTS_PATH", "missing"),
            mock.patch.object(ncf_service, "fetch_published_version"),
            mock.patch.object(ncf_service, "fetch_published_model", side_effect=lambda version: self.files[version]),
        ]
        _, self.version, self.download = [patch.start() for patch in patches]
        self.addCleanup(mock.patch.stopall)
        self.files = {"1": self.model_files("ana"), "2": self.model_files("ben"), "bad": (b"x", b"{}")}

    def model_files(self, user: str) -> tuple[bytes, bytes]:
        model, users, items = train_ncf.train(train_ncf.collect_activity([event(user, "j", 5, 1)]), 1)
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "ncf.pt"
            torch.save(model.state_dict(), path)
            mapping = {"userIndex": users, "itemIndex": items, "numUsers": 1, "numItems": 1}
            mapping |= {"embeddingDim": train_ncf.EMBEDDING_DIM, "mlpLayerSizes": list(train_ncf.MLP_LAYER_SIZES)}
            return path.read_bytes(), json.dumps(mapping).encode()

    def knows(self, user: str) -> bool:
        return "j" in ncf_service.predict_known_collaborative_scores(user, ["j", "unknown"])

    def test_a_new_version_replaces_the_old_one_at_the_next_check(self):
        self.version.return_value = "1"
        self.assertTrue(self.knows("ana"))
        self.version.return_value = "2"
        self.assertTrue(self.knows("ana"), "not checked again yet")
        ncf_service._next_check_at = 0
        self.assertTrue(self.knows("ben"))
        ncf_service._next_check_at = 0
        self.knows("ben")
        self.assertEqual(self.download.call_count, 2, "an unchanged version is not downloaded again")

    def test_a_broken_version_or_an_outage_keeps_the_model_in_use(self):
        self.version.return_value = "1"
        self.assertTrue(self.knows("ana"))
        with self.assertLogs(ncf_service.logger, "WARNING"):
            ncf_service._next_check_at = 0
            self.version.return_value = "bad"
            self.assertTrue(self.knows("ana"))
            ncf_service._next_check_at = 0
            self.version.side_effect = OSError("down")
            self.assertTrue(self.knows("ana"))


if __name__ == "__main__":
    unittest.main()
