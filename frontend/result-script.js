const API_BASE = "http://127.0.0.1:5000";
const ORIGINAL_TEXT = "The boy had a big dog and a phone";

const WEAKNESS_ICONS = {
  "b/d confusion": "🔤",
  "long word difficulty": "📏",
  "phonetic confusion": "🔊",
  "spelling error": "✏️",
  "skipping words": "👀",
  "missing letters": "➖",
  "extra letters": "➕"
};

const WEAKNESS_DESCRIPTIONS = {
  "b/d confusion": "You may be mixing up the letters 'b' and 'd'. This is a common reading pattern among people with dyslexia.",
  "phonetic confusion": "You're confusing letters or sounds that sound similar (like 'ph' and 'f'). This shows phonetic awareness challenges.",
  "long word difficulty": "Longer words are tricky! This is common when processing multi-syllabic words.",
  "spelling error": "Some spelling variations show up in your writing. This is normal!",
  "skipping words": "You may be skipping or rushing through words. This affects comprehension.",
  "missing letters": "You're omitting letters from words. Slow down and focus on each letter.",
  "extra letters": "You're adding extra letters. Double-check each word carefully."
};

// State management
let analysisData = null;
let currentQuizState = {};
let currentWeakness = null;

// Initialize on page load
document.addEventListener("DOMContentLoaded", () => {
  const params = new URLSearchParams(window.location.search);
  const weakness = params.get("type");
  const data = sessionStorage.getItem("analysisData");
  
  if (!weakness || !data) {
    showError("Missing analysis data. Please go back and try again.");
    return;
  }
  
  analysisData = JSON.parse(data);
  currentWeakness = weakness;
  
  // Display all sections
  displayAnalysis();
  loadExercises();
  loadQuiz();
  loadProgress();
});

// ── TAB SWITCHING ──────────────────────────────────────────────────

function switchTab(event, tabName) {
  // Hide all tabs
  document.querySelectorAll(".tab-content").forEach(tab => {
    tab.classList.remove("active");
  });
  
  // Remove active from all buttons
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.classList.remove("active");
  });
  
  // Show selected tab
  document.getElementById(tabName).classList.add("active");
  event.target.classList.add("active");
}

// ── ANALYSIS DISPLAY ──────────────────────────────────────────────

function displayAnalysis() {
  // Set accuracy
  document.getElementById("accuracy-display").textContent = analysisData.accuracy + "%";
  document.getElementById("accuracy-bar").style.width = analysisData.accuracy + "%";
  
  // Show improvement if applicable
  if (analysisData.previous_accuracy !== null) {
    const improvement = analysisData.accuracy - analysisData.previous_accuracy;
    const improveDiv = document.getElementById("improvement-display");
    const badge = document.getElementById("improvement-badge");
    
    improveDiv.style.display = "block";
    if (improvement > 0) {
      badge.textContent = `📈 +${improvement.toFixed(1)}% improvement!`;
      badge.style.background = "#c8e6c9";
      badge.style.color = "#2e7d32";
    } else if (improvement < 0) {
      badge.textContent = `${improvement.toFixed(1)}% from last time`;
      badge.style.background = "#ffccbc";
      badge.style.color = "#d84315";
    }
  }
  
  // Display weakness tabs
  displayWeaknessTabs();
  
  // Display explanations
  displayExplanations();
}

function displayWeaknessTabs() {
  const container = document.getElementById("weakness-tabs");
  container.innerHTML = "";
  
  if (!analysisData.weaknesses || analysisData.weaknesses.length === 0) {
    container.innerHTML = '<div style="color: #4caf50; font-weight: 600;">✓ Perfect! No patterns detected.</div>';
    return;
  }
  
  analysisData.weaknesses.forEach((weakness, idx) => {
    const tab = document.createElement("div");
    tab.className = `weakness-tab ${idx === 0 ? "active" : ""}`;
    tab.textContent = `${WEAKNESS_ICONS[weakness] || "⚠️"} ${weakness}`;
    tab.onclick = () => switchWeakness(weakness, tab);
    container.appendChild(tab);
  });
  
  // Display first weakness details
  if (analysisData.weaknesses.length > 0) {
    displayWeaknessDetails(analysisData.weaknesses[0]);
  }
}

function switchWeakness(weakness, tabElement) {
  // Update tab styling
  document.querySelectorAll(".weakness-tab").forEach(t => t.classList.remove("active"));
  tabElement.classList.add("active");
  
  // Display weakness details
  displayWeaknessDetails(weakness);
  currentWeakness = weakness;
}

function displayWeaknessDetails(weakness) {
  const container = document.getElementById("weakness-details");
  let html = `
    <div style="margin-top: 20px;">
      <div style="background: #f5f5f5; padding: 15px; border-radius: 6px; margin-bottom: 15px;">
        <div style="font-size: 14px; color: #666;">Why this matters:</div>
        <div style="margin-top: 8px; color: #333; line-height: 1.6;">
          ${WEAKNESS_DESCRIPTIONS[weakness] || "This is an area to work on."}
        </div>
      </div>
  `;
  
  // Show specific weakness content
  if (weakness === "b/d confusion") {
    html += `
      <div style="margin: 15px 0;">
        <h4 style="margin-bottom: 10px;">Letter Comparison:</h4>
        <div class="letter-visual">
          <div class="letter-box bd-b">b</div>
          <div class="letter-box bd-d">d</div>
        </div>
        <div style="font-size: 13px; color: #666; text-align: center;">
          <strong>Tip:</strong> 'b' has a bump on the right, 'd' is like a mirror image
        </div>
      </div>
    `;
  } else if (weakness === "long word difficulty") {
    const longWords = analysisData.errors
      .filter(e => e.original.length > 6)
      .map(e => e.original);
    if (longWords.length > 0) {
      html += `
        <div style="margin: 15px 0;">
          <h4>Break these words into syllables:</h4>
          <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px;">
      `;
      longWords.forEach(word => {
        html += `<div class="syllable-break">${word}</div>`;
      });
      html += `</div></div>`;
    }
  }
  
  // Show affected words
  if (analysisData.errors && analysisData.errors.length > 0) {
    const relevantErrors = analysisData.errors.filter(e => 
      e.issues && e.issues.some(issue => issue === weakness)
    );
    
    if (relevantErrors.length > 0) {
      html += `
        <div style="margin: 15px 0;">
          <h4>Words that showed this pattern:</h4>
      `;
      relevantErrors.forEach(error => {
        html += `
          <div class="error-highlight">
            <div class="error-pair">
              <span class="correct-word">${error.original}</span>
              <span>→</span>
              <span class="error-word">${error.typed}</span>
            </div>
            <div style="font-size: 12px; color: #666; margin-top: 5px;">
              Issues: ${error.issues.join(", ")}
            </div>
          </div>
        `;
      });
      html += `</div>`;
    }
  }
  
  // Show skipped words
  if (weakness === "skipping words" && analysisData.skipped_words && analysisData.skipped_words.length > 0) {
    html += `
      <div style="margin: 15px 0;">
        <h4>Words you skipped:</h4>
        <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px;">
    `;
    analysisData.skipped_words.forEach(word => {
      html += `<span class="exercise-item">${word}</span>`;
    });
    html += `</div></div>`;
  }
  
  html += `</div>`;
  container.innerHTML = html;
}

function displayExplanations() {
  const container = document.getElementById("explanations-section");
  
  if (!analysisData.explanations || analysisData.explanations.length === 0) {
    container.innerHTML = "";
    return;
  }
  
  let html = `<h4>Why we detected these patterns:</h4>`;
  analysisData.explanations.forEach(exp => {
    if (exp) {
      html += `<div class="explanation-box">💡 ${exp}</div>`;
    }
  });
  
  container.innerHTML = html;
}

// ── EXERCISES ──────────────────────────────────────────────────────

async function loadExercises() {
  const container = document.getElementById("exercise-container");
  
  if (!analysisData.weaknesses || analysisData.weaknesses.length === 0) {
    container.innerHTML = '<p style="color: #4caf50; text-align: center; padding: 20px;">🎉 Perfect reading! No exercises needed.</p>';
    return;
  }
  
  let html = "";
  
  for (const weakness of analysisData.weaknesses) {
    try {
      const res = await fetch(`${API_BASE}/exercise`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weakness }),
      });
      
      if (!res.ok) throw new Error("Failed to load exercises");
      const data = await res.json();
      
      html += `
        <div style="margin-bottom: 25px;">
          <h3 style="margin-bottom: 15px; color: #2196f3;">
            ${WEAKNESS_ICONS[weakness] || "⚠️"} ${weakness}
          </h3>
      `;
      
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
      
      html += `</div>`;
    } catch (err) {
      console.error("Exercise fetch failed:", err);
    }
  }
  
  container.innerHTML = html;
}

// ── QUIZ ───────────────────────────────────────────────────────────

async function loadQuiz() {
  const container = document.getElementById("quiz-container");
  
  if (!currentWeakness) {
    container.innerHTML = '<p style="color: #666;">No weakness selected for quiz.</p>';
    return;
  }
  
  try {
    const res = await fetch(`${API_BASE}/quiz`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ weakness: currentWeakness }),
    });
    
    if (!res.ok) throw new Error("Failed to load quiz");
    const data = await res.json();
    
    currentQuizState = {
      weakness: data.weakness,
      questions: data.quiz,
      answers: {},
      checked: {}
    };
    
    displayQuiz(data.quiz);
  } catch (err) {
    console.error("Quiz fetch failed:", err);
    container.innerHTML = '<p style="color: #c62828;">Failed to load quiz.</p>';
  }
}

function displayQuiz(questions) {
  const container = document.getElementById("quiz-container");
  let html = "";
  
  questions.forEach((q, idx) => {
    html += `
      <div class="quiz-question">
        <div class="quiz-question-text">
          Question ${idx + 1}: ${q.question}
          <div style="font-size: 13px; color: #666; margin-top: 5px; font-weight: normal;">
            ${q.word}
          </div>
        </div>
        <div class="quiz-options">
    `;
    
    q.options.forEach((opt, optIdx) => {
      html += `
        <button 
          class="quiz-option" 
          onclick="selectAnswer(${q.id}, ${optIdx}, this)"
          id="option-${q.id}-${optIdx}"
          data-question-id="${q.id}"
        >
          ${opt}
        </button>
      `;
    });
    
    html += `
        </div>
        <button class="btn-check" onclick="checkAnswer(${q.id})">Check Answer</button>
        <div id="feedback-${q.id}"></div>
      </div>
    `;
  });
  
  container.innerHTML = html;
}

function selectAnswer(questionId, answerIndex, element) {
  currentQuizState.answers[questionId] = answerIndex;
  
  // Update UI
  document.querySelectorAll(`[data-question-id="${questionId}"]`).forEach(btn => {
    btn.classList.remove("selected");
  });
  element.classList.add("selected");
}

async function checkAnswer(questionId) {
  if (currentQuizState.answers[questionId] === undefined) {
    alert("Please select an answer first!");
    return;
  }
  
  // Prevent duplicate checking
  if (currentQuizState.checked[questionId]) {
    return;
  }
  
  try {
    const res = await fetch(`${API_BASE}/check-answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        quiz_id: questionId,
        answer_index: currentQuizState.answers[questionId],
        weakness: currentQuizState.weakness
      }),
    });
    
    if (!res.ok) throw new Error("Failed to check answer");
    const result = await res.json();
    
    currentQuizState.checked[questionId] = true;
    displayQuizFeedback(questionId, result);
  } catch (err) {
    console.error("Check answer failed:", err);
  }
}

function displayQuizFeedback(questionId, result) {
  const feedbackDiv = document.getElementById(`feedback-${questionId}`);
  const correctBtn = document.getElementById(`option-${questionId}-${result.correct_answer}`);
  const selectedBtn = document.getElementById(`option-${questionId}-${currentQuizState.answers[questionId]}`);
  
  // Update button styles
  correctBtn.classList.add("correct");
  if (!result.correct) {
    selectedBtn.classList.add("incorrect");
  }
  
  // Show feedback
  let feedbackHtml = `
    <div class="quiz-feedback ${result.correct ? "correct" : "incorrect"}">
      <div>${result.correct ? "✅ Correct!" : "❌ Incorrect"}</div>
      <div style="margin-top: 5px; font-size: 12px;">
        ${result.explanation}
      </div>
    </div>
  `;
  
  feedbackDiv.innerHTML = feedbackHtml;
}

// ── PROGRESS ───────────────────────────────────────────────────────

async function loadProgress() {
  const container = document.getElementById("progress-container");
  
  try {
    const res = await fetch(`${API_BASE}/progress`, {
      headers: { "X-Session-ID": "default_session" }
    });
    
    if (!res.ok) throw new Error("Failed to load progress");
    const data = await res.json();
    
    displayProgress(data);
  } catch (err) {
    console.error("Progress fetch failed:", err);
    container.innerHTML = '<p style="color: #999;">First session - no history yet.</p>';
  }
}

function displayProgress(data) {
  const container = document.getElementById("progress-container");
  
  if (!data.history || data.history.length === 0) {
    container.innerHTML = '<p style="text-align: center; color: #999; padding: 20px;">This is your first session!</p>';
    return;
  }
  
  let html = `
    <div class="progress-stats">
      <div class="stat-box">
        <div class="stat-label">Total Attempts</div>
        <div class="stat-number">${data.total_attempts}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">Average Accuracy</div>
        <div class="stat-number">${data.avg_accuracy}%</div>
      </div>
    </div>
    
    <h3 style="margin: 20px 0 15px;">Your Journey:</h3>
  `;
  
  // Show history
  data.history.forEach((item, idx) => {
    const date = new Date(item.timestamp);
    const timeStr = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    
    html += `
      <div style="background: #f9f9f9; padding: 12px; margin-bottom: 10px; border-radius: 6px; border-left: 4px solid #2196f3;">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div>
            <strong>Attempt ${idx + 1}</strong> - ${timeStr}
          </div>
          <div style="font-size: 18px; font-weight: 700; color: #4caf50;">
            ${item.accuracy}%
          </div>
        </div>
        <div style="font-size: 12px; color: #666; margin-top: 5px;">
          Patterns: ${item.weaknesses.join(", ") || "None"}
        </div>
      </div>
    `;
  });
  
  container.innerHTML = html;
}

// ── NAVIGATION ──────────────────────────────────────────────────────

function goBack() {
  sessionStorage.removeItem("analysisData");
  window.location.href = "index.html";
}

function showError(message) {
  document.body.innerHTML = `
    <div style="text-align: center; padding: 50px 20px; font-family: system-ui, -apple-system, sans-serif;">
      <div style="font-size: 48px; margin-bottom: 20px;">⚠️</div>
      <p style="color: #c62828; font-size: 16px; margin-bottom: 20px;">${message}</p>
      <a href="index.html" style="display: inline-block; padding: 10px 20px; background: #2196f3; color: white; border-radius: 6px; text-decoration: none;">Go Back</a>
    </div>
  `;
}
