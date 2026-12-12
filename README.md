# PrefixPulse Autocomplete Engine

A small web application demonstrating the assignment requirements using a Trie, a custom Max-Heap, and a hash table for user-specific recent search history.

## Features

- **Trie:** inserts words with frequency counts and finds every word matching a prefix.
- **Max-Heap:** ranks matching words and returns at most the top five suggestions.
- **Personalization:** a separate-chaining hash table maps browser user IDs to recent selections. Histories are saved in `data/user_history.json`.
- **Instant web interface:** each input change requests suggestions from the Flask backend. The UI supports mouse selection and arrow/Enter keyboard navigation.
- **Ranking:** suggestions are ordered by `frequency + 100 × recent_selection_count`; global frequency remains visible in the UI. Without personal history, ranking is strictly by frequency.

## Project structure

```text
PrefixPulseAutocomplete/
├── app.py
├── requirements.txt
├── README.md
├── engine/
│   ├── __init__.py
│   ├── trie.py
│   ├── max_heap.py
│   ├── history_map.py
│   └── autocomplete.py
├── data/
│   └── words.json
├── templates/
│   └── index.html
├── static/
│   ├── style.css
│   └── app.js
└── tests/
    └── test_engine.py
```

## Run on Windows (VS Code)

1. Extract the ZIP file.
2. Open the `PrefixPulseAutocomplete` folder in VS Code.
3. Open **Terminal → New Terminal**.
4. Create a virtual environment (recommended):

   ```powershell
   python -m venv .venv
   .venv\Scripts\Activate.ps1
   ```

5. Install Flask:

   ```powershell
   python -m pip install -r requirements.txt
   ```

6. Start the website:

   ```powershell
   python app.py
   ```

7. Open `http://127.0.0.1:5000` in your browser.

If PowerShell blocks virtual-environment activation, you can skip activation and run `python -m pip install -r requirements.txt` followed by `python app.py`.

## Run tests

From the project root, run:

```powershell
python -m unittest discover -s tests -v
```

## How the algorithms work

### Trie prefix search

The search follows the prefix characters from the root. If the prefix node exists, it traverses that node's subtree and collects matching words. Its traversal cost is proportional to the prefix length plus the matching subtree size.

### Max-Heap ranking

A max-heap is built from the prefix matches. Repeatedly removing its root returns highest-ranked entries. Building the heap is linear in the number of matches; retrieving `k` suggestions takes `O(k log m)` after heap construction, where `m` is the number of prefix matches.

### User history hash table

The custom hash table uses a deterministic polynomial string hash and separate chaining to handle collisions. Each browser creates a random user ID stored in local storage. Selected suggestions are kept in that user's recent history and persisted locally by the Flask application.

## Data

`data/words.json` contains sample words and illustrative frequency counts. Add more records using this format:

```json
{"word": "example word", "frequency": 123}
```

The frequency values are sample data for demonstrating ranking; they are not live search statistics.
