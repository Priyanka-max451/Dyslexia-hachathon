from flask import Flask, request, jsonify
from flask_cors import CORS
import difflib
import re

app = Flask(__name__)
CORS(app)

# ─── Helpers ────────────────────────────────────────────────────────────────

def tokenize(text):
    """Split text into lowercase words, stripping punctuation."""
    return re.findall(r"[a-zA-Z']+", text.lower())


def bd_confusion(original_word, typed_word):
    """Return True if the typed word differs only by b↔d swaps."""
    if len(original_word) != len(typed_word):
        return False
    swaps = sum(
        1 for o, t in zip(original_word, typed_word)
        if o != t and {o, t} == {'b', 'd'}
    )
    mismatches = sum(1 for o, t in zip(original_word, typed_word) if o != t)
    return swaps > 0 and swaps == mismatches


def phonetic_similar(original_word, typed_word):
    """
    Lightweight phonetic confusion detection using rule-based substitutions
    and difflib similarity. Covers ph↔f, c↔k, ck↔k, etc.
    """
    substitutions = [
        ('ph', 'f'), ('ck', 'k'), ('c', 'k'), ('gh', ''), ('kn', 'n'),
        ('wr', 'r'), ('mb', 'm'), ('wh', 'w'),
    ]

    def normalize(word):
        w = word.lower()
        for a, b in substitutions:
            w = w.replace(a, b)
        return w

    if normalize(original_word) == normalize(typed_word):
        return True

    ratio = difflib.SequenceMatcher(None, original_word, typed_word).ratio()
    return ratio >= 0.75 and original_word != typed_word


def detect_error_type(original_word, typed_word):
    """
    Detect specific error type: missing letters, extra letters, etc.
    """
    if len(typed_word) < len(original_word):
        return "missing letters"
    elif len(typed_word) > len(original_word):
        return "extra letters"
    else:
        return "letter substitution"


def analyze_pair(original_word, typed_word):
    """
    Given one original word and the closest typed match,
    return a list of error tags.
    """
    errors = []
    if original_word == typed_word:
        return errors

    if bd_confusion(original_word, typed_word):
        errors.append("b/d confusion")
    elif phonetic_similar(original_word, typed_word):
        errors.append("phonetic confusion")
    elif len(original_word) > 6 and original_word != typed_word:
        errors.append("long word difficulty")
    else:
        errors.append("spelling error")

    return errors


# ─── Routes ─────────────────────────────────────────────────────────────────

@app.route("/analyze", methods=["POST"])
def analyze():
    data = request.get_json()
    original_text = data.get("original", "")
    typed_text = data.get("typed", "")

    original_words = tokenize(original_text)
    typed_words = tokenize(typed_text)

    # Detect skipped words via sequence matcher
    matcher = difflib.SequenceMatcher(None, original_words, typed_words)
    skipped_words = []
    errors = []
    weaknesses_set = set()

    typed_index = 0
    typed_used = list(typed_words)

    # Walk through original words and find best match in typed
    for orig in original_words:
        if not typed_used:
            skipped_words.append(orig)
            continue

        # Find closest match among remaining typed words
        close = difflib.get_close_matches(orig, typed_used, n=1, cutoff=0.5)
        if close:
            matched = close[0]
            typed_used.remove(matched)
            tags = analyze_pair(orig, matched)
            if tags:
                errors.append({"original": orig, "typed": matched, "issues": tags})
                weaknesses_set.update(tags)
        else:
            skipped_words.append(orig)

    # Add skipped words as weakness signal
    if skipped_words:
        weaknesses_set.add("skipping words")

    # Calculate accuracy
    total_words = len(original_words)
    error_count = len(errors) + len(skipped_words)
    accuracy = ((total_words - error_count) / total_words * 100) if total_words > 0 else 100.0
    accuracy = round(accuracy, 1)

    return jsonify({
        "weaknesses": list(weaknesses_set),
        "errors": errors,
        "skipped_words": skipped_words,
        "accuracy": accuracy,
        "total_words": total_words
    })


EXERCISES = {
    "b/d confusion": [
        {"type": "letter", "instruction": "Trace the letter 'b': remember the bat comes before the ball (b).", "items": ["b", "d", "b", "b", "d", "b"]},
        {"type": "word", "instruction": "Read aloud and write each word carefully:", "items": ["bed", "dog", "bad", "dig", "bid", "dab", "bold", "door"]},
        {"type": "sentence", "instruction": "Copy this sentence, paying attention to b and d:", "items": ["The big dog dug a bed by the door."]}
    ],
    "long word difficulty": [
        {"type": "syllable", "instruction": "Break each word into syllables and say them out loud:", "items": ["beau-ti-ful", "re-mem-ber", "to-geth-er", "chil-dren", "an-i-mal", "ex-er-cise"]},
        {"type": "word", "instruction": "Practice writing these longer words slowly:", "items": ["together", "beautiful", "remember", "elephant", "children", "outside"]},
        {"type": "tip", "instruction": "Tip: cover the word, picture it, then write it. Check each letter.", "items": []}
    ],
    "phonetic confusion": [
        {"type": "sound", "instruction": "These words sound the same but are spelled differently — read each pair:", "items": ["phone / fone", "cat / kat", "enough / enuf", "knight / night"]},
        {"type": "word", "instruction": "Write the correct spelling for each sound:", "items": ["phone (not fone)", "keep (not ceep)", "enough (not enuf)", "knife (not nife)"]},
        {"type": "sentence", "instruction": "Copy and say aloud:", "items": ["Phil felt the phone fall on the floor."]}
    ],
    "spelling error": [
        {"type": "word", "instruction": "Use 'look, cover, write, check' for each word you misspelled.", "items": []},
        {"type": "tip", "instruction": "Tip: Say the word in syllables while writing it.", "items": []}
    ],
    "skipping words": [
        {"type": "focus", "instruction": "Read one word at a time. Point to each word as you read:", "items": ["the", "boy", "had", "a", "big", "dog", "and", "a", "phone"]},
        {"type": "sentence", "instruction": "Read slowly, stopping after each word:", "items": ["The boy had a big dog and a phone"]},
        {"type": "tip", "instruction": "Tip: Use a finger or ruler to track each word from left to right.", "items": []}
    ]
}


@app.route("/exercise", methods=["POST"])
def exercise():
    data = request.get_json()
    weakness = data.get("weakness", "")
    ex = EXERCISES.get(weakness, [{"type": "info", "instruction": "Keep practising — you're doing great!", "items": []}])
    return jsonify({"exercise": ex})


if __name__ == "__main__":
    app.run(debug=True, port=5000)
