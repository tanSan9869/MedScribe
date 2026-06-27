from pymongo import MongoClient
from dotenv import load_dotenv
import os

load_dotenv()

client = MongoClient(os.getenv("MONGO_URI"))
db = client["medscribe"]
patients_collection = db["patients"]

def get_all_patients():
    return list(patients_collection.find({}, {"_id": 0}))

def get_patient_by_name(name):
    return patients_collection.find_one({"name": name}, {"_id": 0})

def save_visit(name, age, transcript, summary):
    from datetime import datetime
    visit = {
        "date": datetime.now().strftime("%d %B %Y"),
        "transcript": transcript,
        "summary": summary
    }
    # If patient exists, push to history. Otherwise create new.
    existing = patients_collection.find_one({"name": name})
    if existing:
        patients_collection.update_one(
            {"name": name},
            {"$push": {"history": visit}}
        )
    else:
        patients_collection.insert_one({
            "name": name,
            "age": age,
            "history": [visit]
        })
    return True