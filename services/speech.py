import os
import base64
from google import genai
from google.genai import types
from dotenv import load_dotenv

load_dotenv()

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

def transcribe_audio(audio_path):
    try:
        print(f"[Gemini STT] Reading audio: {audio_path}")
        print(f"[Gemini STT] File exists: {os.path.exists(audio_path)}")
        print(f"[Gemini STT] File size: {os.path.getsize(audio_path)} bytes")

        with open(audio_path, "rb") as f:
            audio_bytes = f.read()

        # Detect mime type from extension
        ext = os.path.splitext(audio_path)[1].lower()
        mime_map = {
            ".webm": "audio/webm",
            ".wav":  "audio/wav",
            ".mp3":  "audio/mpeg",
        }
        mime_type = mime_map.get(ext, "audio/webm")
        print(f"[Gemini STT] Using mime type: {mime_type}")

        print("[Gemini STT] Sending to Gemini...")

        response = client.models.generate_content(
            model="gemini-1.5-flash-latest",
            contents=[
                types.Content(parts=[
                    types.Part(
                        inline_data=types.Blob(
                            mime_type=mime_type,
                            data=audio_bytes
                        )
                    ),
                    types.Part(text="""Transcribe this medical consultation audio exactly as spoken.
Return ONLY the transcribed text, nothing else.
No timestamps, no labels, no formatting.
Just the plain spoken words.""")
                ])
            ]
        )

        transcript = response.text.strip()
        print(f"[Gemini STT] Transcript: '{transcript}'")
        return transcript if transcript else None

    except Exception as e:
        print(f"[Gemini STT ERROR] {type(e).__name__}: {e}")
        import traceback
        traceback.print_exc()
        return None