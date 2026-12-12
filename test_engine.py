"""Unit tests for the trie, heap, history hash map and autocomplete engine."""

import json
import tempfile
import unittest
from pathlib import Path

from engine.autocomplete import AutocompleteEngine
from engine.history_map import UserHistoryHashMap
from engine.max_heap import MaxHeap
from engine.trie import Trie


class TrieTests(unittest.TestCase):
    def test_prefix_retrieval_and_frequency(self):
        trie = Trie()
        trie.insert("program", 10)
        trie.insert("programming", 20)
        trie.insert("project", 5)
        self.assertEqual(
            trie.words_with_prefix("prog"),
            [("program", 10), ("programming", 20)]
        )
        self.assertTrue(trie.contains("PROGRAM"))
        self.assertFalse(trie.contains("pro"))


class HeapTests(unittest.TestCase):
    def test_top_k_order(self):
        heap = MaxHeap([
            {"word": "alpha", "frequency": 10, "score": 10},
            {"word": "beta", "frequency": 30, "score": 30},
            {"word": "gamma", "frequency": 20, "score": 20},
        ])
        self.assertEqual([item["word"] for item in heap.top_k(2)], ["beta", "gamma"])


class HistoryHashMapTests(unittest.TestCase):
    def test_collision_and_recent_history(self):
        table = UserHistoryHashMap(capacity=1, max_history=2)
        table.record("user-a", "python")
        table.record("user-b", "programming")
        table.record("user-a", "project")
        table.record("user-a", "python")
        self.assertEqual(table.get("user-a"), ["python", "project"])
        self.assertEqual(table.get("user-b"), ["programming"])
        self.assertEqual(table.count("user-a", "python"), 1)

    def test_history_persistence(self):
        table = UserHistoryHashMap()
        table.record("user-1", "python")
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "history.json"
            table.save(path)
            restored = UserHistoryHashMap.load(path)
            self.assertEqual(restored.get("user-1"), ["python"])


class AutocompleteTests(unittest.TestCase):
    def setUp(self):
        records = [
            {"word": "python", "frequency": 100},
            {"word": "pycharm", "frequency": 60},
            {"word": "pyramid", "frequency": 40},
            {"word": "pytest", "frequency": 30},
            {"word": "pytorch", "frequency": 20},
            {"word": "pythonic", "frequency": 10},
        ]
        self.history = UserHistoryHashMap()
        self.engine = AutocompleteEngine(records, self.history)

    def test_returns_max_five_by_frequency(self):
        results = self.engine.suggest("py", "user-x")
        self.assertEqual(len(results), 5)
        self.assertEqual(results[0]["word"], "python")
        self.assertEqual(results[1]["word"], "pycharm")

    def test_personalization_boost(self):
        self.engine.record_selection("user-x", "pytorch")
        results = self.engine.suggest("py", "user-x")
        self.assertEqual(results[0]["word"], "pytorch")
        self.assertTrue(results[0]["personalized"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
