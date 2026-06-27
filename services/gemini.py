import os
import json
from google import genai
from dotenv import load_dotenv

load_dotenv()

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

PROMPT_TEMPLATE = """You are an experienced physician assistant helping to document medical consultations.

Given the following doctor-patient consultation transcript, extract and return a structured medical summary.
The transcript may be informal, incomplete, or have speech recognition errors — do your best to interpret it medically.

Return ONLY a valid JSON object with exactly these fields:
{{
  "Chief Complaint": "main reason for visit in one line (infer from symptoms if not stated)",
  "Symptoms": ["symptom1", "symptom2"],
  "Diagnosis": "probable diagnosis based on symptoms (infer if not explicitly stated)",
  "Medicines": ["medicine1 with dosage if mentioned"],
  "Tests": ["test1", "test2"],
  "Advice": "follow-up advice (suggest standard advice if not mentioned)"
}}

Rules:
- Return ONLY the JSON. No extra text, no markdown, no backticks.
- NEVER leave a field blank or use empty string "". Use "Not mentioned" for unknown fields.
- For Symptoms, Tests, Medicines use [] only if truly nothing related is said.
- Infer diagnosis from symptoms if doctor has not stated one explicitly.
- Paracetamol = fever/pain medicine. Fever + Paracetamol likely means Viral Fever.
- If patient says "no diabetes" note it under advice as "No known diabetes".

Transcript:
{transcript}"""


def generate_summary(transcript):
    try:
        print(f"[Gemini] Generating summary for transcript ({len(transcript)} chars)")

        prompt = PROMPT_TEMPLATE.format(transcript=transcript)

        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt
        )

        raw = response.text.strip()
        print(f"[Gemini] Raw response: {raw[:300]}")

        # Strip markdown fences if present
        if raw.startswith("```"):
            lines = raw.split("\n")
            lines = [l for l in lines if not l.startswith("```")]
            raw = "\n".join(lines).strip()

        summary = json.loads(raw)

        # Ensure no field is empty
        defaults = {
            "Chief Complaint": "Not mentioned",
            "Symptoms": [],
            "Diagnosis": "Not mentioned",
            "Medicines": [],
            "Tests": [],
            "Advice": "Follow up as needed"
        }
        for key, default in defaults.items():
            if not summary.get(key):
                summary[key] = default

        print(f"[Gemini] Summary: {summary}")
        return summary

    except json.JSONDecodeError as e:
        print(f"[Gemini JSON Error] {e}")
        print(f"[Gemini Raw] {response.text}")
        return None

    except Exception as e:
        print(f"[Gemini ERROR] {type(e).__name__}: {e}")
        import traceback
        traceback.print_exc()
        return None