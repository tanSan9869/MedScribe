from flask import Flask, render_template, request, jsonify, session, redirect, url_for
from flask_cors import CORS
from dotenv import load_dotenv
from services.gemini import generate_summary
from services.database import save_visit, get_patient_by_name
import json
import os

load_dotenv()

app = Flask(__name__)
app.secret_key = "medscribe_secret_key"
CORS(app)

# ── Routes ──────────────────────────────────────────

@app.route("/")
def index():
    if "doctor" in session:
        return redirect(url_for("dashboard"))
    return redirect(url_for("login"))

@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        username = request.form.get("username")
        password = request.form.get("password")
        # Demo login — no real auth
        if username == "doctor" and password == "1234":
            session["doctor"] = username
            return redirect(url_for("dashboard"))
        return render_template("login.html", error="Invalid credentials")
    return render_template("login.html")

@app.route("/dashboard")
def dashboard():
    if "doctor" not in session:
        return redirect(url_for("login"))
    return render_template("dashboard.html")

@app.route("/logout")
def logout():
    session.clear()
    return redirect(url_for("login"))

@app.route("/process", methods=["POST"])
def process():
    if "doctor" not in session:
        return jsonify({"error": "Unauthorized"}), 401

    data = request.get_json()
    transcript = data.get("transcript", "").strip()
    name = data.get("name", "")
    age  = data.get("age", "")

    if not transcript:
        return jsonify({"error": "No transcript received"}), 400

    print(f"[Process] Transcript received: '{transcript[:100]}...'")

    # Skip speech.py entirely — go straight to Gemini
    summary = generate_summary(transcript)
    if not summary:
        return jsonify({"error": "Summary generation failed"}), 500

    return jsonify({"transcript": transcript, "summary": summary})

@app.route("/save", methods=["POST"])
def save():
    if "doctor" not in session:
        return jsonify({"error": "Unauthorized"}), 401

    data = request.get_json()
    save_visit(
        name=data["name"],
        age=data["age"],
        transcript=data["transcript"],
        summary=data["summary"]
    )
    return jsonify({"success": True})


@app.route("/history/<name>")
def history(name):
    if "doctor" not in session:
        return jsonify({"error": "Unauthorized"}), 401

    patient = get_patient_by_name(name)
    if not patient:
        return jsonify({"history": []})
    return jsonify({"history": patient.get("history", [])})
# ── Run ─────────────────────────────────────────────

if __name__ == "__main__":
    app.run(debug=True)