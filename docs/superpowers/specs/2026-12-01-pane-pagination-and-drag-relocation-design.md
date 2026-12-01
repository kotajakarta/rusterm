# Desain: Paginasi Multi-Panel & Relokasi Drag-and-Drop Terminal

**Tanggal:** 2026-12-01  
**Status:** Menunggu persetujuan  
**Ruang lingkup:** Frontend (`layout.ts`, `App.tsx`, `TabBar.tsx`, `styles.css`, `tests/layout.test.ts`)

---

## 1. Tujuan & Latar Belakang

Saat bekerja di mode banyak jendela (misalnya `2×2`), user sering membuka lebih dari 4 terminal — misalnya terminal 1–4 untuk pekerjaan utama dan terminal 5–6 untuk proses dev lokal yang berjalan di background. Saat ini:
- Layout grid memiliki jumlah slot tetap; membuka terminal ke-5 menimpa panel yang sedang fokus.
- Panel yang sudah terbuka tidak bisa dipindahkan atau ditukar posisinya antar slot.

Fitur ini menambahkan dua kemampuan yang saling melengkapi:
1. **Paginasi multi-panel:** Layout yang dipilih (mis. `2×2`) menjadi kapasitas per halaman. Terminal ke-5 dan ke-6 otomatis masuk ke Halaman 2 tanpa mengecilkan 4 terminal di Halaman 1 dan tanpa konflik scroll dengan `xterm.js`.
2. **Relokasi panel (dalam halaman & antar halaman):** User dapat men-drag header panel untuk menukar/memindahkan terminal ke slot lain di halaman yang sama maupun ke halaman lain.

### Non-Goals
- Tidak mengubah layout menjadi independen per halaman (semua halaman menggunakan layout aktif yang sama; user tetap bisa memakai maximize 2× klik header jika ingin satu panel penuh sementara).
- Tidak mengubah arsitektur backend / WebSocket SSH.
- Tidak meng-unmount `xterm.js` saat berpindah halaman atau memindahkan panel (koneksi SSH dan buffer scrollback harus tetap utuh).

---

## 2. Pendekatan yang Dipertimbangkan

### Pendekatan A (Dipilih): Paginasi pada `slots` Flat Berkelipatan Halaman + Drop Target di Kontrol Halaman
- `PaneState.slots` diperluas menjadi kelipatan kapasitas layout (`perPage = slotCount(layout)`). Contoh pada `2×2`: Halaman 1 = indeks `0..3`, Halaman 2 = indeks `4..7`, dst.
- Semua logika tetap berupa pure function di `frontend/src/layout.ts`.
- Kontrol paginasi ringkas (`‹ 1 2 + ›`) di `TabBar` sekaligus berfungsi sebagai drop target untuk pemindahan antar halaman.

### Pendekatan B (Ditolak): Halaman Independen dengan Layout Sendiri per Halaman
- Setiap halaman menyimpan `layout`, `slots`, `colSizes`, `rowSizes` terpisah.
- Ditolak karena meningkatkan kompleksitas state, persistensi, dan perilaku perpindahan layout jauh melampaui kebutuhan inti.

---

## 3. Desain Teknis

### 3.1 Model Data & Pure Functions (`frontend/src/layout.ts`)

`PaneState` tetap mempertahankan bentuk intinya agar kompatibel dan sederhana:
```ts
export interface PaneState {
  layout: LayoutKind;
  /** Panjang selalu kelipatan slotCount(layout) (minimal 1 halaman). */
  slots: (string | null)[];
  /** Indeks slot global yang sedang fokus (0 <= focused < slots.length). */
  focused: number;
}
```

Aturan & fungsi utama:
- **Helper halaman:**
  - `pageSize(layout)`: alias `slotCount(layout)`.
  - `pageCount(state)`: `Math.max(1, Math.ceil(state.slots.length / pageSize(state.layout)))`.
  - `currentPage(state)`: `Math.floor(state.focused / pageSize(state.layout))`.
  - `pageSlots(state, page)`: potongan `slots` sepanjang `perPage` untuk halaman tersebut.
  - `slotPage(state, tabId)`: indeks halaman (0-based) tempat `tabId` berada, atau `-1`.
- **Mode 1 panel (`layout === "1"`):**
  - Paginasi tidak aktif (`perPage === 1`, `slots.length === 1`). Perilaku tetap sama seperti sekarang.
- **Membuka terminal baru (`addTabToPanes(state, tabId)`):**
  - Jika `tabId` sudah ada di `slots`, fokus ke slot tersebut (otomatis pindah ke halamannya).
  - Jika `perPage === 1`, taruh di `slots[0]`.
  - Di mode multi-panel:
    1. Jika `slots[focused]` kosong → taruh di `focused`.
    2. Jika ada slot kosong di halaman aktif → taruh di slot kosong pertama di halaman aktif, fokus ke sana.
    3. Jika halaman aktif penuh → cari slot kosong pertama di halaman berikutnya; jika semua penuh, tambahkan 1 halaman baru (`perPage` slot `null`) lalu taruh di slot pertama halaman baru dan fokus ke sana.
- **Memilih tab di TabBar (`showTab(state, tabId)`):**
  - Jika `tabId` sudah ada di `slots` → fokus ke indeks globalnya (otomatis melompat ke halaman tempat tab tersebut berada).
  - Jika belum ada di `slots` → gunakan logika `addTabToPanes`.
- **Navigasi halaman (`goToPage(state, page)` & `addPage(state)`):**
  - `goToPage`: fokus ke slot terisi pertama di halaman target (atau slot pertama halaman target jika semua kosong), lalu bersihkan halaman kosong paling belakang selain halaman aktif.
  - `addPage`: tambahkan `perPage` slot `null` di akhir dan fokus ke slot pertamanya.
- **Pembersihan halaman kosong (`trimTrailingEmptyPages(state)`):**
  - Selama `pageCount > 1`, jika halaman paling belakang seluruhnya `null` **dan** bukan halaman yang sedang aktif (`currentPage`), hapus halaman tersebut.
- **Menutup tab (`removeTab(state, tabId, allTabIds)`):**
  - Kosongkan slot `tabId` (atau isi dengan tab tersembunyi jika ada yang belum masuk slot).
  - Jika seluruh halaman aktif menjadi kosong setelah penutupan dan masih ada halaman sebelumnya yang terisi, pindah fokus ke slot terisi di halaman sebelumnya, lalu jalankan `trimTrailingEmptyPages`.
- **Ganti layout (`setLayout` & `setLayoutWithSlot`):**
  - Jika pindah ke layout `1`: tetap 1 slot berisi tab aktif.
  - Jika pindah ke layout multi-panel (`newPerPage > 1`): kumpulkan semua tab yang sedang terbuka (tab yang sebelumnya ada di `slots` terlebih dahulu, disusul tab lain di `allTabIds`), lalu susun ulang ke dalam halaman-halaman berkelipatan `newPerPage`. Pada `setLayoutWithSlot`, tab aktif diletakkan pada `targetSlot` di Halaman 1.
- **Relokasi panel:**
  - `moveOrSwapSlot(state, fromIndex, toIndex)`: menukar isi `slots[fromIndex]` dan `slots[toIndex]` (berfungsi sebagai *move* jika tujuan kosong, *swap* jika tujuan terisi), memindahkan `focused` ke `toIndex`, lalu `trimTrailingEmptyPages`.
  - `moveTabToPage(state, tabId, targetPage)`:
    - Memindahkan `tabId` dari slot asalnya ke `targetPage` (jika `targetPage === pageCount`, otomatis membuat halaman baru).
    - Jika ada slot kosong di `targetPage`, tempatkan di slot kosong pertama.
    - Jika `targetPage` penuh, tukar dengan slot terakhir di `targetPage`.
    - Fokus berpindah ke slot baru `tabId` (sehingga user langsung melihat hasil pemindahan di halaman tujuan), lalu `trimTrailingEmptyPages`.
  - `placeTabInSlot(state, tabId, toIndex)`: untuk drag tab dari `TabBar` langsung ke panel di halaman aktif.

### 3.2 Perubahan di `App.tsx`

- **Visibilitas & Broadcast:**
  - `visibleIds` dihitung hanya dari `pageSlots(panes)` (halaman aktif saja), bukan seluruh `panes.slots`.
  - `broadcastMode` otomatis hanya mengirim input ke panel yang tampil di halaman aktif — tidak akan menyentuh terminal dev lokal di halaman lain.
  - Render panel kosong & `tabs.map(...)` menggunakan indeks lokal halaman (`localSlot = globalSlot - currentPage * perPage`) sehingga CSS `gridArea: p${localSlot}` tetap bekerja tanpa perubahan pada definisi layout.
  - Terminal di halaman lain tetap ter-mount di DOM dengan `visible = false` (`aria-hidden={true}`), menjaga sesi SSH & buffer `xterm.js` tetap hidup.
- **Drag & Drop Panel:**
  - `<header className="pane-head">` diberi `draggable={multiPane && !isSomeMaximized}` (dengan proteksi agar klik tombol di header tidak memicu drag yang tidak diinginkan).
  - State drag menyimpan `{ kind: "slot", fromIndex: number, tabId: string }` atau `{ kind: "tab", tabId: string }`.
  - Setiap `.pane` dan `.pane-empty` di halaman aktif menangani `onDragOver`, `onDragLeave`, `onDrop` dan memanggil `moveOrSwapSlot` / `placeTabInSlot`.
  - Saat panel di-drag ke atas tombol halaman di `TabBar`:
    - **Drop langsung** → memanggil `moveTabToPage(prev, tabId, targetPage)`.
    - **Hover ~450ms** di atas tombol halaman lain → otomatis `goToPage(targetPage)` agar user bisa langsung menjatuhkan panel ke slot spesifik di halaman tujuan.
- **Shortcut Keyboard:**
  - `Alt+ArrowDown` / `Alt+ArrowUp` tetap berkeliling antar slot (otomatis pindah halaman saat melewati batas halaman).
  - `Alt+PageDown` / `Alt+PageUp` untuk pindah halaman berikutnya / sebelumnya saat `multiPane`.

### 3.3 Perubahan UI di `TabBar.tsx` & `styles.css`

- **Kontrol Paginasi:**
  - Ditampilkan di `TabBar` hanya saat `multiPane && tabs.length > 0`:
    `‹` `[1]` `[2]` `[+]` `›`
  - Tombol halaman aktif diberi highlight (`is-active`).
  - Saat drag aktif, tombol halaman dan tombol `+` menampilkan indikator drop target (`is-drop-target` / `is-drag-over`).
- **Badge Halaman di Tab Strip:**
  - Saat `pageCount > 1`, tiap tab di `TabBar` menampilkan indikator kecil nomor halaman (mis. `2`) jika berada di halaman lain, sehingga user tahu terminal mana berada di halaman mana.
- **Feedback Visual Drag:**
  - Panel yang sedang di-drag diberi opacity ringan (`is-dragging`).
  - Panel / slot kosong tujuan diberi border highlight putus-putus/aksen (`is-drag-over`).

---

## 4. Pengujian & Verifikasi

- Unit test lengkap di `frontend/tests/layout.test.ts` mencakup:
  - `addTabToPanes` mengisi slot kosong → halaman penuh → membuat halaman 2 otomatis.
  - `showTab` melompat ke halaman tab yang sudah ada.
  - `moveOrSwapSlot` (swap dalam halaman, pindah ke slot kosong, pembersihan halaman kosong).
  - `moveTabToPage` (ke halaman dengan slot kosong, ke halaman penuh/swap, ke halaman baru `+`).
  - `removeTab` dan `trimTrailingEmptyPages` saat halaman terakhir kosong.
  - `setLayout` & `setLayoutWithSlot` menjaga semua tab tetap tersebar ke halaman-halaman baru.
- Verifikasi TypeScript (`npx tsc --noEmit`), seluruh test frontend (`npm test`), dan build Vite (`npm run build`).
