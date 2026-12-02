import { Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from './auth'
import { menuLinks } from './menu'
import Layout from './Layout'
import LoginPage from './pages/LoginPage'
import PlaceholderPage from './pages/PlaceholderPage'
import ComingSoonPage from './pages/ComingSoonPage'
import PurchaseRequestPage from './pages/purchase-request/PurchaseRequestPage'
import PurchaseOrderListPage from './pages/purchase-order/PurchaseOrderListPage'
import PurchaseOrderLayout from './pages/purchase-order/PurchaseOrderLayout'
import PurchaseOrderNewPage from './pages/purchase-order/PurchaseOrderNewPage'
import PurchaseOrderDetailPage from './pages/purchase-order/PurchaseOrderDetailPage'
import VendorListPage from './pages/vendor/VendorListPage'

// Path yang sudah punya halaman sendiri; sisanya memakai PlaceholderPage.
const handledPaths = [
  '/purchase-request',
  '/purchase-request/report',
  '/purchase-order',
  '/vendor',
  '/goods-received',
  '/goods-received/notes',
  '/goods-received/report',
]

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <p className="p-8 text-slate-500">Memuat...</p>
  if (!user) return <Navigate to="/login" replace />
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to={menuLinks[0].path} replace />} />
        <Route path="/purchase-request" element={<PurchaseRequestPage />} />
        <Route path="/purchase-request/report" element={<ComingSoonPage title="Report PR" />} />
        <Route path="/goods-received/notes" element={<ComingSoonPage title="Goods Received Notes" />} />
        <Route path="/goods-received" element={<ComingSoonPage title="Goods Received" />} />
        <Route path="/goods-received/report" element={<ComingSoonPage title="GRC Report" />} />
        <Route element={<PurchaseOrderLayout />}>
          <Route path="/purchase-order" element={<PurchaseOrderListPage />} />
          <Route path="/purchase-order/new" element={<PurchaseOrderNewPage />} />
          <Route path="/purchase-order/:po_id" element={<PurchaseOrderDetailPage />} />
          <Route path="/vendor" element={<VendorListPage />} />
        </Route>
        {menuLinks
          .filter((m) => !handledPaths.includes(m.path))
          .map((m) => (
            <Route key={m.path} path={m.path} element={<PlaceholderPage title={m.label} />} />
          ))}
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
