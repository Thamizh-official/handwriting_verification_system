===================================================
VeriSign AI - Handwriting & Signature Verification
===================================================

This project uses a Siamese Convolutional Neural Network (CNN) built on TensorFlow
to verify signatures and handwriting patterns.

---------------------------------------------------
HOW TO RUN THIS ON A NEW PC:
---------------------------------------------------

STEP 1: Download & Install Python
- Go to https://www.python.org/downloads/
- Download Python (Version 3.10, 3.11, or 3.12 is recommended).
- Run the installer.
- CRITICAL: Make sure to check the box "Add Python to PATH" on the first screen of the installation.

STEP 2: Run Setup
- Double-click the "setup_and_run.bat" file in this folder.
- This will automatically:
  1. Create a local virtual environment (.venv)
  2. Install all required dependencies (TensorFlow, Flask, Pillow, NumPy)
  3. Start the backend server in the background
  4. Open your default web browser to the dashboard (http://127.0.0.1:5000)

---------------------------------------------------
NOTE FOR PENDRIVE TRANSFERS:
---------------------------------------------------
When copying this project to a pendrive to run on another computer:
- DO NOT copy the ".venv" folder. Virtual environments are PC-specific and contain hardcoded paths.
- The "setup_and_run.bat" script will automatically rebuild a fresh ".venv" on the new PC in one click!
- The pre-trained model file in "models/signature_verification_model.keras" WILL be copied over and run immediately (no retraining needed!).
