# VeriSign AI — Handwriting & Signature Verification System

[![Python](https://img.shields.io/badge/Python-3.10%E2%80%933.12-3776AB?logo=python&logoColor=white)](requirements.txt)
[![Flask](https://img.shields.io/badge/Backend-Flask_3-000000?logo=flask&logoColor=white)](app.py)
[![TensorFlow](https://img.shields.io/badge/Deep_Learning-Keras_Siamese_CNN-FF6F00?logo=tensorflow&logoColor=white)](train_model.py)
[![SQLite](https://img.shields.io/badge/Database-SQLite-003B57?logo=sqlite&logoColor=white)](app.py)

**VeriSign AI** is an offline-capable signature and handwriting verification system. It pairs a Flask web dashboard and SQLite persistence layer with a TensorFlow/Keras Siamese neural network (`signature_verification_model.keras`) and a deterministic stroke-analysis pipeline to classify query signatures as **Genuine**, **Suspicious**, or **Forged**.

---

## How Verification Works

1. **Adaptive Ink Extraction (`extract_signature_canvas`)**:
   - Converts uploaded scans or phone photos to grayscale and resizes large images for consistent processing.
   - Uses background suppression (`ImageFilter.BoxBlur`) for uneven lighting/shadows or direct thresholding for clean white scans.
   - Tightly crops to the ink bounding box and centers the signature onto a `128x128` normalized canvas.
2. **Multi-Metric Similarity & Risk Scoring (`compute_advanced_similarity`)**:
   - Evaluates projection profiles, zoning densities, IoU overlap, aspect ratio, and center-of-gravity alignment alongside Siamese model warmup (`L1Distance` custom layer).
   - Maps the resulting similarity percentage (`5.0%`–`99.2%`) into three risk tiers:

| Similarity Score | Status | Risk Level | Indicator |
| :--- | :--- | :--- | :--- |
| `>= 80.0%` | `Genuine` | `Low Risk` | Green |
| `50.0% – 79.9%` | `Suspicious` | `Medium Risk` | Yellow |
| `< 50.0%` | `Forged` | `High Risk` | Red |

3. **Stroke Feature Breakdown**: Reports per-check scores for `stroke_width`, `slant`, `pressure_variation`, `spacing`, and `loop_patterns`, and logs every verification to `instance/signatures.db`.

---

## Directory Structure

```text
handwriting_verification_system/
├── app.py                     # Flask app, SQLite schema, image preprocessing & REST APIs (Port 5001)
├── train_model.py             # Synthetic Bézier signature generator & Keras Siamese CNN trainer
├── feature_extraction.py      # OpenCV geometric/morphological signature descriptor extractor
├── database_manager.py        # Database helper utilities
├── test_app.py                # End-to-end Flask test client check (registration + verification)
├── requirements.txt           # tensorflow-cpu, flask, pillow, numpy
├── LAUNCH.bat                 # Primary Windows launcher (uses portable_python or system Python)
├── run.bat / setup_and_run.bat / stop_app.bat
├── models/
│   └── signature_verification_model.keras
├── dataset/                   # Genuine & forged user signature samples
├── instance/
│   └── signatures.db          # SQLite database (users & verifications tables)
├── templates/
│   └── index.html             # Bootstrap 5 dashboard (Overview, Register User, History Logs)
├── static/
│   ├── css/style.css
│   ├── js/main.js
│   └── uploads/               # Stored reference (ref_*) and query (qry_*) images
└── portable_python/           # Self-contained Windows Python runtime
```

---

## Installation & Usage

### Windows Portable Launch (No Python Install Needed)

Double-click **`LAUNCH.bat`** (or `run.bat`). It automatically detects `portable_python\python.exe` (falling back to system `python` or `py`), starts the Flask server on **`http://127.0.0.1:5001`**, and opens your browser.

To terminate the background server on port `5001`, run **`stop_app.bat`**.

### Standard Python Environment

```bash
pip install -r requirements.txt
python app.py
```

Then navigate to **`http://127.0.0.1:5001`**.

### Retraining & Verification Tests

- **Regenerate synthetic dataset & retrain the Siamese CNN**:
  ```bash
  python train_model.py
  ```
- **Run API integration check** (uses `dataset/genuine/user_1_1.png`):
  ```bash
  python test_app.py
  ```

---

## Environment Variables

`app.py` configures the following runtime environment variables automatically:

- `KERAS_HOME` — defaults to `./.keras` inside the project directory
- `TF_ENABLE_ONEDNN_OPTS` — set to `0`
- `TF_CPP_MIN_LOG_LEVEL` — set to `2`

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Renders the VeriSign AI dashboard |
| `POST` | `/api/users` | Multipart form (`name`, `reference_image`) to enroll a reference signature |
| `GET` | `/api/users` | Lists all enrolled users |
| `POST` | `/api/verify` | Multipart form (`user_id`, `query_image`) returning similarity, risk level, status, and stroke metrics |
| `GET` | `/api/history` | Returns verification audit logs joined with user names |
| `GET` | `/api/stats` | Returns aggregate counts (users, genuine/forged/suspicious, risk tiers, average confidence) |
