from fastapi import FastAPI, Request
from pydantic import BaseModel
import numpy as np
from sklearn.ensemble import IsolationForest
import pymongo
import os
import random
import time

app = FastAPI()

# Connect to MongoDB
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/evoting")
client = pymongo.MongoClient(MONGO_URI)
db = client.get_database()
fraud_logs = db["fraud_logs"]

# Initialize a simple Isolation Forest model
# In a real scenario, this would be pre-trained on historical voting metadata
# and loaded from a file (e.g., using joblib).
model = IsolationForest(n_estimators=100, contamination=0.05, random_state=42)

# Generate some dummy "normal" training data (e.g., representing typical IP hashes, 
# session durations, and time between requests). 
# Features: [IP_hash_mod, session_duration, time_of_day]
dummy_normal_data = np.random.normal(loc=[50, 120, 12], scale=[10, 30, 4], size=(1000, 3))
model.fit(dummy_normal_data)

class VoteMetadata(BaseModel):
    voter_id: str
    election_id: str
    ip_address: str = "127.0.0.1"
    user_agent: str = "Unknown"

def extract_features(metadata: VoteMetadata):
    # Simplistic feature extraction for MVP demonstration
    ip_hash = hash(metadata.ip_address) % 100
    # Simulate a session duration and time of day based on randomness for demo purposes
    # In reality, this comes from the frontend
    session_duration = random.uniform(60, 300) 
    time_of_day = time.localtime().tm_hour
    
    # If a user is acting suspiciously (e.g. using a known bad User-Agent like curl)
    if "curl" in metadata.user_agent.lower() or "postman" in metadata.user_agent.lower():
        session_duration = 5 # bots are fast
    
    return np.array([[ip_hash, session_duration, time_of_day]])

@app.get("/")
def read_root():
    return {"status": "AI Fraud Detection service running"}

@app.post("/detect")
def detect_fraud(metadata: VoteMetadata):
    features = extract_features(metadata)
    
    # Predict (-1 is anomaly, 1 is normal)
    prediction = model.predict(features)[0]
    score = model.score_samples(features)[0]
    
    # Convert score to a pseudo-confidence percentage (0 to 1)
    # IsolationForest scores are negative. More negative = more anomalous.
    confidence = float(min(1.0, max(0.0, abs(score) / 2.0)))
    
    is_suspicious = bool(prediction == -1)

    # Log purely internally to the AI service (optional, backend also logs it)
    if is_suspicious:
        fraud_logs.insert_one({
            "voter_id": metadata.voter_id,
            "ip_address": metadata.ip_address,
            "confidence": confidence,
            "timestamp": time.time()
        })

    return {
        "suspicious": is_suspicious,
        "confidence": confidence,
        "message": "Anomaly detected" if is_suspicious else "Normal pattern"
    }