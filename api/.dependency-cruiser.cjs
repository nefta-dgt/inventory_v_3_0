// Aturan batas antar modul API. Dijalankan lewat: npm run lint:modules
// Acuan aturan: docs/dokumentasi/_old_documentation/system-architecture.md bagian 5.
// Section = modul yang berdiri sendiri. Tambahkan nama folder baru di SECTIONS saat membuat section baru.
const SECTIONS = "(purchase-request|purchasing|goods-received|inventory|assets)";

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "section-tidak-import-section-lain",
      severity: "error",
      comment:
        "Section tidak boleh meng-import section lain. Yang dipakai bersama hanya core/ atau modules/common/.",
      from: { path: `^src/modules/${SECTIONS}/` },
      to: { path: `^src/modules/${SECTIONS}/`, pathNot: "^src/modules/$1/" },
    },
    {
      name: "core-dan-common-tidak-import-section",
      severity: "error",
      comment: "core/ dan modules/common/ dipakai semua section, jadi tidak boleh bergantung ke section mana pun.",
      from: { path: "^src/(core|modules/common)/" },
      to: { path: `^src/modules/${SECTIONS}/` },
    },
    {
      name: "core-tidak-import-modules",
      severity: "error",
      comment: "core/ adalah lapisan paling bawah; tidak boleh meng-import apa pun dari modules/.",
      from: { path: "^src/core/" },
      to: { path: "^src/modules/" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    parser: "swc",
    tsConfig: { fileName: "tsconfig.json" },
  },
};
