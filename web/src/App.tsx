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
  '/purchasing/purchase-request',
  '/purchasing/purchase-request/report',
  '/purchasing/purchase-order',
  '/purchasing/vendor',
  '/inventory/goods-received',
  '/inventory/goods-received/notes',
  '/inventory/goods-received/report',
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
        <Route path="/purchasing/purchase-request" element={<PurchaseRequestPage />} />
        <Route path="/purchasing/purchase-request/report" element={<ComingSoonPage title="Report PR" />} />
        <Route path="/inventory/goods-received/notes" element={<ComingSoonPage title="Goods Received Notes" />} />
        <Route path="/inventory/goods-received" element={<ComingSoonPage title="Goods Received" />} />
        <Route path="/inventory/goods-received/report" element={<ComingSoonPage title="GRC Report" />} />
        <Route element={<PurchaseOrderLayout />}>
          <Route path="/purchasing/purchase-order" element={<PurchaseOrderListPage />} />
          <Route path="/purchasing/purchase-order/new" element={<PurchaseOrderNewPage />} />
          <Route path="/purchasing/purchase-order/:po_id" element={<PurchaseOrderDetailPage />} />
          <Route path="/purchasing/vendor" element={<VendorListPage />} />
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
