"use strict";
const $ = (id) => document.getElementById(id);
const HISTORY_KEY = "klorofil_history";
let stream = null;
let fotoSekarang = null;   // Blob foto yang sedang dianalisis
let hasilSekarang = null;  // JSON respons /predict

/* ---------- Navigasi layar ---------- */
function tampilkan(nama) {
  document.querySelectorAll(".layar").forEach((l) => l.classList.toggle("aktif", l.id === nama));
  if (nama === "kamera") nyalakanKamera(); else matikanKamera();
}
document.querySelectorAll("[data-layar]").forEach((b) => b.addEventListener("click", () => tampilkan(b.dataset.layar)));
document.querySelectorAll("[data-buka]").forEach((b) => b.addEventListener("click", () => {
  if (b.dataset.buka === "history") renderHistory();
  $(b.dataset.buka).showModal();
}));
document.querySelectorAll("[data-tutup]").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));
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
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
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
  $("gambar-hasil").src = URL.createObjectURL(blob);
  $("status").hidden = false; $("status").textContent = "Menganalisis foto...";
  $("skor").hidden = true; $("dummy").hidden = true; $("btn-simpan").disabled = true; $("btn-simpan").textContent = "Simpan ke History";

  const form = new FormData();
  form.append("image", blob, "daun.jpg");
  try {
    const res = await fetch("/predict", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Foto tidak bisa diproses.");
    hasilSekarang = data;
    isiHasil(data);
  } catch (e) {
    $("status").textContent = "Gagal: " + e.message + " Coba foto ulang.";
  }
}

function isiHasil(d) {
  $("status").hidden = true;
  $("skor").hidden = false;
  $("dummy").hidden = !d.dummy;

  const jenisYakin = d.jenis.yakin;
  $("jenis-teks").textContent = jenisYakin ? bersihkan(d.jenis.label) : "Tidak dikenali";
  $("jenis-bar").style.width = persen(d.jenis.confidence);
  $("jenis-persen").textContent = persen(d.jenis.confidence);

  $("kondisi-teks").textContent = d.kesehatan.yakin ? bersihkan(d.kesehatan.label) : "Belum pasti";
  $("kondisi-bar").style.width = persen(d.kesehatan.confidence);
  $("kondisi-persen").textContent = persen(d.kesehatan.confidence);
  $("btn-simpan").disabled = false;
}

/* ---------- History (localStorage, per peramban) ---------- */
function bacaHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch { return []; }
}
function kecilkan(blob, sisi = 112) {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = c.height = sisi;
      const s = Math.min(img.width, img.height);
      c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, sisi, sisi);
      ok(c.toDataURL("image/jpeg", 0.7));
    };
    img.src = URL.createObjectURL(blob);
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
  };
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify([item, ...bacaHistory()].slice(0, 20)));
    $("btn-simpan").textContent = "Tersimpan"; $("btn-simpan").disabled = true;
  } catch { $("status").hidden = false; $("status").textContent = "History tidak bisa disimpan di peramban ini."; }
});
function renderHistory() {
  const ul = $("daftar-history"); ul.replaceChildren();
  const data = bacaHistory();
  if (!data.length) { const li = document.createElement("li"); li.textContent = "Belum ada hasil tersimpan."; ul.append(li); return; }
  data.forEach((it) => {
    const li = document.createElement("li");
    const img = document.createElement("img"); img.src = it.foto; img.alt = "";
    const t = document.createElement("div"); t.textContent = `${it.jenis}, ${it.kondisi.toLowerCase()} (${it.waktu})`;
    li.append(img, t); ul.append(li);
  });
}
