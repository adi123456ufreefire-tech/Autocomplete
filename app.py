"""Flask web application for the PrefixPulse Autocomplete Engine."""

from __future__ import annotations

import json
from pathlib import Path

from flask import Flask, jsonify, render_template, request

from engine.autocomplete import AutocompleteEngine
from engine.history_map import UserHistoryHashMap


BASE_DIR = Path(__file__).resolve().parent
WORDS_FILE = BASE_DIR / "data" / "words.json"
HISTORY_FILE = BASE_DIR / "data" / "user_history.json"


def create_app(test_config=None):
    app = Flask(__name__)
    app.config.update(SECRET_KEY="prefixpulse-local-demo")
    if test_config:
        app.config.update(test_config)

    words_path = Path(app.config.get("WORDS_FILE", WORDS_FILE))
    history_path = Path(app.config.get("HISTORY_FILE", HISTORY_FILE))

    try:
        records = json.loads(words_path.read_text(encoding="utf-8"))
        if not isinstance(records, list):
            raise ValueError("Word data must be a JSON list.")
        for record in records:
            if not isinstance(record, dict) or "word" not in record or "frequency" not in record:
                raise ValueError("Each word record needs 'word' and 'frequency'.")
            if not isinstance(record["frequency"], int) or record["frequency"] < 0:
                raise ValueError("Word frequencies must be non-negative integers.")
    except (OSError, json.JSONDecodeError, ValueError) as exc:
        raise RuntimeError(f"Could not load word data from {words_path}: {exc}") from exc

    history = UserHistoryHashMap.load(history_path)
    engine = AutocompleteEngine(records, history)

    app.extensions["autocomplete_engine"] = engine
    app.extensions["history_path"] = history_path

    @app.get("/")
    def index():
        return render_template("index.html")

    @app.get("/api/suggest")
    def suggest():
        prefix = request.args.get("prefix", "").strip()
        user_id = request.args.get("user_id", "").strip()

        if len(user_id) > 128:
            return jsonify({"error": "User ID is too long."}), 400

        if not prefix:
            return jsonify({"suggestions": [], "prefix": ""})

        if len(prefix) > 80:
            return jsonify({"error": "Prefix is too long."}), 400

        suggestions = engine.suggest(prefix, user_id, limit=5)
        return jsonify({
            "prefix": prefix,
            "suggestions": suggestions,
            "match_count": len(engine.trie.words_with_prefix(prefix))
        })

    @app.post("/api/select")
    def select():
        payload = request.get_json(silent=True) or {}
        user_id = str(payload.get("user_id", "")).strip()
        word = str(payload.get("word", "")).strip()

        if not user_id or len(user_id) > 128:
            return jsonify({"error": "A valid user ID is required."}), 400
        if not word or len(word) > 100:
            return jsonify({"error": "A valid suggestion is required."}), 400

        try:
            engine.record_selection(user_id, word)
            engine.history.save(history_path)
        except (ValueError, OSError) as exc:
            return jsonify({"error": str(exc)}), 400

        return jsonify({
            "message": "Selection saved to your recent search history.",
            "history": engine.history.get(user_id)
        })

    @app.get("/api/history")
    def get_history():
        user_id = request.args.get("user_id", "").strip()
        if len(user_id) > 128:
            return jsonify({"error": "User ID is too long."}), 400
        return jsonify({"history": engine.history.get(user_id)})

    return app


app = create_app()


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
