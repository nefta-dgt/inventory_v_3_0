export default function Dashboard({ store }) {
  const { db, usedQty } = store
  const totalItems = db.details.reduce((s, d) => s + d.qty, 0)
  const totalUsed = db.usage.reduce((s, u) => s + u.qty, 0)
  return (
    <>
      <h1>Dashboard</h1>
      <div className="stats">
        <Stat label="Penerimaan (AR)" value={db.received.length} />
        <Stat label="Jenis barang (ARD)" value={db.details.length} />
        <Stat label="Total qty diterima" value={totalItems} />
        <Stat label="Total qty dipakai" value={totalUsed} />
      </div>
      <h2>Stok Aset</h2>
      <div className="card">
        <table>
          <thead>
            <tr><th>ID ARD</th><th>Nama Barang</th><th>Merk</th><th>SN</th><th>Diterima</th><th>Dipakai</th><th>Tersedia</th></tr>
          </thead>
          <tbody>
            {db.details.map(d => {
              const used = usedQty(d.id_ard)
              const avail = d.qty - used
              return (
                <tr key={d.id_ard}>
                  <td>ARD-{d.id_ard}</td><td>{d.nama_barang}</td><td>{d.merk}</td><td>{d.sn || '-'}</td>
                  <td>{d.qty} {d.unit}</td><td>{used}</td>
                  <td><span className={`badge ${avail === 0 ? 'red' : 'green'}`}>{avail}</span></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

function Stat({ label, value }) {
  return <div className="card stat"><span>{label}</span><strong>{value}</strong></div>
}
