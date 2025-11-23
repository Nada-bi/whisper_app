from fastapi import FastAPI, File, UploadFile, Form, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.responses import HTMLResponse, JSONResponse
import whisper
import subprocess
from pathlib import Path
import uuid
import os
import asyncio
from typing import Optional

app = FastAPI(title="Whisper Transcription API")

# Configuration
AUDIO_DIR = Path("audio")
TRANSCRIPTS_DIR = Path("transcripts")
MODEL_NAME = "base"

# Créer les dossiers nécessaires
AUDIO_DIR.mkdir(exist_ok=True)
TRANSCRIPTS_DIR.mkdir(exist_ok=True)

# Monter les fichiers statiques et templates
app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")

# Variable globale pour le modèle
model = None

def check_ffmpeg():
    """Vérifie que ffmpeg est accessible."""
    try:
        subprocess.run(["ffmpeg", "-version"], check=True, 
                      stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return True
    except Exception:
        return False

async def load_model():
    """Charge le modèle Whisper de manière asynchrone."""
    global model
    print(f"🟦 Chargement du modèle Whisper '{MODEL_NAME}'...")
    model = whisper.load_model(MODEL_NAME)
    print("✔ Modèle chargé.")

@app.on_event("startup")
async def startup_event():
    """Charge le modèle au démarrage de l'application."""
    await load_model()

@app.get("/", response_class=HTMLResponse)
async def read_root(request: Request):
    """Page d'accueil avec l'interface de transcription."""
    return templates.TemplateResponse("index.html", {"request": request})

@app.post("/transcribe/")
async def transcribe_audio(file: UploadFile = File(...)):
    """Endpoint pour transcrire un fichier audio uploadé."""
    try:
        # Générer un nom de fichier unique
        file_extension = Path(file.filename).suffix
        unique_filename = f"{uuid.uuid4()}{file_extension}"
        file_path = AUDIO_DIR / unique_filename
        
        # Sauvegarder le fichier uploadé
        content = await file.read()
        with open(file_path, "wb") as f:
            f.write(content)
        
        print(f"🎧 Transcription : {file.filename}")
        
        # Transcrire avec Whisper
        result = model.transcribe(str(file_path))
        text = result.get("text", "").strip()
        
        # Sauvegarder la transcription
        transcript_filename = f"{file_path.stem}.txt"
        transcript_path = TRANSCRIPTS_DIR / transcript_filename
        
        with open(transcript_path, "w", encoding="utf-8") as f:
            f.write(text)
        
        print(f"✔ Transcription terminée : {transcript_path}")
        
        return JSONResponse({
            "status": "success",
            "filename": file.filename,
            "transcription": text,
            "transcript_file": transcript_filename
        })
        
    except Exception as e:
        print(f"✖ Erreur lors de la transcription : {e}")
        return JSONResponse({
            "status": "error",
            "message": f"Erreur lors de la transcription : {str(e)}"
        }, status_code=500)

@app.get("/transcripts/")
async def list_transcripts():
    """Liste tous les fichiers de transcription disponibles."""
    try:
        transcripts = []
        for file_path in TRANSCRIPTS_DIR.glob("*.txt"):
            with open(file_path, "r", encoding="utf-8") as f:
                content = f.read()
            transcripts.append({
                "filename": file_path.name,
                "content": content,
                "size": len(content)
            })
        
        return JSONResponse({
            "status": "success",
            "transcripts": transcripts
        })
    except Exception as e:
        return JSONResponse({
            "status": "error",
            "message": str(e)
        }, status_code=500)

@app.get("/health/")
async def health_check():
    """Endpoint de vérification de l'état du service."""
    ffmpeg_status = check_ffmpeg()
    model_status = model is not None
    
    return {
        "status": "healthy" if (ffmpeg_status and model_status) else "degraded",
        "ffmpeg_available": ffmpeg_status,
        "model_loaded": model_status,
        "model_name": MODEL_NAME
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000) 