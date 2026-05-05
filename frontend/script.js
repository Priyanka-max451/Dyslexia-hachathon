const API_BASE = "http://127.0.0.1:5000";

const ORIGINAL_TEXT = "The boy had a big dog and a phone";

const WEAKNESS_ICONS = {
  "b/d confusion":       "🔤",
  "long word difficulty":"📏",
  "phonetic confusion":  "🔊",
  "spelling error":      "✏️",
};

// ── Helpers ──────────────────────────────────────────────────────────────

function show(id)  { document.getElementById(id).classList.remove("hidden"); }
function hide(id)  { document.getElementById(id).classList.add("hidden"); }

function setLoading(on) {
  const btn = document.getElementById("analyze-btn");
  if (on) {
    btn.classList.add("loading");
    btn.innerHTML = `<span class="spinner"></span> Analysing…`;
  } else {
    btn.classList.remove("loading");
    btn.innerHTML = `<span class="btn-icon">✦</span> Analyse My Reading`;
  }
}

// ── Main Analysis Flow ────────────────────────────────────────────────────

async function runAnalysis() {
  const typedText = document.getElementById("typed-input").value.trim();
  if (!typedText) {
    alert("Please type the sentence first.");
    return;
  }

  setLoading(true);

  try {
    const res = await fetch(`${API_BASE}/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ original: ORIGINAL_TEXT, typed: typedText }),
    });

    if (!res.ok) throw new Error(`Server error: ${res.status}`);
    const data = await res.json();

    // Check if perfect reading
    if (data.weaknesses.length === 0 && data.errors.length === 0 && data.skipped_words.length === 0) {
      renderAnalysis(data);
      show("step-success");
    } else {
      // Store analysis data and redirect to result page
      sessionStorage.setItem("analysisData", JSON.stringify(data));
      const primaryWeakness = data.weaknesses[0] || "spelling error";
      window.location.href = `result.html?type=${encodeURIComponent(primaryWeakness)}`;
    }

  } catch (err) {
    alert(`Could not reach the backend.\n\nMake sure Flask is running:\n  cd backend\n  python app.py\n\nError: ${err.message}`);
  } finally {
    setLoading(false);
  }
}

// ── Render Analysis Panel ─────────────────────────────────────────────────

function renderAnalysis({ weaknesses, errors, skipped_words }) {
  // Weaknesses
  const wtags = document.getElementById("weakness-tags");
  wtags.innerHTML = "";
  if (weaknesses.length === 0) {
    wtags.innerHTML = `<span class="tag tag-none">No patterns detected ✓</span>`;
  } else {
    weaknesses.forEach(w => {
      const t = document.createElement("span");
      t.className = "tag tag-weakness";
      t.textContent = `${WEAKNESS_ICONS[w] || "⚠️"} ${w}`;
      wtags.appendChild(t);
    });
  }

  // Errors
  const elist = document.getElementById("error-list");
  elist.innerHTML = "";
  if (errors.length === 0) {
    elist.innerHTML = `<span class="tag tag-none">No word errors ✓</span>`;
  } else {
    errors.forEach(({ original, typed, issues }) => {
      const row = document.createElement("div");
      row.className = "error-row";
      row.innerHTML = `
        <div class="error-words">
          <span class="error-original">${original}</span>
          <span class="error-arrow"> → </span>
          <span class="error-typed">${typed}</span>
        </div>
        <div class="error-issues">
          ${issues.map(i => `<span class="issue-tag">${i}</span>`).join("")}
        </div>
      `;
      elist.appendChild(row);
    });
  }

  // Skipped
  const stags = document.getElementById("skipped-tags");
  stags.innerHTML = "";
  if (skipped_words.length === 0) {
    stags.innerHTML = `<span class="tag tag-none">No words skipped ✓</span>`;
  } else {
    skipped_words.forEach(w => {
      const t = document.createElement("span");
      t.className = "tag tag-skip";
      t.textContent = w;
      stags.appendChild(t);
    });
  }
}

// ── Render Exercises ──────────────────────────────────────────────────────

async function renderExercises(weaknesses) {
  const container = document.getElementById("exercise-container");
  container.innerHTML = "";

  if (weaknesses.length === 0) return;

  for (const weakness of weaknesses) {
    try {
      const res = await fetch(`${API_BASE}/exercise`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weakness }),
      });
      const data = await res.json();
      container.appendChild(buildWeaknessSection(weakness, data.exercise));
    } catch (err) {
      console.error("Exercise fetch failed:", err);
    }
  }
}

function buildWeaknessSection(weakness, exercises) {
  const section = document.createElement("div");
  section.className = "weakness-section";

  const title = document.createElement("div");
  title.className = "weakness-title";
  title.innerHTML = `<span class="weakness-icon">${WEAKNESS_ICONS[weakness] || "⚠️"}</span> ${weakness}`;
  section.appendChild(title);

  exercises.forEach(ex => {
    const block = document.createElement("div");
    block.className = "exercise-block";

    const type = document.createElement("div");
    type.className = "exercise-type";
    type.textContent = ex.type + " practice";

    const instr = document.createElement("div");
    instr.className = "exercise-instruction";
    instr.textContent = ex.instruction;

    block.appendChild(type);
    block.appendChild(instr);

    if (ex.items && ex.items.length > 0) {
      if (ex.type === "sentence") {
        const p = document.createElement("div");
        p.className = "exercise-sentence";
        p.textContent = ex.items[0];
        block.appendChild(p);
      } else {
        const list = document.createElement("div");
        list.className = "exercise-items";
        ex.items.forEach(item => {
          const chip = document.createElement("span");
          chip.className = "exercise-item";
          chip.textContent = item;
          list.appendChild(chip);
        });
        block.appendChild(list);
      }
    }

    section.appendChild(block);
  });

  return section;
}

// ── Reset ─────────────────────────────────────────────────────────────────

function resetApp() {
  document.getElementById("typed-input").value = "";
  hide("step-analysis");
  hide("step-exercises");
  hide("step-success");
  document.getElementById("exercise-container").innerHTML = "";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ── Keyboard shortcut: Ctrl+Enter to submit ───────────────────────────────

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("typed-input").addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") runAnalysis();
  });
});
