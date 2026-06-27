let recognition = null;
let isRecording = false;
let currentSummary = null;
let finalTranscript = "";

const recordBtn     = document.getElementById("recordBtn");
const recordStatus  = document.getElementById("recordStatus");
const processBtn    = document.getElementById("processBtn");
const transcriptBox = document.getElementById("transcriptBox");

// ── Check browser support ────────────────────────────
if (!("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) {
  recordStatus.textContent = "❌ Browser not supported. Please use Chrome.";
  recordBtn.disabled = true;
}

// ── Setup Web Speech API ─────────────────────────────
function setupRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  recognition = new SpeechRecognition();

  recognition.continuous     = true;   // Keep listening until stopped
  recognition.interimResults = true;   // Show live results while speaking
  recognition.lang           = "en-IN"; // Indian English

  // Live transcript update while speaking
  recognition.onresult = (event) => {
    let interim = "";
    finalTranscript = "";

    for (let i = 0; i < event.results.length; i++) {
      if (event.results[i].isFinal) {
        finalTranscript += event.results[i][0].transcript + " ";
      } else {
        interim += event.results[i][0].transcript;
      }
    }

    // Show live transcript in box
    transcriptBox.innerHTML = `
      <p class="text-gray-700">${finalTranscript}</p>
      <p class="text-gray-400 italic">${interim}</p>
    `;
  };

  recognition.onerror = (event) => {
    console.error("[Speech] Error:", event.error);
    if (event.error === "not-allowed") {
      alert("Microphone access denied. Please allow microphone in browser settings.");
    } else if (event.error === "network") {
      alert("Network error with Web Speech API. Check your internet connection.");
    }
    stopRecording();
  };

  recognition.onend = () => {
    if (isRecording) {
      // Auto restart if still supposed to be recording
      recognition.start();
    }
  };
}

// ── Start / Stop Recording ───────────────────────────
recordBtn.addEventListener("click", () => {
  if (!isRecording) {
    startRecording();
  } else {
    stopRecording();
  }
});

function startRecording() {
  finalTranscript = "";
  transcriptBox.innerHTML = `<span class="text-gray-300">Listening...</span>`;
  setupRecognition();
  recognition.start();
  isRecording = true;

  // UI → recording state
  recordBtn.innerHTML = "⏹️";
  recordBtn.classList.remove("bg-blue-600", "hover:bg-blue-700");
  recordBtn.classList.add("bg-red-500", "hover:bg-red-600", "animate-pulse");
  recordStatus.textContent   = "🔴 Recording... click to stop";
  recordStatus.classList.add("text-red-400");
  recordStatus.classList.remove("text-gray-400", "text-green-500");
}

function stopRecording() {
  if (recognition) recognition.stop();
  isRecording = false;

  // UI → idle state
  recordBtn.innerHTML = "🎙️";
  recordBtn.classList.add("bg-blue-600", "hover:bg-blue-700");
  recordBtn.classList.remove("bg-red-500", "hover:bg-red-600", "animate-pulse");
  recordStatus.textContent = "✅ Recording stopped. Click Process to continue.";
  recordStatus.classList.remove("text-red-400");
  recordStatus.classList.add("text-green-500");
}

// ── Process Button ───────────────────────────────────
processBtn.addEventListener("click", async () => {
  const name = document.getElementById("patientName").value.trim();
  const age  = document.getElementById("patientAge").value.trim();

  if (!name || !age) {
    alert("Please enter patient name and age first.");
    return;
  }

  if (!finalTranscript || finalTranscript.trim() === "") {
    alert("No transcript found. Please record audio first.");
    return;
  }

  setLoading(true);

  try {
    const response = await fetch("/process", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        transcript: finalTranscript.trim(),
        name,
        age,
      }),
    });

    const data = await response.json();

    if (data.error) {
      alert("Error: " + data.error);
      setLoading(false);
      return;
    }

    // Show final transcript
    transcriptBox.innerHTML = `<p class="text-gray-700">${data.transcript}</p>`;

    // Show summary cards
    currentSummary = data.summary;
    populateSummary(data.summary);
    setLoading(false);

  } catch (err) {
    alert("Something went wrong. Check console.");
    console.error(err);
    setLoading(false);
  }
});

// ── Populate Summary Cards ───────────────────────────
function populateSummary(summary) {
  document.getElementById("summaryPlaceholder").classList.add("hidden");
  document.getElementById("loadingSpinner").classList.add("hidden");
  document.getElementById("summaryGrid").classList.remove("hidden");
  document.getElementById("saveSection").classList.remove("hidden");

  document.getElementById("sumComplaint").textContent =
    summary["Chief Complaint"] || "—";
  document.getElementById("sumDiagnosis").textContent =
    summary["Diagnosis"] || "—";
  document.getElementById("sumSymptoms").textContent =
    Array.isArray(summary["Symptoms"])
      ? summary["Symptoms"].join(", ")
      : summary["Symptoms"] || "—";
  document.getElementById("sumMedicines").textContent =
    Array.isArray(summary["Medicines"])
      ? summary["Medicines"].join(", ")
      : summary["Medicines"] || "—";
  document.getElementById("sumTests").textContent =
    Array.isArray(summary["Tests"])
      ? summary["Tests"].join(", ")
      : summary["Tests"] || "—";
  document.getElementById("sumAdvice").textContent =
    summary["Advice"] || "—";
}

// ── Loading State ────────────────────────────────────
function setLoading(on) {
  if (on) {
    document.getElementById("loadingSpinner").classList.remove("hidden");
    document.getElementById("summaryGrid").classList.add("hidden");
    document.getElementById("summaryPlaceholder").classList.add("hidden");
    document.getElementById("saveSection").classList.add("hidden");
    processBtn.disabled = true;
    processBtn.textContent = "Processing...";
    processBtn.classList.add("opacity-60", "cursor-not-allowed");
  } else {
    document.getElementById("loadingSpinner").classList.add("hidden");
    processBtn.disabled = false;
    processBtn.textContent = "⚡ Process with AI";
    processBtn.classList.remove("opacity-60", "cursor-not-allowed");
  }
}

// ── Save Button ──────────────────────────────────────
document.getElementById("saveBtn").addEventListener("click", async () => {
  const name       = document.getElementById("patientName").value.trim();
  const age        = document.getElementById("patientAge").value.trim();
  const transcript = finalTranscript.trim();

  if (!currentSummary) {
    alert("No summary to save yet.");
    return;
  }

  const response = await fetch("/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, age, transcript, summary: currentSummary }),
  });

  const data = await response.json();
  if (data.success) {
    const toast = document.getElementById("successToast");
    toast.classList.remove("hidden");
    setTimeout(() => toast.classList.add("hidden"), 3000);
  }
});

// ── Load Patient History ─────────────────────────────
document.getElementById("loadHistoryBtn").addEventListener("click", async () => {
  const name = document.getElementById("patientName").value.trim();
  if (!name) {
    alert("Enter a patient name first.");
    return;
  }

  const response = await fetch(`/history/${encodeURIComponent(name)}`);
  const data = await response.json();
  const historyList = document.getElementById("historyList");

  if (!data.history || data.history.length === 0) {
    historyList.innerHTML = `
      <p class="text-sm text-gray-400 text-center py-4">No history found for ${name}</p>`;
    return;
  }

  historyList.innerHTML = data.history
    .slice().reverse()
    .map((visit, i) => `
      <div class="border border-gray-100 rounded-xl p-4 mb-3 hover:bg-blue-50 transition cursor-pointer"
           onclick="toggleVisit(${i})">
        <div class="flex justify-between items-center">
          <span class="text-sm font-medium text-blue-600">📅 ${visit.date}</span>
          <span class="text-xs text-gray-400">▼</span>
        </div>
        <div id="visit-${i}" class="hidden mt-3 space-y-2 text-sm text-gray-600">
          <p><span class="font-medium">Diagnosis:</span> ${visit.summary?.Diagnosis || "—"}</p>
          <p><span class="font-medium">Medicines:</span>
             ${Array.isArray(visit.summary?.Medicines)
               ? visit.summary.Medicines.join(", ")
               : visit.summary?.Medicines || "—"}</p>
          <p><span class="font-medium">Advice:</span> ${visit.summary?.Advice || "—"}</p>
          <p class="text-xs text-gray-400 mt-2 border-t pt-2">${visit.transcript}</p>
        </div>
      </div>`)
    .join("");
});

function toggleVisit(i) {
  const el = document.getElementById(`visit-${i}`);
  el.classList.toggle("hidden");
}