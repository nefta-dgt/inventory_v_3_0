import { Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from './auth'
import { menuLinks } from './menu'
import PurchasingLayout from './layouts/PurchasingLayout'
import InventoryLayout from './layouts/InventoryLayout'
import AssetsLayout from './layouts/AssetsLayout'
import InitialBalanceFormPage from './pages/assets/InitialBalanceFormPage'
import InitialBalanceHistoryPage from './pages/assets/InitialBalanceHistoryPage'
import SkuAssetListPage from './pages/assets/SkuAssetListPage'
import StockOpnamePage from './pages/assets/StockOpnamePage'
import LoginPage from './pages/LoginPage'
import PlaceholderPage from './pages/PlaceholderPage'
import ComingSoonPage from './pages/ComingSoonPage'
import PurchaseRequestPage, { NewRequestPage } from './pages/purchase-request/PurchaseRequestPage'
import { OrderEditPage, RequestListPage } from './pages/purchase-order/OrderEditorPage'
import OrderListPage from './pages/purchase-order/OrderListPage'
import OrderDetailPage from './pages/purchase-order/OrderDetailPage'
import OrderDocumentPage from './pages/purchase-order/OrderDocumentPage'
import PaymentPage from './pages/purchase-order/PaymentPage'
import ReportDocumentPage from './pages/purchase-order/ReportDocumentPage'
import ReportPage from './pages/purchase-order/ReportPage'
import MasterPage from './pages/purchasing-master/MasterPage'
import ReceivePage from './pages/goods-received/ReceivePage'
import ReceiptDetailPage from './pages/goods-received/ReceiptDetailPage'
import ReceiptListPage from './pages/goods-received/ReceiptListPage'
import SkuListPage from './pages/sku/SkuListPage'
import StockLayout from './pages/sku/StockLayout'
import PilihBagianPage from './pages/PilihBagianPage'
import { firstLinkOf, readChosenSection, sectionOfPath, SWITCH_MENU_PERMISSION } from './sections'
import type { SectionKey } from './sections'

// Path yang sudah punya halaman sendiri; sisanya memakai PlaceholderPage.
const handledPaths = [
  '/purchase-request',
  '/purchase-request-list',
  '/purchasing/request-list',
  '/purchasing/purchase-order',
  '/purchasing/payment',
  '/purchasing/report',
  '/purchasing/vendor',
  '/purchasing/owner',
  '/purchasing/ship-to',
  '/purchasing/cost-of-accounting',
  '/inventory/stock',
  '/goods-received',
  '/goods-received/list',
  '/assets/initial-balance',
  '/assets/initial-balance/history',
  '/assets/sku',
  '/assets/stock-opname',
]

// Route placeholder untuk menu yang belum punya halaman sendiri, per bagian.
function placeholderRoutes(section: SectionKey) {
  return menuLinks
    .filter((m) => !handledPaths.includes(m.path) && sectionOfPath(m.path)?.key === section)
    .map((m) => <Route key={m.path} path={m.path} element={<PlaceholderPage title={m.label} />} />)
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <p className="p-8 text-slate-500">Loading...</p>
  if (!user) return <Navigate to="/login" replace />
  return children
}

// Arah halaman "/": user dengan izin switch menu ke halaman pilih bagian bila belum memilih
// di sesi ini; selain itu ke menu pertama yang boleh dibuka.
function HomeRedirect() {
  const { can } = useAuth()
  if (can(SWITCH_MENU_PERMISSION)) {
    const chosen = readChosenSection()
    const target = chosen && firstLinkOf(chosen, can)
    return <Navigate to={target ? target.path : '/menu'} replace />
  }
  const first = menuLinks.find((m) => can(m.permission)) ?? menuLinks[0]
  return <Navigate to={first.path} replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/menu"
        element={
          <RequireAuth>
            <PilihBagianPage />
          </RequireAuth>
        }
      />
      <Route
        path="/"
        element={
          <RequireAuth>
            <HomeRedirect />
          </RequireAuth>
        }
      />
      <Route
        element={
          <RequireAuth>
            <PurchasingLayout key="purchase-request" sectionKey="purchase-request" />
          </RequireAuth>
        }
      >
        {/* key: both pages use the same component, so their state must not carry over */}
        <Route path="/purchase-request/new" element={<NewRequestPage />} />
        <Route path="/purchase-request/:prId?" element={<PurchaseRequestPage key="mine" />} />
        <Route path="/purchase-request-list/:prId?" element={<PurchaseRequestPage key="admin" admin />} />
      </Route>
      <Route
        path="/purchasing/purchase-order/:poId/document"
        element={
          <RequireAuth>
            <OrderDocumentPage />
          </RequireAuth>
        }
      />
      <Route
        path="/purchasing/report/document"
        element={
          <RequireAuth>
            <ReportDocumentPage />
          </RequireAuth>
        }
      />
      <Route
        element={
          <RequireAuth>
            <PurchasingLayout key="purchasing" sectionKey="purchasing" />
          </RequireAuth>
        }
      >
        <Route path="/purchasing/request-list" element={<RequestListPage />} />
        <Route path="/purchasing/purchase-order" element={<OrderListPage />} />
        <Route path="/purchasing/purchase-order/:poId" element={<OrderDetailPage />} />
        <Route path="/purchasing/purchase-order/:poId/edit" element={<OrderEditPage />} />
        <Route path="/purchasing/payment" element={<PaymentPage />} />
        <Route path="/purchasing/report" element={<ReportPage />} />
        <Route path="/purchasing/vendor" element={<MasterPage key="vendors" kind="vendors" />} />
        <Route path="/purchasing/owner" element={<MasterPage key="owners" kind="owners" />} />
        <Route path="/purchasing/ship-to" element={<MasterPage key="ship-tos" kind="ship-tos" />} />
        <Route path="/purchasing/cost-of-accounting" element={<MasterPage key="cost-of-accounting" kind="cost-of-accounting" />} />
        {placeholderRoutes('purchasing')}
      </Route>
      <Route
        element={
          <RequireAuth>
            <PurchasingLayout key="goods-received" sectionKey="goods-received" />
          </RequireAuth>
        }
      >
        <Route path="/goods-received" element={<ReceivePage />} />
        <Route path="/goods-received/list" element={<ReceiptListPage />} />
        <Route path="/goods-received/list/:grId" element={<ReceiptDetailPage />} />
      </Route>
      <Route
        element={
          <RequireAuth>
            <InventoryLayout />
          </RequireAuth>
        }
      >
        <Route element={<StockLayout />}>
          <Route path="/inventory/stock" element={<SkuListPage />} />
          <Route path="/inventory/stock/levels" element={<ComingSoonPage title="Stock" />} />
          <Route path="/inventory/stock/opname" element={<ComingSoonPage title="Stock Opname" />} />
        </Route>
        {placeholderRoutes('inventory')}
      </Route>
      <Route
        element={
          <RequireAuth>
            <AssetsLayout />
          </RequireAuth>
        }
      >
        <Route path="/assets/initial-balance" element={<InitialBalanceFormPage />} />
        <Route path="/assets/initial-balance/history" element={<InitialBalanceHistoryPage />} />
        <Route path="/assets/sku" element={<SkuAssetListPage />} />
        <Route path="/assets/stock-opname" element={<StockOpnamePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
