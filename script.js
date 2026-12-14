
/* =================================
   SIPAS - SYSTEM APPLICATION
   Designed & Developed by Ibnu
================================= */

// DATABASE INDEXED DB
let db;

const request = indexedDB.open("SIPAS_DATABASE", 1);

request.onupgradeneeded = function(event) {
  db = event.target.result;

  if (!db.objectStoreNames.contains("surat")) {
    db.createObjectStore("surat", {
      keyPath: "id",
      autoIncrement: true
    });
  }
};

request.onsuccess = function(event) {
  db = event.target.result;
  if (sessionStorage.getItem("sipasLogin") === "true") {
    showApp();
  }
};

request.onerror = function() {
  alert("Database tidak dapat dibuka. Silakan periksa browser.");
};

// LOADING
window.addEventListener("load", function() {
  setTimeout(() => {
    document.getElementById("loader").classList.add("done");

    if (sessionStorage.getItem("sipasLogin") === "true") {
      if (db) showApp();
    } else {
      document.getElementById("loginPage").classList.remove("hidden");
    }
  }, 1200);
});

// LOGIN
document.getElementById("loginForm").addEventListener("submit", function(e) {
  e.preventDefault();

  const username = document.getElementById("username").value;
  const password = document.getElementById("password").value;

  if (username === "admin" && password === "admin123") {
    sessionStorage.setItem("sipasLogin", "true");
    document.getElementById("loginError").textContent = "";
    showApp();
  } else {
    document.getElementById("loginError").textContent =
      "Username atau password salah!";
  }
});

// MENAMPILKAN APLIKASI
function showApp() {
  if (!db) return;

  document.getElementById("loginPage").classList.add("hidden");
  document.getElementById("app").classList.remove("hidden");

  renderAll();
}

// LOGOUT
document.getElementById("logoutBtn").addEventListener("click", function() {
  if (confirm("Apakah Anda yakin ingin keluar?")) {
    sessionStorage.removeItem("sipasLogin");
    location.reload();
  }
});

// NAVIGASI
function navigate(page) {
  document.querySelectorAll(".page").forEach(el => {
    el.classList.add("hidden");
  });

  document.getElementById(page + "Page").classList.remove("hidden");

  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.page === page);
  });

  const titles = {
    dashboard: "Dashboard",
    masuk: "Surat Masuk",
    keluar: "Surat Keluar",
    arsip: "Semua Arsip"
  };

  document.getElementById("pageHeading").textContent = titles[page];

  document.getElementById("sidebar").classList.remove("open");
  renderAll();
}

document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.addEventListener("click", () => navigate(btn.dataset.page));
});

document.querySelectorAll("[data-goto]").forEach(btn => {
  btn.addEventListener("click", () => navigate(btn.dataset.goto));
});

document.getElementById("menuToggle").addEventListener("click", () => {
  document.getElementById("sidebar").classList.toggle("open");
});

// DATABASE FUNCTIONS
function getAllSurat() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("surat", "readonly");
    const req = tx.objectStore("surat").getAll();

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function saveSurat(data) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("surat", "readwrite");
    const store = tx.objectStore("surat");

    const req = data.id ? store.put(data) : store.add(data);

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function deleteSurat(id) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("surat", "readwrite");
    const req = tx.objectStore("surat").delete(Number(id));

    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// FORM SURAT MASUK
document.getElementById("masukForm").addEventListener("submit", async function(e) {
  e.preventDefault();

  await submitSurat("masuk");
});

// FORM SURAT KELUAR
document.getElementById("keluarForm").addEventListener("submit", async function(e) {
  e.preventDefault();

  await submitSurat("keluar");
});

// MENYIMPAN SURAT
async function submitSurat(type) {
  try {
    const id = document.getElementById(type + "Id").value;

    const oldData = id
      ? (await getAllSurat()).find(s => s.id === Number(id))
      : null;

    const fileInput = document.getElementById(type + "File");

    const newFiles = Array.from(fileInput.files).map(file => ({
      name: file.name,
      type: file.type,
      size: file.size,
      blob: file
    }));

    const attachments = [
      ...(oldData?.attachments || []),
      ...newFiles
    ];

    let data = {
      type: type,
      nomor: document.getElementById(type + "Nomor").value.trim(),
      perihal: document.getElementById(type + "Perihal").value.trim(),
      tanggal: document.getElementById(type + "Tanggal").value,
      pihak: document.getElementById(
        type === "masuk" ? "masukAsal" : "keluarTujuan"
      ).value.trim(),
      tambahan: document.getElementById(
        type === "masuk" ? "masukTerima" : "keluarPenanda"
      ).value,
      attachments: attachments,
      createdAt: oldData?.createdAt || new Date().toISOString()
    };

    if (oldData) data.id = oldData.id;

    await saveSurat(data);

    alert(oldData ? "Data surat berhasil diperbarui!" :
      "Data surat berhasil disimpan!");

    document.getElementById(type + "Form").reset();
    document.getElementById(type + "Id").value = "";
    document.getElementById(
      type === "masuk" ? "formTitleMasuk" : "formTitleKeluar"
    ).textContent = type === "masuk"
      ? "Tambah Surat Masuk"
      : "Tambah Surat Keluar";

    await renderAll();

  } catch(error) {
    console.error(error);
    alert("Penyimpanan gagal. Periksa kapasitas penyimpanan browser.");
  }
}

// MENGUBAH FORMAT TANGGAL
function formatDate(date) {
  if (!date) return "-";

  return new Date(date + "T00:00:00").toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

// MENCEGAH HTML DARI INPUT PENGGUNA
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

// MEMPERBARUI SELURUH TAMPILAN
async function renderAll() {
  if (!db) return;

  const data = await getAllSurat();

  const masuk = data.filter(s => s.type === "masuk");
  const keluar = data.filter(s => s.type === "keluar");

  document.getElementById("totalMasuk").textContent = masuk.length;
  document.getElementById("totalKeluar").textContent = keluar.length;
  document.getElementById("totalArsip").textContent = data.length;

  renderMasuk(masuk);
  renderKeluar(keluar);
  renderArsip(data);

  const recent = [...data].sort((a,b) =>
    b.id - a.id
  ).slice(0, 5);

  document.getElementById("recentTable").innerHTML =
    recent.length ? recent.map((s,i) => `
      <tr>
        <td>${i+1}</td>
        <td>${escapeHTML(s.nomor)}</td>
        <td>${escapeHTML(s.perihal)}</td>
        <td>${s.type === "masuk" ? "Masuk" : "Keluar"}</td>
        <td>${formatDate(s.tanggal)}</td>
      </tr>
    `).join("") :
    `<tr><td colspan="5" class="empty-row">Belum ada arsip surat.</td></tr>`;
}

// TABEL SURAT MASUK
function renderMasuk(data) {
  const keyword = document.getElementById("searchMasuk").value.toLowerCase();

  const filtered = data.filter(s =>
    [s.nomor, s.pihak, s.perihal].some(v =>
      String(v || "").toLowerCase().includes(keyword)
    )
  );

  document.getElementById("masukTable").innerHTML =
    filtered.length ? filtered.map((s,i) => `
      <tr>
        <td>${i+1}</td>
        <td>${escapeHTML(s.nomor)}</td>
        <td>${escapeHTML(s.pihak)}</td>
        <td>${escapeHTML(s.perihal)}</td>
        <td>${formatDate(s.tanggal)}</td>
        <td>${s.attachments.length} File</td>
        <td>
          <button class="action-btn" onclick="editSurat(${s.id})">Edit</button>
          <button class="action-btn" onclick="downloadFiles(${s.id})">File</button>
          <button class="action-btn delete-btn" onclick="hapusSurat(${s.id})">Hapus</button>
        </td>
      </tr>
    `).join("") :
    `<tr><td colspan="7" class="empty-row">Tidak ada data surat masuk.</td></tr>`;
}

// TABEL SURAT KELUAR
function renderKeluar(data) {
  const keyword = document.getElementById("searchKeluar").value.toLowerCase();

  const filtered = data.filter(s =>
    [s.nomor, s.pihak, s.perihal].some(v =>
      String(v || "").toLowerCase().includes(keyword)
    )
  );

  document.getElementById("keluarTable").innerHTML =
    filtered.length ? filtered.map((s,i) => `
      <tr>
        <td>${i+1}</td>
        <td>${escapeHTML(s.nomor)}</td>
        <td>${escapeHTML(s.pihak)}</td>
        <td>${escapeHTML(s.perihal)}</td>
        <td>${formatDate(s.tanggal)}</td>
        <td>${s.attachments.length} File</td>
        <td>
          <button class="action-btn" onclick="editSurat(${s.id})">Edit</button>
          <button class="action-btn" onclick="downloadFiles(${s.id})">File</button>
          <button class="action-btn delete-btn" onclick="hapusSurat(${s.id})">Hapus</button>
        </td>
      </tr>
    `).join("") :
    `<tr><td colspan="7" class="empty-row">Tidak ada data surat keluar.</td></tr>`;
}

// TABEL SEMUA ARSIP
function renderArsip(data) {
  const keyword = document.getElementById("searchArsip").value.toLowerCase();

  const filtered = data.filter(s =>
    [s.nomor, s.pihak, s.perihal].some(v =>
      String(v || "").toLowerCase().includes(keyword)
    )
  );

  document.getElementById("arsipTable").innerHTML =
    filtered.length ? filtered.map((s,i) => `
      <tr>
        <td>${i+1}</td>
        <td>${escapeHTML(s.nomor)}</td>
        <td>${escapeHTML(s.perihal)}</td>
        <td>${s.type === "masuk" ? "Surat Masuk" : "Surat Keluar"}</td>
        <td>${formatDate(s.tanggal)}</td>
        <td>${s.attachments.length} File</td>
        <td>
          <button class="action-btn" onclick="editSurat(${s.id})">Edit</button>
          <button class="action-btn" onclick="downloadFiles(${s.id})">File</button>
          <button class="action-btn delete-btn" onclick="hapusSurat(${s.id})">Hapus</button>
        </td>
      </tr>
    `).join("") :
    `<tr><td colspan="7" class="empty-row">Belum ada arsip.</td></tr>`;
}

// PENCARIAN
["searchMasuk", "searchKeluar", "searchArsip"].forEach(id => {
  document.getElementById(id).addEventListener("input", renderAll);
});

// EDIT SURAT
async function editSurat(id) {
  const data = (await getAllSurat()).find(s => s.id === id);

  if (!data) return;

  navigate(data.type);

  document.getElementById(data.type + "Id").value = data.id;
  document.getElementById(data.type + "Nomor").value = data.nomor;
  document.getElementById(data.type + "Tanggal").value = data.tanggal;
  document.getElementById(data.type + "Perihal").value = data.perihal;

  if (data.type === "masuk") {
    document.getElementById("masukAsal").value = data.pihak;
    document.getElementById("masukTerima").value = data.tambahan;
    document.getElementById("formTitleMasuk").textContent =
      "Edit Surat Masuk";
  } else {
    document.getElementById("keluarTujuan").value = data.pihak;
    document.getElementById("keluarPenanda").value = data.tambahan;
    document.getElementById("formTitleKeluar").textContent =
      "Edit Surat Keluar";
  }

  window.scrollTo({top: 0, behavior: "smooth"});
}

// HAPUS SURAT
async function hapusSurat(id) {
  if (confirm("Apakah Anda yakin ingin menghapus surat ini?")) {
    await deleteSurat(id);
    alert("Arsip berhasil dihapus.");
    await renderAll();
  }
}

// DOWNLOAD LAMPIRAN
async function downloadFiles(id) {
  const data = (await getAllSurat()).find(s => s.id === id);

  if (!data || !data.attachments.length) {
    alert("Tidak ada lampiran pada surat ini.");
    return;
  }

  data.attachments.forEach((file, index) => {
    const url = URL.createObjectURL(file.blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(() => URL.revokeObjectURL(url), 10000);
  });
}
