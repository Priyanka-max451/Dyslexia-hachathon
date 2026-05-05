from flask import Flask, request, jsonify, session
from flask_cors import CORS
import difflib
import re
import json
from datetime import datetime

app = Flask(__name__)
CORS(app)
app.secret_key = "dyslexia_assistant_secret_2024"

# Session-based learning tracking (no database)
session_progress = {}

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
    return a list of error tags with explanations.
    """
    errors = []
    explanation = ""
    
    if original_word == typed_word:
        return errors, ""

    # Check for b/d confusion first (most specific)
    if bd_confusion(original_word, typed_word):
        errors.append("b/d confusion")
        explanation = f"Mixed up 'b' and 'd' in '{original_word}' → '{typed_word}'"
    # Check for phonetic confusion
    elif phonetic_similar(original_word, typed_word):
        errors.append("phonetic confusion")
        explanation = f"Sound-based confusion: '{original_word}' sounds like '{typed_word}'"
    # Check for missing or extra letters
    elif len(typed_word) < len(original_word):
        errors.append("missing letters")
        explanation = f"Missing letter(s) in '{original_word}' (you wrote: '{typed_word}')"
    elif len(typed_word) > len(original_word):
        errors.append("extra letters")
        explanation = f"Extra letter(s) added to '{original_word}' (you wrote: '{typed_word}')"
    # Check for long word difficulty
    elif len(original_word) > 6:
        errors.append("long word difficulty")
        explanation = f"Struggled with longer word '{original_word}' (you wrote: '{typed_word}')"
    # Default to spelling error
    else:
        errors.append("spelling error")
        explanation = f"Spelling difference: '{original_word}' vs '{typed_word}'"

    return errors, explanation


# ─── Quiz Generation ─────────────────────────────────────────────────────────

def generate_quiz(weakness, errors_list=None):
    """Generate adaptive quiz based on detected weakness."""
    quiz = []
    
    if weakness == "b/d confusion":
        quiz = [
            {
                "id": 1,
                "question": "Which word is correct?",
                "word": "The ___ dog",
                "options": ["Big", "Dig"],
                "correct": 0,
                "explanation": "The word is 'Big' with letter 'b' (ball comes before dog)"
            },
            {
                "id": 2,
                "question": "Choose the correct spelling:",
                "word": "___ed (to lie down)",
                "options": ["Bed", "Ded"],
                "correct": 0,
                "explanation": "'Bed' is correct - 'b' comes before 'd'"
            },
            {
                "id": 3,
                "question": "What is the correct word?",
                "word": "A large ___",
                "options": ["Dog", "Bog"],
                "correct": 0,
                "explanation": "'Dog' - the letter 'd' looks different from 'b'"
            }
        ]
    
    elif weakness == "phonetic confusion":
        quiz = [
            {
                "id": 1,
                "question": "Which spelling is correct?",
                "word": "The device to call people",
                "options": ["Phone", "Fone"],
                "correct": 0,
                "explanation": "'Phone' - 'ph' sounds like 'f' but is spelled differently"
            },
            {
                "id": 2,
                "question": "How do you spell the animal?",
                "word": "A small furry animal that meows",
                "options": ["Cat", "Kat"],
                "correct": 0,
                "explanation": "'Cat' - 'c' before 'a' sounds like 'k' but is spelled with 'c'"
            },
            {
                "id": 3,
                "question": "What is the correct spelling?",
                "word": "A large bird that quacks",
                "options": ["Duck", "Duk"],
                "correct": 0,
                "explanation": "'Duck' - the 'ck' at the end sounds like 'k'"
            }
        ]
    
    elif weakness == "long word difficulty":
        quiz = [
            {
                "id": 1,
                "question": "Break this word into syllables: beautiful",
                "word": "beau-ti-ful",
                "options": ["beau-ti-ful", "beau-tif-ul"],
                "correct": 0,
                "explanation": "beau-ti-ful (3 syllables) - Say each part slowly!"
            },
            {
                "id": 2,
                "question": "How many syllables?",
                "word": "together",
                "options": ["to-geth-er (3)", "to-get-her (3)"],
                "correct": 0,
                "explanation": "to-geth-er = 3 syllables. Break long words into parts!"
            },
            {
                "id": 3,
                "question": "Spell this long word: remember",
                "word": "re-mem-ber",
                "options": ["remember", "remmeber"],
                "correct": 0,
                "explanation": "remember - re-mem-ber (3 syllables)"
            }
        ]
    
    elif weakness == "skipping words":
        quiz = [
            {
                "id": 1,
                "question": "Read carefully - how many words?",
                "word": "The boy had a dog",
                "options": ["4 words", "5 words"],
                "correct": 1,
                "explanation": "5 words: The, boy, had, a, dog - Don't skip any!"
            },
            {
                "id": 2,
                "question": "What is the third word?",
                "word": "I like to read books",
                "options": ["like", "to"],
                "correct": 1,
                "explanation": "Third word is 'to' - Count carefully: I(1), like(2), to(3)"
            },
            {
                "id": 3,
                "question": "Read all words - complete the sentence",
                "word": "She ___ ___ ___ book yesterday",
                "options": ["read the", "had a"],
                "correct": 0,
                "explanation": "She read the book yesterday - Read every word!"
            }
        ]
    
    else:  # spelling error or default
        quiz = [
            {
                "id": 1,
                "question": "Which is spelled correctly?",
                "word": "A place where students learn",
                "options": ["School", "Skool"],
                "correct": 0,
                "explanation": "'School' - Remember the 'oo' spelling!"
            },
            {
                "id": 2,
                "question": "Correct spelling?",
                "word": "An animal that barks",
                "options": ["Dog", "Dogg"],
                "correct": 0,
                "explanation": "'Dog' - Single 'g' at the end"
            },
            {
                "id": 3,
                "question": "How is it spelled?",
                "word": "The color of grass",
                "options": ["Green", "Grane"],
                "correct": 0,
                "explanation": "'Green' - 'ee' in the middle"
            }
        ]
    
    return quiz


# ─── Progress Tracking ───────────────────────────────────────────────────────

def get_or_create_session_id(req):
    """Get or create a session ID from headers."""
    session_id = req.headers.get("X-Session-ID", "default_session")
    if session_id not in session_progress:
        session_progress[session_id] = {
            "history": [],
            "total_attempts": 0,
            "avg_accuracy": 0.0
        }
    return session_id


def record_progress(session_id, accuracy, weaknesses):
    """Record analysis attempt to session progress."""
    if session_id not in session_progress:
        session_progress[session_id] = {
            "history": [],
            "total_attempts": 0,
            "avg_accuracy": 0.0
        }
    
    session_progress[session_id]["history"].append({
        "timestamp": datetime.now().isoformat(),
        "accuracy": accuracy,
        "weaknesses": weaknesses
    })
    session_progress[session_id]["total_attempts"] += 1
    
    # Calculate average accuracy
    total_acc = sum(h["accuracy"] for h in session_progress[session_id]["history"])
    session_progress[session_id]["avg_accuracy"] = total_acc / len(session_progress[session_id]["history"])

# ─── Routes ─────────────────────────────────────────────────────────────────

@app.route("/analyze", methods=["POST"])
def analyze():
    session_id = get_or_create_session_id(request)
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
    error_explanations = []

    typed_index = 0
    typed_used = list(typed_words)

    # Walk through original words and find best match in typed
    for orig in original_words:
        if not typed_used:
            skipped_words.append(orig)
            error_explanations.append(f"Skipped word: '{orig}'")
            continue

        # Find closest match among remaining typed words
        close = difflib.get_close_matches(orig, typed_used, n=1, cutoff=0.5)
        if close:
            matched = close[0]
            typed_used.remove(matched)
            tags, explanation = analyze_pair(orig, matched)
            if tags:
                errors.append({"original": orig, "typed": matched, "issues": tags})
                error_explanations.append(explanation)
                weaknesses_set.update(tags)
        else:
            skipped_words.append(orig)
            error_explanations.append(f"Skipped word: '{orig}'")

    # Add skipped words as weakness signal
    if skipped_words:
        weaknesses_set.add("skipping words")

    # Calculate accuracy
    total_words = len(original_words)
    error_count = len(errors) + len(skipped_words)
    accuracy = ((total_words - error_count) / total_words * 100) if total_words > 0 else 100.0
    accuracy = round(accuracy, 1)

    # Record progress
    record_progress(session_id, accuracy, list(weaknesses_set))

    # Get previous accuracy for comparison
    history = session_progress[session_id]["history"]
    previous_accuracy = history[-2]["accuracy"] if len(history) > 1 else None

    return jsonify({
        "weaknesses": list(weaknesses_set),
        "errors": errors,
        "skipped_words": skipped_words,
        "accuracy": accuracy,
        "previous_accuracy": previous_accuracy,
        "total_words": total_words,
        "error_count": error_count,
        "explanations": error_explanations,
        "total_attempts": session_progress[session_id]["total_attempts"],
        "avg_accuracy": round(session_progress[session_id]["avg_accuracy"], 1)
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


@app.route("/quiz", methods=["POST"])
def quiz():
    """Generate and return quiz for specific weakness."""
    data = request.get_json()
    weakness = data.get("weakness", "spelling error")
    quiz_questions = generate_quiz(weakness)
    return jsonify({"quiz": quiz_questions, "weakness": weakness})


@app.route("/progress", methods=["GET"])
def progress():
    """Get user's learning progress."""
    session_id = get_or_create_session_id(request)
    progress_data = session_progress.get(session_id, {
        "history": [],
        "total_attempts": 0,
        "avg_accuracy": 0.0
    })
    return jsonify(progress_data)


@app.route("/check-answer", methods=["POST"])
def check_answer():
    """Check quiz answer and return feedback."""
    data = request.get_json()
    quiz_id = data.get("quiz_id")
    user_answer = data.get("answer_index")
    weakness = data.get("weakness", "")
    
    quiz_questions = generate_quiz(weakness)
    
    # Find the question
    question = next((q for q in quiz_questions if q["id"] == quiz_id), None)
    if not question:
        return jsonify({"error": "Question not found"}), 404
    
    is_correct = user_answer == question["correct"]
    
    return jsonify({
        "correct": is_correct,
        "correct_answer": question["correct"],
        "explanation": question["explanation"],
        "selected_text": question["options"][user_answer] if 0 <= user_answer < len(question["options"]) else "Invalid"
    })


if __name__ == "__main__":
    app.run(debug=True, port=5000)
