# ReadSpark — AI-Powered Dyslexia Learning Assistant

A full-stack local web app that detects dyslexia-related reading patterns and
provides personalised exercises. No cloud APIs required.

---

## Project Structure

```
dyslexia-assistant/
├── backend/
│   ├── app.py            ← Flask API (all AI/ML logic)
│   └── requirements.txt
└── frontend/
    ├── index.html        ← Main UI
    ├── style.css         ← Dyslexia-friendly styling
    └── script.js         ← API calls & rendering
```

---

## How to Run

### 1. Install Python dependencies

```bash
cd backend
pip install -r requirements.txt
```

### 2. Start the Flask backend

```bash
python app.py
```

You should see:
```
 * Running on http://127.0.0.1:5000
```

### 3. Open the frontend

Open `frontend/index.html` directly in your browser:

- **macOS**: `open frontend/index.html`
- **Windows**: double-click `frontend/index.html`
- **Linux**: `xdg-open frontend/index.html`

Or use VS Code's **Live Server** extension → right-click `index.html` → *Open with Live Server*.

---

## Features

| Detection              | Method                              |
|------------------------|-------------------------------------|
| b/d letter confusion   | Character-level diff (rule-based)   |
| Long word difficulty   | Word-length threshold (>6 chars)    |
| Skipped words          | `difflib.SequenceMatcher`           |
| Phonetic confusion     | Substitution rules + string ratio   |

---

## API Reference

### `POST /analyze`
```json
// Request
{ "original": "The boy had a big dog", "typed": "The doy had a big dog" }

// Response
{
  "weaknesses": ["b/d confusion"],
  "errors": [{"original": "boy", "typed": "doy", "issues": ["b/d confusion"]}],
  "skipped_words": []
}
```

### `POST /exercise`
```json
// Request
{ "weakness": "b/d confusion" }

// Response
{ "exercise": [ { "type": "letter", "instruction": "...", "items": [...] } ] }
```

---

## Notes

- All processing is local — no data leaves your machine.
- No deep learning or paid APIs used.
- Works in any modern browser (Chrome, Firefox, Edge, Safari).
