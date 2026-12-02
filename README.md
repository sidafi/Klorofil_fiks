<p align="center">
  <img src="docs/banner.svg" alt="Klorofil: identifikasi jenis dan status kesehatan daun" width="100%">
</p>

<p align="center">
  <b>🇮🇩 Bahasa Indonesia</b> &nbsp;|&nbsp; <a href="README.en.md">🇬🇧 English</a>
</p>

<p align="center">
  <a href="https://agamgunata01.pythonanywhere.com"><img src="https://img.shields.io/badge/demo-online-2f7a1f?style=for-the-badge" alt="Demo online"></a>
  <img src="https://img.shields.io/badge/Python-3.13-195459?style=for-the-badge&logo=python&logoColor=white" alt="Python">
  <img src="https://img.shields.io/badge/Flask-3.1-0f3b3f?style=for-the-badge&logo=flask&logoColor=white" alt="Flask">
  <img src="https://img.shields.io/badge/TensorFlow-Keras-e39a3b?style=for-the-badge&logo=tensorflow&logoColor=white" alt="TensorFlow">
  <img src="https://img.shields.io/badge/TFLite-LiteRT-7db564?style=for-the-badge" alt="TFLite">
</p>

**Klorofil** adalah aplikasi web yang menerima **satu foto daun**, lalu menjawab dua hal: **tanaman apa** itu, dan apakah daunnya **sehat atau sakit**. Kalau model tidak cukup yakin, aplikasi mengatakannya terus terang dan tidak memaksakan tebakan.

🌿 **Coba langsung:** [agamgunata01.pythonanywhere.com](https://agamgunata01.pythonanywhere.com)

> Hasil Klorofil hanya perkiraan model, bukan diagnosis ahli.

## Daftar isi

[Tampilan](#-tampilan) · [Cara kerja](#-cara-kerja) · [Model](#-model) · [Data](#-data) · [Hasil evaluasi](#-hasil-evaluasi) · [Percobaan membaca daun](#-percobaan-membaca-daun) · [Menjalankan proyek](#-menjalankan-proyek) · [Keterbatasan](#-keterbatasan) · [Tim](#-tim)

---

## 📸 Tampilan

| Beranda | Kamera atau galeri |
|:---:|:---:|
| ![Beranda](docs/screenshots/01-beranda.png) | ![Kamera](docs/screenshots/02-kamera.png) |
| **Hasil: keduanya yakin** | **Hasil: model ragu soal jenis** |
| ![Hasil sehat](docs/screenshots/03-hasil-sehat.png) | ![Hasil sakit](docs/screenshots/04-hasil-sakit.png) |
| **Detail tiga tebakan teratas** | **Jenis yang dikenali** |
| ![Detail jenis](docs/screenshots/05-detail-jenis.png) | ![Pop up jenis](docs/screenshots/06-popup-jenis.png) |

<details>
<summary>Tutorial dan tampilan ponsel</summary>

| Tutorial dan FAQ | Ponsel |
|:---:|:---:|
| ![Tutorial](docs/screenshots/07-popup-tutorial.png) | <img src="docs/screenshots/08-ponsel.png" width="240" alt="Tampilan ponsel"> |

</details>

<sub>Screenshot diambil dari aplikasi yang dijalankan lokal. Gambar kamera disimulasikan dari foto daun. Kredit foto ada di bagian <a href="#-kredit-foto">Kredit foto</a>.</sub>

---

## ⚙️ Cara kerja

```mermaid
flowchart LR
    A["📷 Kamera / galeri"] --> B["Flask<br/>POST /predict"]
    B --> C["predictor.py<br/>RGB → crop tengah → 128×128 → ÷255"]
    C --> D["Model jenis<br/>MobileNetV2, 9 kelas"]
    C --> E["Model kesehatan<br/>CNN, 2 kelas"]
    D --> F{"keyakinan ≥ 0,85?"}
    E --> G{"keyakinan ≥ 0,80?"}
    F --> H["📋 Hasil JSON"]
    G --> H
```

Kalau keyakinan di bawah ambang, tampilan menunjukkan **"Tidak dikenali"** (jenis) atau **"Belum pasti"** (kondisi). Ambang dipilih memakai data validasi: nilai terkecil yang membuat akurasi prediksi yakin mencapai minimal 0,95.

| Model | Ambang | Porsi data validasi yang yakin | Akurasi saat yakin |
|---|:---:|:---:|:---:|
| Kesehatan | 0,80 | 82,3% | 0,964 |
| Jenis | 0,85 | 61,6% | 0,952 |

---

## 🧠 Model

| | Kesehatan daun | Jenis tanaman |
|---|---|---|
| Pendekatan | CNN dibangun dari nol | Transfer learning MobileNetV2 (ImageNet) |
| Kelas | `sakit`, `sehat` | `jagung`, `jambu_biji`, `kentang`, `lainnya`, `mangga`, `monstera`, `padi`, `paprika_cabai`, `tomat` |
| Parameter | 423.010 | 2.269.513 |
| Ukuran TFLite | ±1,7 MB | ±8,9 MB |
| Pelatihan | 28 epoch (terbaik: epoch 16) | 15 epoch + 20 epoch fine-tuning (terbaik: epoch 30) |

**CNN kesehatan:** 4 blok `Conv 3×3 (32, 64, 128, 256) → BatchNorm → ReLU → MaxPool`, lalu `GlobalAveragePooling → Dropout 0,4 → Dense 128 → Softmax 2`.

**Model jenis:** `Rescaling [-1, 1] → MobileNetV2 → GlobalAveragePooling → Dropout 0,3 → Softmax 9`. Fase 1 hanya melatih lapisan akhir (Adam 1e-3). Fase 2 membuka 40 layer teratas dengan BatchNorm tetap beku (Adam 1e-5).

Augmentasi saat training: flip horizontal dan vertikal, rotasi, zoom, dan kontras (masing-masing 0,1).

---

## 🗂️ Data

Lima sumber: **PlantVillage**, **Leaves Healthy or Diseased**, **Rice Leaf Diseases**, **PlantDoc**, dan **iNaturalist**.

| Dataset | Train | Validasi | Test | Total |
|---|---:|---:|---:|---:|
| Kesehatan (2 kelas) | 33.323 | 5.708 | 5.708 | **44.739** |
| Jenis (9 kelas) | 8.929 | 1.893 | 1.924 | **12.746** |

- Pembagian dilakukan **sebelum** augmentasi, dan tercatat di [`training/manifest/`](training/manifest/) sehingga bisa diulang.
- Train kesehatan memuat 6.690 citra **augmentasi ganti latar**: daun dipisahkan dari latar polos lewat ruang warna HSV, lalu ditempel ke potongan foto lapangan yang diburamkan atau gradien warna. Tujuannya agar model tidak menghafal latar.
- Dataset mentah tidak disimpan di repo.

---

## 📊 Hasil evaluasi

Syarat kelulusan (macro F1) ditetapkan **sebelum** training.

| Model | Syarat val / test | Validasi | **Test** | Akurasi test | Status |
|---|:---:|:---:|:---:|:---:|:---:|
| Kesehatan | ≥ 0,885 / ≥ 0,873 | 0,8913 | **0,8867** | 90,4% | ✅ |
| Jenis | ≥ 0,793 / ≥ 0,784 | 0,8199 | **0,8077** | 79,7% | ✅ |

### Confusion matrix (data test)

| Kesehatan | Jenis |
|:---:|:---:|
| <img src="training/hasil/kesehatan/cm_test.png" width="380" alt="Confusion matrix kesehatan"> | <img src="training/hasil/jenis/cm_test.png" width="460" alt="Confusion matrix jenis"> |

### Classification report

<details open>
<summary><b>Model kesehatan</b></summary>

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
<summary><b>Model jenis</b></summary>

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

### Riwayat pelatihan

<details>
<summary>Grafik loss dan akurasi</summary>

**Kesehatan**

![Riwayat pelatihan kesehatan](training/hasil/kesehatan/history.png)

**Jenis** (garis putus-putus menandai awal fine-tuning)

![Riwayat pelatihan jenis](training/hasil/jenis/history.png)

</details>

### Akurasi per sumber data (test)

| Sumber | Kesehatan | Jenis |
|---|:---:|:---:|
| PlantVillage (studio) | 96,6% | 98,2% |
| Leaves | 95,0% | 98,5% |
| Rice (hanya 18 citra) | 100% | 94,4% |
| iNaturalist (lapangan) | 80,0% | 77,9% |
| iNaturalist khusus jenis (lapangan) | – | 64,1% |
| PlantDoc (lapangan) | 73,8% | 65,0% |

---

## 🍃 Percobaan membaca daun

Foto berikut berasal dari **data test** (tidak dipakai melatih model), diambil di lapangan, dan dijalankan lewat `predictor.py`. Gambar sudah dipotong persegi di tengah dan diperkecil.

> Contoh ini **dipilih** untuk memperlihatkan keberhasilan, keraguan, dan kegagalan. Ini bukan evaluasi; angka resmi ada di bagian sebelumnya.

### Jenis tanaman

| | | | |
|:---:|:---:|:---:|:---:|
| <img src="docs/contoh/jenis_monstera.jpg" width="200"> | <img src="docs/contoh/jenis_padi.jpg" width="200"> | <img src="docs/contoh/jenis_paprika.jpg" width="200"> | <img src="docs/contoh/jenis_jambu.jpg" width="200"> |
| ✅ **Monstera** 100% | ✅ **Padi** 99% | ✅ **Paprika/cabai** 99% | ✅ **Jambu biji** 98% |
| <img src="docs/contoh/jenis_kentang.jpg" width="200"> | <img src="docs/contoh/jenis_jagung_ragu.jpg" width="200"> | <img src="docs/contoh/jenis_salah.jpg" width="200"> | |
| ✅ **Kentang** 91% | 🤔 Jagung 65%, di bawah ambang: **"Tidak dikenali"** | ❌ Kentang ditebak **"lainnya"** 87% | |

### Kondisi daun

| | | | |
|:---:|:---:|:---:|:---:|
| <img src="docs/contoh/sakit_1.jpg" width="200"> | <img src="docs/contoh/sakit_2.jpg" width="200"> | <img src="docs/contoh/sakit_3.jpg" width="200"> | <img src="docs/contoh/sakit_lolos.jpg" width="200"> |
| ✅ **Sakit** 100% | ✅ **Sakit** 100% | ✅ **Sakit** 99% | ❌ Daun sakit ditebak **sehat** 94% |

Contoh terakhir adalah jenis kesalahan yang paling berisiko: pada data test, **442 dari 4.137** daun sakit (10,7%) ditebak sehat.

---

## 🚀 Menjalankan proyek

**Kebutuhan:** Python (sudah diuji dengan 3.13 di Windows) dan Git.

```bash
git clone https://github.com/sidafi/Klorofil.git
cd Klorofil
python -m venv .venv
```

Aktifkan virtual environment:

```bash
# Windows (PowerShell)
.venv\Scripts\Activate.ps1

# macOS / Linux
source .venv/bin/activate
```

Pasang dependensi, lalu jalankan:

```bash
pip install -r requirements.txt
python app.py
```

Buka **http://127.0.0.1:5000**. Model sudah ada di folder `model/`, jadi tidak perlu training ulang. Kamera browser hanya aktif di `localhost` atau HTTPS.

> `python app.py` menjalankan mode debug Flask untuk pengembangan lokal. Jangan dipakai sebagai server publik.

### Coba lewat terminal

```bash
python predictor.py docs/contoh/sakit_1.jpg
```

### API

`POST /predict` dengan `multipart/form-data`, field `image` (`jpg`, `jpeg`, `png`, atau `webp`, maksimal 10 MB).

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

Kalau berkas model tidak lengkap, API mengembalikan contoh hasil dengan `"dummy": true`.

### Melatih ulang model

Langkah lengkap ada di [`training/README.md`](training/README.md): siapkan data dengan `persiapan_data.ipynb`, lalu latih di Google Colab (GPU T4) dengan `training_kesehatan.ipynb` dan `training_jenis.ipynb`.

---

## 📁 Struktur proyek

```text
.
├── app.py                 server Flask dan endpoint /predict
├── predictor.py           pra-pemrosesan dan inferensi dua model
├── requirements.txt
├── model/                 model TFLite dan daftar label
├── templates/             halaman web
├── static/                CSS dan JavaScript
├── docs/                  gambar untuk README
└── training/
    ├── persiapan_data.ipynb
    ├── training_kesehatan.ipynb
    ├── training_jenis.ipynb
    ├── manifest/          daftar data, split, dan atribusi iNaturalist
    └── hasil/             riwayat, confusion matrix, report
```

---

## ⚠️ Keterbatasan

- **Foto lapangan jauh lebih sulit** daripada foto studio berlatar polos (lihat tabel per sumber).
- Model kesehatan **condong menebak sehat**: precision kelas `sehat` hanya 0,768.
- Kelas `lainnya` (F1 0,63) dan `tomat` (F1 0,77) paling lemah.
- Model bisa **sangat yakin saat salah**.
- Manfaat augmentasi ganti latar belum dibandingkan dengan training tanpa augmentasi tersebut.

**Pengembangan berikutnya:** menambah foto lapangan, mengurangi daun sakit yang lolos sebagai sehat, dan mengkalibrasi tingkat keyakinan.

---

## 👥 Tim

Proyek UAS mata kuliah Kecerdasan Buatan, Kelompok 1, Program Studi Teknologi Rekayasa Informatika Industri, **Politeknik Manufaktur Bandung** (2026).

<table align="center">
  <tr>
    <td align="center" width="260">
      <a href="https://github.com/Trisz16"><img src="https://github.com/Trisz16.png?size=120" width="100" alt="Agam Gunata"><br><b>Agam Gunata</b></a><br>
      Backend dan deployment<br><sub>@Trisz16</sub>
    </td>
    <td align="center" width="260">
      <a href="https://github.com/Hafshiam"><img src="https://github.com/Hafshiam.png?size=120" width="100" alt="Azfa Hafshiam Dilaga"><br><b>Azfa Hafshiam Dilaga</b></a><br>
      Frontend dan desain<br><sub>@Hafshiam</sub>
    </td>
    <td align="center" width="260">
      <a href="https://github.com/sidafi"><img src="https://github.com/sidafi.png?size=120" width="100" alt="Muhammad Daffi Izzuddin"><br><b>Muhammad Daffi Izzuddin</b></a><br>
      AI: data dan model<br><sub>@sidafi</sub>
    </td>
  </tr>
</table>

---

## 🙏 Sumber data dan lisensi

- PlantVillage: Hughes & Salathé, [arXiv:1511.08060](https://arxiv.org/abs/1511.08060)
- PlantDoc: Singh dkk., [arXiv:1911.10317](https://arxiv.org/abs/1911.10317)
- Leaves Healthy or Diseased dan Rice Leaf Diseases: Kaggle
- iNaturalist: foto berlisensi Creative Commons, atribusi lengkap di [`atribusi_inaturalist.csv`](training/manifest/atribusi_inaturalist.csv). Sebagian besar berlisensi non-komersial (CC BY-NC).
- Arsitektur: [MobileNetV2](https://arxiv.org/abs/1801.04381) (Sandler dkk.)

Dataset tetap mengikuti lisensi masing-masing pemiliknya. Repo ini dibuat untuk keperluan akademik.

### 📷 Kredit foto

Foto contoh dan foto di screenshot berasal dari iNaturalist, berlisensi [CC BY](https://creativecommons.org/licenses/by/4.0/), dipotong dan diperkecil.

| Berkas | Fotografer |
|---|---|
| `jenis_monstera` (juga screenshot hasil sehat) | [Paulo C. O. Cunha](https://www.inaturalist.org/observations/292486035) |
| `jenis_padi` | [James Fowler](https://www.inaturalist.org/observations/399533287) |
| `jenis_paprika` | [Chet Burrier](https://www.inaturalist.org/observations/405944235) |
| `jenis_jambu` | [Dan Vickers](https://www.inaturalist.org/observations/412313618) |
| `jenis_kentang` | [Ian Wright](https://www.inaturalist.org/observations/403240582) |
| `jenis_jagung_ragu` | [Dalton Watt](https://www.inaturalist.org/observations/370923543) |
| `jenis_salah` | [Frank Ashwood](https://www.inaturalist.org/observations/400290204) |
| `sakit_1` (juga screenshot kamera) | [Jason Grant](https://www.inaturalist.org/observations/86112369) |
| `sakit_2` | [River Ahlquist](https://www.inaturalist.org/observations/125251321) |
| `sakit_3` (juga screenshot hasil sakit dan detail) | [kedgehog](https://www.inaturalist.org/observations/357719698) |
| `sakit_lolos` | [Sinéad Tuttle-Lerner](https://www.inaturalist.org/observations/169520122) |

<p align="center"><sub>Dibuat dengan 🌱 oleh Kelompok 1</sub></p>
