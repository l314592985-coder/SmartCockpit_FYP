"""Load both bundled task models without accessing the camera."""
from pathlib import Path
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
base=Path(__file__).resolve().parents[1]/"models"
with vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=python.BaseOptions(model_asset_path=str(base/"face_landmarker.task")))):
    print("Face task loaded.")
with vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(base_options=python.BaseOptions(model_asset_path=str(base/"hand_landmarker.task")))):
    print("Hand task loaded.")
