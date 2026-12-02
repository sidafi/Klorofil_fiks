<p align="center">
  <img src="docs/banner.svg" alt="Klorofil: leaf type and health identification" width="100%">
</p>

<p align="center">
  <a href="README.md">🇮🇩 Bahasa Indonesia</a> &nbsp;|&nbsp; <b>🇬🇧 English</b>
</p>

<p align="center">
  <a href="https://agamgunata01.pythonanywhere.com"><img src="https://img.shields.io/badge/demo-live-2f7a1f?style=for-the-badge" alt="Live demo"></a>
  <img src="https://img.shields.io/badge/Python-3.13-195459?style=for-the-badge&logo=python&logoColor=white" alt="Python">
  <img src="https://img.shields.io/badge/Flask-3.1-0f3b3f?style=for-the-badge&logo=flask&logoColor=white" alt="Flask">
  <img src="https://img.shields.io/badge/TensorFlow-Keras-e39a3b?style=for-the-badge&logo=tensorflow&logoColor=white" alt="TensorFlow">
  <img src="https://img.shields.io/badge/TFLite-LiteRT-7db564?style=for-the-badge" alt="TFLite">
</p>

**Klorofil** is a web app that takes **one leaf photo** and answers two questions: **which plant** is it, and is the leaf **healthy or diseased**? When a model is not confident enough, the app says so instead of forcing a guess.

🌿 **Try it:** [agamgunata01.pythonanywhere.com](https://agamgunata01.pythonanywhere.com) (the interface is in Indonesian)

> Klorofil results are model estimates, not an expert diagnosis.

## Contents

[Screenshots](#-screenshots) · [How it works](#-how-it-works) · [Models](#-models) · [Data](#-data) · [Evaluation](#-evaluation) · [Leaf reading experiments](#-leaf-reading-experiments) · [Run it](#-run-it) · [Limitations](#-limitations) · [Team](#-team)

---

## 📸 Screenshots

| Home | Camera or gallery |
|:---:|:---:|
| ![Home](docs/screenshots/01-beranda.png) | ![Camera](docs/screenshots/02-kamera.png) |
| **Result: both models confident** | **Result: unsure about the plant type** |
| ![Healthy result](docs/screenshots/03-hasil-sehat.png) | ![Diseased result](docs/screenshots/04-hasil-sakit.png) |
| **Top three guesses** | **Recognized plant types** |
| ![Type detail](docs/screenshots/05-detail-jenis.png) | ![Type popup](docs/screenshots/06-popup-jenis.png) |

<details>
<summary>Tutorial and mobile view</summary>

| Tutorial and FAQ | Mobile |
|:---:|:---:|
| ![Tutorial](docs/screenshots/07-popup-tutorial.png) | <img src="docs/screenshots/08-ponsel.png" width="240" alt="Mobile view"> |

</details>

<sub>Screenshots were taken from a local run. The camera feed is simulated with a leaf photo. See <a href="#-photo-credits">Photo credits</a>.</sub>

---

## ⚙️ How it works

```mermaid
flowchart LR
    A["📷 Camera / gallery"] --> B["Flask<br/>POST /predict"]
    B --> C["predictor.py<br/>RGB → center crop → 128×128 → ÷255"]
    C --> D["Plant type model<br/>MobileNetV2, 9 classes"]
    C --> E["Health model<br/>CNN, 2 classes"]
    D --> F{"confidence ≥ 0.85?"}
    E --> G{"confidence ≥ 0.80?"}
    F --> H["📋 JSON result"]
    G --> H
```

Below the threshold, the UI shows **"Tidak dikenali"** (not recognized) for the plant type or **"Belum pasti"** (not sure) for the condition. Thresholds were chosen on validation data: the smallest value at which confident predictions reach at least 0.95 accuracy.

| Model | Threshold | Share of validation data that is confident | Accuracy when confident |
|---|:---:|:---:|:---:|
| Health | 0.80 | 82.3% | 0.964 |
| Plant type | 0.85 | 61.6% | 0.952 |

---

## 🧠 Models

| | Leaf health | Plant type |
|---|---|---|
| Approach | CNN built from scratch | MobileNetV2 transfer learning (ImageNet) |
| Classes | `sakit` (diseased), `sehat` (healthy) | `jagung` (maize), `jambu_biji` (guava), `kentang` (potato), `lainnya` (other), `mangga` (mango), `monstera`, `padi` (rice), `paprika_cabai` (pepper/chili), `tomat` (tomato) |
| Parameters | 423,010 | 2,269,513 |
| TFLite size | ~1.7 MB | ~8.9 MB |
| Training | 28 epochs (best: epoch 16) | 15 epochs + 20 epochs fine-tuning (best: epoch 30) |

**Health CNN:** 4 blocks of `Conv 3×3 (32, 64, 128, 256) → BatchNorm → ReLU → MaxPool`, then `GlobalAveragePooling → Dropout 0.4 → Dense 128 → Softmax 2`.

**Plant type model:** `Rescaling [-1, 1] → MobileNetV2 → GlobalAveragePooling → Dropout 0.3 → Softmax 9`. Phase 1 trains only the head (Adam 1e-3). Phase 2 unfreezes the top 40 layers, keeping BatchNorm frozen (Adam 1e-5).

Training augmentation: horizontal and vertical flip, rotation, zoom, and contrast (0.1 each).

---

## 🗂️ Data

Five sources: **PlantVillage**, **Leaves Healthy or Diseased**, **Rice Leaf Diseases**, **PlantDoc**, and **iNaturalist**.

| Dataset | Train | Validation | Test | Total |
|---|---:|---:|---:|---:|
| Health (2 classes) | 33,323 | 5,708 | 5,708 | **44,739** |
| Plant type (9 classes) | 8,929 | 1,893 | 1,924 | **12,746** |

- The split was made **before** augmentation and is recorded in [`training/manifest/`](training/manifest/), so it can be reproduced.
- The health training set includes 6,690 **background-replacement** images: leaves are segmented from plain backgrounds in HSV color space, then pasted onto blurred field-photo crops or color gradients, so the model does not memorize backgrounds.
- Raw datasets are not stored in this repository.

---

## 📊 Evaluation

Pass criteria (macro F1) were fixed **before** training.

| Model | Required val / test | Validation | **Test** | Test accuracy | Status |
|---|:---:|:---:|:---:|:---:|:---:|
| Health | ≥ 0.885 / ≥ 0.873 | 0.8913 | **0.8867** | 90.4% | ✅ |
| Plant type | ≥ 0.793 / ≥ 0.784 | 0.8199 | **0.8077** | 79.7% | ✅ |

### Confusion matrices (test data)

| Health | Plant type |
|:---:|:---:|
| <img src="training/hasil/kesehatan/cm_test.png" width="380" alt="Health confusion matrix"> | <img src="training/hasil/jenis/cm_test.png" width="460" alt="Plant type confusion matrix"> |

### Classification reports

<details open>
<summary><b>Health model</b></summary>

```text
              precision    recall  f1-score   support

       sakit     0.9721    0.8932    0.9310      4137
       sehat     0.7682    0.9325    0.8424      1571

    accuracy                         0.9040      5708
   macro avg     0.8702    0.9128    0.8867      5708
weighted avg     0.9160    0.9040    0.9066      5708
```

</details>

<details>
<summary><b>Plant type model</b></summary>

```text
               precision    recall  f1-score   support

       jagung     0.8649    0.8000    0.8312       120
   jambu_biji     0.8350    0.7611    0.7963       113
      kentang     0.8400    0.8400    0.8400       300
      lainnya     0.5558    0.7300    0.6311       300
       mangga     0.8958    0.7611    0.8230       113
     monstera     0.8030    0.8833    0.8413       300
         padi     0.9118    0.7949    0.8493        78
paprika_cabai     0.8983    0.8833    0.8908       300
        tomat     0.8899    0.6733    0.7666       300

     accuracy                         0.7968      1924
    macro avg     0.8327    0.7919    0.8077      1924
 weighted avg     0.8142    0.7968    0.8004      1924
```

</details>

### Training history

<details>
<summary>Loss and accuracy curves</summary>

**Health**

![Health training history](training/hasil/kesehatan/history.png)

**Plant type** (the dashed line marks the start of fine-tuning)

![Plant type training history](training/hasil/jenis/history.png)

</details>

### Test accuracy by data source

| Source | Health | Plant type |
|---|:---:|:---:|
| PlantVillage (studio) | 96.6% | 98.2% |
| Leaves | 95.0% | 98.5% |
| Rice (only 18 images) | 100% | 94.4% |
| iNaturalist (field) | 80.0% | 77.9% |
| iNaturalist, plant-type only (field) | – | 64.1% |
| PlantDoc (field) | 73.8% | 65.0% |

---

## 🍃 Leaf reading experiments

These field photos come from the **test set** (never used for training) and were run through `predictor.py`. Images are center-cropped and downscaled.

> The examples were **hand-picked** to show successes, doubts, and failures. They are not an evaluation; the official numbers are above.

### Plant type

| | | | |
|:---:|:---:|:---:|:---:|
| <img src="docs/contoh/jenis_monstera.jpg" width="200"> | <img src="docs/contoh/jenis_padi.jpg" width="200"> | <img src="docs/contoh/jenis_paprika.jpg" width="200"> | <img src="docs/contoh/jenis_jambu.jpg" width="200"> |
| ✅ **Monstera** 100% | ✅ **Rice** 99% | ✅ **Pepper/chili** 99% | ✅ **Guava** 98% |
| <img src="docs/contoh/jenis_kentang.jpg" width="200"> | <img src="docs/contoh/jenis_jagung_ragu.jpg" width="200"> | <img src="docs/contoh/jenis_salah.jpg" width="200"> | |
| ✅ **Potato** 91% | 🤔 Maize 65%, below threshold: **"not recognized"** | ❌ Potato predicted as **"other"** at 87% | |

### Leaf condition

| | | | |
|:---:|:---:|:---:|:---:|
| <img src="docs/contoh/sakit_1.jpg" width="200"> | <img src="docs/contoh/sakit_2.jpg" width="200"> | <img src="docs/contoh/sakit_3.jpg" width="200"> | <img src="docs/contoh/sakit_lolos.jpg" width="200"> |
| ✅ **Diseased** 100% | ✅ **Diseased** 100% | ✅ **Diseased** 99% | ❌ Diseased leaf predicted **healthy** at 94% |

The last one is the riskiest kind of error: on the test set, **442 of 4,137** diseased leaves (10.7%) were predicted as healthy.

---

## 🚀 Run it

**Requirements:** Python (tested with 3.13 on Windows) and Git.

```bash
git clone https://github.com/sidafi/Klorofil.git
cd Klorofil
python -m venv .venv
```

Activate the virtual environment:

```bash
# Windows (PowerShell)
.venv\Scripts\Activate.ps1

# macOS / Linux
source .venv/bin/activate
```

Install and start:

```bash
pip install -r requirements.txt
python app.py
```

Open **http://127.0.0.1:5000**. The models are included in `model/`, so no training is needed. Browser cameras only work on `localhost` or HTTPS.

> `python app.py` runs Flask in debug mode for local development. Do not use it as a public server.

### From the terminal

```bash
python predictor.py docs/contoh/sakit_1.jpg
```

### API

`POST /predict` as `multipart/form-data` with an `image` field (`jpg`, `jpeg`, `png`, or `webp`, up to 10 MB).

```bash
curl -F "image=@docs/contoh/jenis_monstera.jpg" http://127.0.0.1:5000/predict
```

```json
{
  "dummy": false,
  "jenis": {
    "label": "monstera",
    "confidence": 0.9989,
    "yakin": true,
    "top3": [["monstera", 0.9989], ["lainnya", 0.001], ["mangga", 0.0001]]
  },
  "kesehatan": { "label": "sehat", "confidence": 0.9962, "yakin": true }
}
```

`jenis` is the plant type, `kesehatan` is the health result, and `yakin` means "confident". If model files are missing, the API returns a sample result with `"dummy": true`.

### Retraining

See [`training/README.md`](training/README.md) (in Indonesian): build the data with `persiapan_data.ipynb`, then train on Google Colab (T4 GPU) with `training_kesehatan.ipynb` and `training_jenis.ipynb`.

---

## 📁 Project layout

```text
.
├── app.py                 Flask server and /predict endpoint
├── predictor.py           preprocessing and inference for both models
├── requirements.txt
├── model/                 TFLite models and label lists
├── templates/             web page
├── static/                CSS and JavaScript
├── docs/                  README images
└── training/
    ├── persiapan_data.ipynb
    ├── training_kesehatan.ipynb
    ├── training_jenis.ipynb
    ├── manifest/          data list, splits, iNaturalist attribution
    └── hasil/             histories, confusion matrices, reports
```

---

## ⚠️ Limitations

- **Field photos are much harder** than plain-background studio photos (see the per-source table).
- The health model **leans toward "healthy"**: precision for the healthy class is only 0.768.
- The `lainnya` (other, F1 0.63) and `tomat` (tomato, F1 0.77) classes are the weakest.
- A model can be **very confident and still wrong**.
- The benefit of background replacement has not been compared against training without it.

**Next steps:** more field photos, fewer diseased leaves passing as healthy, and confidence calibration.

---

## 👥 Team

Final project for the Artificial Intelligence course, Group 1, Industrial Informatics Engineering Technology study program, **Politeknik Manufaktur Bandung** (2026).

<table align="center">
  <tr>
    <td align="center" width="260">
      <a href="https://github.com/Trisz16"><img src="https://github.com/Trisz16.png?size=120" width="100" alt="Agam Gunata"><br><b>Agam Gunata</b></a><br>
      Backend and deployment<br><sub>@Trisz16</sub>
    </td>
    <td align="center" width="260">
      <a href="https://github.com/Hafshiam"><img src="https://github.com/Hafshiam.png?size=120" width="100" alt="Azfa Hafshiam Dilaga"><br><b>Azfa Hafshiam Dilaga</b></a><br>
      Frontend and design<br><sub>@Hafshiam</sub>
    </td>
    <td align="center" width="260">
      <a href="https://github.com/sidafi"><img src="https://github.com/sidafi.png?size=120" width="100" alt="Muhammad Daffi Izzuddin"><br><b>Muhammad Daffi Izzuddin</b></a><br>
      AI: data and models<br><sub>@sidafi</sub>
    </td>
  </tr>
</table>

---

## 🙏 Data sources and licensing

- PlantVillage: Hughes & Salathé, [arXiv:1511.08060](https://arxiv.org/abs/1511.08060)
- PlantDoc: Singh et al., [arXiv:1911.10317](https://arxiv.org/abs/1911.10317)
- Leaves Healthy or Diseased and Rice Leaf Diseases: Kaggle
- iNaturalist: Creative Commons photos, full attribution in [`atribusi_inaturalist.csv`](training/manifest/atribusi_inaturalist.csv). Most are non-commercial (CC BY-NC).
- Architecture: [MobileNetV2](https://arxiv.org/abs/1801.04381) (Sandler et al.)

Datasets remain under their owners' licenses. This repository is for academic purposes.

### 📷 Photo credits

Example photos and photos shown in screenshots are from iNaturalist, licensed [CC BY](https://creativecommons.org/licenses/by/4.0/), cropped and downscaled.

| File | Photographer |
|---|---|
| `jenis_monstera` (also the healthy-result screenshot) | [Paulo C. O. Cunha](https://www.inaturalist.org/observations/292486035) |
| `jenis_padi` | [James Fowler](https://www.inaturalist.org/observations/399533287) |
| `jenis_paprika` | [Chet Burrier](https://www.inaturalist.org/observations/405944235) |
| `jenis_jambu` | [Dan Vickers](https://www.inaturalist.org/observations/412313618) |
| `jenis_kentang` | [Ian Wright](https://www.inaturalist.org/observations/403240582) |
| `jenis_jagung_ragu` | [Dalton Watt](https://www.inaturalist.org/observations/370923543) |
| `jenis_salah` | [Frank Ashwood](https://www.inaturalist.org/observations/400290204) |
| `sakit_1` (also the camera screenshot) | [Jason Grant](https://www.inaturalist.org/observations/86112369) |
| `sakit_2` | [River Ahlquist](https://www.inaturalist.org/observations/125251321) |
| `sakit_3` (also the diseased and detail screenshots) | [kedgehog](https://www.inaturalist.org/observations/357719698) |
| `sakit_lolos` | [Sinéad Tuttle-Lerner](https://www.inaturalist.org/observations/169520122) |

<p align="center"><sub>Grown with 🌱 by Group 1</sub></p>
