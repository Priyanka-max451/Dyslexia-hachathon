const API_BASE = "http://127.0.0.1:5000";

const ORIGINAL_TEXT = "The boy had a big dog and a phone";

const WEAKNESS_ICONS = {
  "b/d confusion":       "🔤",
  "long word difficulty":"📏",
  "phonetic confusion":  "🔊",
  "spelling error":      "✏️",
  "skipping words":      "👀",
};

const WEAKNESS_DESCRIPTIONS = {
  "b/d confusion": "You may be mixing up the letters 'b' and 'd'. This is a common reading pattern. With practice, you'll strengthen your letter recognition!",
  "phonetic confusion": "You're confusing letters or sounds that sound similar (like 'ph' and 'f'). This is normal and improves with focused practice.",
  "long word difficulty": "Longer words are tricky! Breaking them into syllables will help you read and spell them more accurately.",
  "spelling error": "Some spelling variations show up. Keep practicing — everyone has unique spelling patterns!",
  "skipping words": "You may be skipping or rushing through words. Slow down and focus on reading each word carefully."
};

// Load and display results on page load
document.addEventListener("DOMContentLoaded", () => {
  const params = new URLSearchParams(window.location.search);
  const weakness = params.get("type");
  const analysisData = sessionStorage.getItem("analysisData");
  
  if (!weakness || !analysisData) {
    document.getElementById("result-content").innerHTML = `
      <p style="color: #c62828; padding: 20px;">Error: Missing analysis data. Please go back and try again.</p>
    `;
    return;
  }
  
  const data = JSON.parse(analysisData);
  displayResults(weakness, data);
  loadExercises(weakness);
});

function displayResults(weakness, data) {
  const title = document.querySelector(".result-title");
  if (title) {
    title.textContent = `Focus: ${weakness}`;
  }

  const content = document.getElementById("result-content");
  
  let html = `
    <div>
      <p style="font-size: 14px; color: #666; margin-bottom: 15px;">
        ${WEAKNESS_DESCRIPTIONS[weakness] || "Keep practicing to improve!"}
      </p>

      <div class="result-accuracy-text" id="accuracy-display">
        ${data.accuracy}%
      </div>
      <div class="result-accuracy-label">Reading Accuracy</div>
      
      <div class="result-accuracy-bar">
        <div class="result-accuracy-fill" style="width: ${data.accuracy}%"></div>
      </div>

      <div class="result-section">
        <div class="section-title">Detected Pattern</div>
        <div class="weakness-tag">${WEAKNESS_ICONS[weakness] || "⚠️"} ${weakness}</div>
      </div>
  `;

  if (data.errors && data.errors.length > 0) {
    const relevantErrors = data.errors.filter(e => 
      e.issues && e.issues.some(issue => issue === weakness || 
        (weakness === "skipping words" && issue === "skipping") ||
        (weakness === "long word difficulty" && e.original.length > 6))
    );
    
    if (relevantErrors.length > 0) {
      html += `
        <div class="result-section">
          <div class="section-title">Words Affected</div>
          <div class="result-errors-highlight">
      `;
      
      relevantErrors.forEach(error => {
        html += `
          <div style="margin-bottom: 10px;">
            <span class="correct-word">${error.original}</span>
            <span style="color: #999;">→</span>
            <span class="error-word">${error.typed}</span>
          </div>
        `;
      });
      
      html += `
          </div>
        </div>
      `;
    }
  }

  if (data.skipped_words && data.skipped_words.length > 0 && weakness === "skipping words") {
    html += `
      <div class="result-section">
        <div class="section-title">Skipped Words</div>
        <div style="display: flex; flex-wrap: wrap; gap: 8px;">
    `;
    
    data.skipped_words.forEach(word => {
      html += `<span class="exercise-item">${word}</span>`;
    });
    
    html += `
        </div>
      </div>
    `;
  }

  html += `</div>`;
  
  content.innerHTML = html;
}

async function loadExercises(weakness) {
  const container = document.getElementById("exercise-container");
  
  try {
    const res = await fetch(`${API_BASE}/exercise`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ weakness }),
    });
    
    if (!res.ok) throw new Error(`Server error: ${res.status}`);
    const data = await res.json();
    
    let html = "";
    data.exercise.forEach(ex => {
      html += `
        <div class="exercise-block">
          <div class="exercise-type">${ex.type} practice</div>
          <div class="exercise-instruction">${ex.instruction}</div>
      `;
      
      if (ex.items && ex.items.length > 0) {
        if (ex.type === "sentence") {
          html += `<div class="exercise-sentence">${ex.items[0]}</div>`;
        } else {
          html += `<div class="exercise-items">`;
          ex.items.forEach(item => {
            html += `<span class="exercise-item">${item}</span>`;
          });
          html += `</div>`;
        }
      }
      
      html += `</div>`;
    });
    
    html += `<button class="next-button" onclick="goBack()">← Back to Practice</button>`;
    
    container.innerHTML = html;
  } catch (err) {
    console.error("Exercise fetch failed:", err);
    container.innerHTML = `<p style="color: #c62828;">Could not load exercises. Please try again.</p>`;
  }
}

function goBack() {
  sessionStorage.removeItem("analysisData");
  window.location.href = "index.html";
}
