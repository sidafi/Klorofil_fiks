"use strict";
const $ = (id) => document.getElementById(id);
const HISTORY_KEY = "klorofil_history";
let stream = null;
let fotoSekarang = null;   // Blob foto yang sedang dianalisis
let hasilSekarang = null;  // JSON respons /predict
let layarSekarang = "beranda";
let layarAsal = "beranda"; // untuk tombol Kembali di Tutorial dan History

/* ---------- Navigasi layar ---------- */
function tampilkan(nama) {
  if (nama === "tutorial" || nama === "history") layarAsal = layarSekarang === nama ? layarAsal : layarSekarang;
  layarSekarang = nama;
  document.querySelectorAll(".layar").forEach((l) => l.classList.toggle("aktif", l.id === nama));
  window.scrollTo(0, 0);
  if (nama === "kamera") nyalakanKamera(); else matikanKamera();
  if (nama === "history") renderHistory();
}
document.querySelectorAll("[data-layar]").forEach((b) => b.addEventListener("click", () => tampilkan(b.dataset.layar)));
document.querySelectorAll("[data-kembali]").forEach((b) => b.addEventListener("click", () => tampilkan(layarAsal)));
$("btn-mulai").addEventListener("click", () => tampilkan("kamera"));
$("btn-ulang").addEventListener("click", () => tampilkan("kamera"));

/* ---------- Kamera ---------- */
async function nyalakanKamera() {
  const pesan = $("kamera-pesan");
  pesan.hidden = true;
  if (!navigator.mediaDevices?.getUserMedia) {
    pesan.textContent = "Kamera tidak tersedia di peramban ini. Pilih foto lewat tombol Galeri.";
    pesan.hidden = false; return;
  }
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
    if (layarSekarang !== "kamera") { s.getTracks().forEach((t) => t.stop()); return; } // pengguna sudah pindah layar
    stream = s;
    $("video").srcObject = stream;
  } catch (e) {
    pesan.textContent = "Akses kamera ditolak atau tidak ada kamera. Izinkan kamera, atau pilih foto lewat tombol Galeri.";
    pesan.hidden = false;
  }
}
function matikanKamera() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
}
$("btn-jepret").addEventListener("click", () => {
  const v = $("video");
  if (!stream || !v.videoWidth) { $("kamera-pesan").hidden = false; return; }
  const c = document.createElement("canvas");
  c.width = v.videoWidth; c.height = v.videoHeight;
  c.getContext("2d").drawImage(v, 0, 0);
  c.toBlob((blob) => analisis(blob), "image/jpeg", 0.92);
});
$("file-galeri").addEventListener("change", (e) => {
  const f = e.target.files[0];
  if (f) analisis(f);
  e.target.value = "";
});

/* ---------- Kirim ke /predict dan tampilkan hasil ---------- */
const bersihkan = (label) => {
  if (label === "lainnya") return "Jenis lain";
  const t = label.replaceAll("_", " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const persen = (x) => Math.round(x * 100) + "%";

async function analisis(blob) {
  fotoSekarang = blob; hasilSekarang = null;
  tampilkan("hasil");
  const urlLama = $("gambar-hasil").src;
  $("gambar-hasil").src = URL.createObjectURL(blob);
  if (urlLama.startsWith("blob:")) URL.revokeObjectURL(urlLama);
  const status = $("status");
  status.hidden = false; status.classList.remove("gagal"); status.textContent = "Menganalisis foto...";
  $("skor").hidden = true; $("dummy").hidden = true;
  $("btn-simpan").disabled = true; $("btn-simpan").textContent = "Simpan ke History";

  const form = new FormData();
  form.append("image", blob, "daun.jpg");
  try {
    const res = await fetch("/predict", { method: "POST", body: form });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Foto tidak bisa diproses.");
    hasilSekarang = data;
    isiHasil(data);
  } catch (e) {
    status.classList.add("gagal");
    status.textContent = "Gagal: " + e.message + " Coba foto ulang.";
  }
}

const AMBANG = { jenis: 0.85, kesehatan: 0.80 };   // sama dengan predictor.py

function baris(label, p, utama) {
  const li = document.createElement("li");
  if (utama) li.className = "utama";
  const n = document.createElement("span"); n.textContent = bersihkan(label);
  const bar = document.createElement("div"); bar.className = "bar kecil";
  const isi = document.createElement("span"); isi.style.width = persen(p); bar.append(isi);
  const v = document.createElement("span"); v.className = "persen"; v.textContent = persen(p);
  li.append(n, bar, v);
  return li;
}
function chip(el, yakin) {
  el.textContent = yakin ? "Yakin" : "Kurang yakin";
  el.className = "chip " + (yakin ? "ya" : "tidak");
}

function isiHasil(d) {
  $("status").hidden = true;
  $("skor").hidden = false;
  $("dummy").hidden = !d.dummy;

  const j = d.jenis, k = d.kesehatan;
  $("jenis-teks").textContent = j.yakin ? bersihkan(j.label) : "Tidak dikenali";
  $("jenis-bar").style.width = persen(j.confidence);
  $("jenis-persen").textContent = persen(j.confidence);
  $("kondisi-teks").textContent = k.yakin ? bersihkan(k.label) : "Belum pasti";
  $("kondisi-bar").style.width = persen(k.confidence);
  $("kondisi-persen").textContent = persen(k.confidence);

  const peringatan = $("peringatan");
  if (!j.yakin || !k.yakin) {
    peringatan.textContent = "Model kurang yakin. Coba foto satu daun, latar polos, cahaya cukup, dan tidak buram.";
    peringatan.hidden = false;
  } else {
    peringatan.hidden = true;
  }

  // Detail jenis: tebakan teratas dan dua alternatif (top3 dari backend)
  chip($("chip-jenis"), j.yakin);
  $("ket-jenis").textContent = `Ambang yakin ${persen(AMBANG.jenis)}.` + (j.label === "lainnya" ? " Jenis lain = di luar delapan jenis yang dikenali." : "");
  const top3 = $("daftar-top3"); top3.replaceChildren();
  (j.top3 || []).forEach(([label, p], i) => top3.append(baris(label, p, i === 0)));

  // Detail kondisi: model dua kelas, peluang kelas lain = 100% - keyakinan
  chip($("chip-kondisi"), k.yakin);
  $("ket-kondisi").textContent = `Ambang yakin ${persen(AMBANG.kesehatan)}.`;
  const lawan = k.label === "sakit" ? "sehat" : "sakit";
  const kond = $("daftar-kondisi"); kond.replaceChildren();
  kond.append(baris(k.label, k.confidence, true), baris(lawan, 1 - k.confidence, false));

  $("btn-simpan").disabled = false;
}

/* ---------- History (localStorage, per peramban) ---------- */
function bacaHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch { return []; }
}
function kecilkan(blob, sisi = 112) {
  return new Promise((ok) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = c.height = sisi;
      const s = Math.min(img.width, img.height);
      c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, sisi, sisi);
      URL.revokeObjectURL(url);
      ok(c.toDataURL("image/jpeg", 0.7));
    };
    img.src = url;
  });
}
$("btn-simpan").addEventListener("click", async () => {
  if (!hasilSekarang) return;
  const d = hasilSekarang;
  const item = {
    waktu: new Date().toLocaleString("id-ID"),
    foto: await kecilkan(fotoSekarang),
    jenis: d.jenis.yakin ? bersihkan(d.jenis.label) : "Tidak dikenali",
    kondisi: d.kesehatan.yakin ? bersihkan(d.kesehatan.label) : "Belum pasti",
    pJenis: persen(d.jenis.confidence),
    pKondisi: persen(d.kesehatan.confidence),
  };
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify([item, ...bacaHistory()].slice(0, 20)));
    $("btn-simpan").textContent = "Tersimpan"; $("btn-simpan").disabled = true;
  } catch {
    $("status").hidden = false; $("status").classList.add("gagal");
    $("status").textContent = "History tidak bisa disimpan di peramban ini.";
  }
});
function renderHistory() {
  const ul = $("daftar-history"); ul.replaceChildren();
  const data = bacaHistory();
  $("btn-hapus-semua").hidden = !data.length;
  if (!data.length) { const li = document.createElement("li"); li.textContent = "Belum ada hasil tersimpan."; ul.append(li); return; }
  data.forEach((it) => {
    const li = document.createElement("li");
    const img = document.createElement("img"); img.src = it.foto; img.alt = "";
    const t = document.createElement("div"); t.textContent = `${it.jenis}${it.pJenis ? " " + it.pJenis : ""}, ${it.kondisi.toLowerCase()}${it.pKondisi ? " " + it.pKondisi : ""} (${it.waktu})`;
    li.append(img, t); ul.append(li);
  });
}
$("btn-hapus-semua").addEventListener("click", () => {
  if (confirm("Hapus semua history di perangkat ini?")) { localStorage.removeItem(HISTORY_KEY); renderHistory(); }
});
