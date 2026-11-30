from flask import Flask, jsonify, render_template, request
from PIL import UnidentifiedImageError

import predictor

ALLOWED = {"jpg", "jpeg", "png", "webp"}

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024   # 10 MB
models = predictor.load_models()   # sekali saat server start


@app.route("/")
def index():
    return render_template("landing.html")


@app.route("/predict", methods=["POST"])
def predict():
    f = request.files.get("image")
    if f is None or f.filename == "":
        return jsonify({"error": "Pilih foto daun terlebih dahulu."}), 400
    ext = f.filename.rsplit(".", 1)[-1].lower()
    if ext not in ALLOWED:
        return jsonify({"error": "Format harus jpg, jpeg, png, atau webp."}), 400
    try:
        hasil = predictor.predict(f.stream, models)
    except (UnidentifiedImageError, OSError):
        return jsonify({"error": "File bukan gambar yang valid atau rusak."}), 400
    return jsonify(hasil)


@app.errorhandler(413)
def terlalu_besar(_):
    return jsonify({"error": "Ukuran file maksimal 10 MB."}), 413


if __name__ == "__main__":
    app.run(debug=True)