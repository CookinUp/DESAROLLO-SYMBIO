import { useEffect, useState } from 'react'
import OnboardingWizard from './components/shared/OnboardingWizard'
import CookieBanner from './components/shared/CookieBanner'
import api from './utils/api'
import { Routes, Route, Navigate } from 'react-router-dom'
import useAuthStore from './hooks/useAuthStore'
import APPCCRegistrosPage from './pages/appcc-registros/APPCCRegistrosPage'
import EquiposPage from './pages/appcc-registros/EquiposPage'
import RegistrosPage from './pages/appcc-registros/RegistrosPage'
import CierresPage from './pages/appcc-registros/CierresPage'
import LoginPage from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'
import VerifyEmailPage from './pages/auth/VerifyEmailPage'
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage'
import ResetPasswordPage from './pages/auth/ResetPasswordPage'
import DashboardLayout from './components/shared/DashboardLayout'
import HomePage from './pages/dashboard/HomePage'
import SuppliersPage from './pages/ingredients/SuppliersPage'
import ProductsPage from './pages/ingredients/ProductsPage'
import BaseRecipesPage from './pages/recipes/BaseRecipesPage'
import FichasTecnicasPage from './pages/recipes/FichasTecnicasPage'
import CalculadoraRecetasPage from './pages/recipes/CalculadoraRecetasPage'
import AlbaranPage from './pages/ingredients/AlbaranPage'
import CartasPage from './pages/cartas/CartasPage'
import ChatPage from './pages/chat/ChatPage'
import MenusPage from './pages/menus/MenusPage'
import OperativasPage from './pages/operativas/OperativasPage'
import InventarioPage from './pages/operativas/InventarioPage'
import RestaurantsPage from './pages/restaurants/RestaurantsPage'
import BusinessClientsPage from './pages/restaurants/BusinessClientsPage'
import UsersPage from './pages/admin/UsersPage'
import DevicesPage from './pages/admin/DevicesPage'
import LicensePage from './pages/admin/LicensePage'
import ProfilePage from './pages/admin/ProfilePage'
import ConsultoriaPage from './pages/consultoria/ConsultoriaPage'
import SuperAdminBilling from './pages/superadmin/SuperAdminBilling'
import SuperAdminEmpresa from './pages/superadmin/SuperAdminEmpresa'
import SuperAdminInformeClientes from './pages/superadmin/SuperAdminInformeClientes'
import SuperAdminDashboard from './pages/superadmin/SuperAdminDashboard'
import SuperAdminLicenses from './pages/superadmin/SuperAdminLicenses'
import SuperAdminUsers from './pages/superadmin/SuperAdminUsers'
import SuperAdminGastos from './pages/superadmin/SuperAdminGastos'
import SuperAdminBalance from './pages/superadmin/SuperAdminBalance'
import SuperAdminContratos from './pages/superadmin/SuperAdminContratos'

function PrivateRoute({ children, roles }) {
  const { user, isAuthenticated, isLoading } = useAuthStore()
  const [loadingTimeout, setLoadingTimeout] = useState(false)
  useEffect(() => {
    if (isLoading) {
      const t = setTimeout(() => setLoadingTimeout(true), 6000)
      return () => clearTimeout(t)
    }
  }, [isLoading])

  if (isLoading) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4">
      <div className="spinner w-10 h-10" />
      {loadingTimeout && (
        <div className="text-center">
          <p className="text-gray-500 text-sm mb-3">La carga está tardando más de lo esperado...</p>
          <button onClick={() => window.location.reload()} className="px-4 py-2 bg-symbio-red text-white rounded-lg text-sm font-semibold">
            Recargar página
          </button>
        </div>
      )}
    </div>
  )
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user?.role)) return <Navigate to={user?.role === 'superadmin' ? '/superadmin' : '/dashboard'} replace />
  return children
}

export default function App() {
  const { init } = useAuthStore()
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [onboardingChecked, setOnboardingChecked] = useState(false)

  useEffect(() => { init() }, [])

  // Verificar si el nuevo admin necesita onboarding
  const { user, isAuthenticated } = useAuthStore()
  useEffect(() => {
    if (!isAuthenticated || !user || user.role === 'superadmin' || onboardingChecked) return
    setOnboardingChecked(true)
    api.get('/onboarding/status')
      .then(r => { if (r.data.show || r.data.show_onboarding) setShowOnboarding(true) })
      .catch(() => {})
  }, [isAuthenticated, user, onboardingChecked])

  return (
    <>
      {showOnboarding && <OnboardingWizard onComplete={() => setShowOnboarding(false)} />}
      <CookieBanner />
      <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/superadmin" element={<PrivateRoute roles={["superadmin"]}><DashboardLayout /></PrivateRoute>}>
        <Route index element={<SuperAdminDashboard />} />
        <Route path="licenses" element={<SuperAdminLicenses />} />
        <Route path="users" element={<SuperAdminUsers />} />
        <Route path="billing" element={<SuperAdminBilling />} />
        <Route path="empresa" element={<SuperAdminEmpresa />} />
        <Route path="informe-clientes" element={<SuperAdminInformeClientes />} />
        <Route path="gastos" element={<SuperAdminGastos />} />
        <Route path="balance" element={<SuperAdminBalance />} />
        <Route path="contratos" element={<SuperAdminContratos />} />
      </Route>
      <Route path="/dashboard" element={<PrivateRoute roles={["admin","chef","staff","chef_ejecutivo","management"]}><DashboardLayout /></PrivateRoute>}>
        <Route index element={<HomePage />} />
        <Route path="suppliers" element={<SuppliersPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="base-recipes" element={<BaseRecipesPage />} />
        <Route path="fichas-tecnicas" element={<FichasTecnicasPage />} />
        <Route path="calculadora" element={<CalculadoraRecetasPage />} />
        <Route path="albaran" element={<AlbaranPage />} />
        <Route path="cartas" element={<CartasPage />} />
        <Route path="chat" element={<ChatPage />} />
        <Route path="menus" element={<MenusPage />} />
        <Route path="operativas" element={<OperativasPage />} />
        <Route path="appcc-registros" element={<APPCCRegistrosPage />}>
          <Route path="equipos" element={<EquiposPage />} />
          <Route path="registros" element={<RegistrosPage />} />
          <Route path="cierres" element={<CierresPage />} />
        </Route>
        <Route path="semielaborados" element={<InventarioPage />} />
        <Route path="restaurants" element={<RestaurantsPage />} />
        <Route path="clients" element={<BusinessClientsPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="devices" element={<DevicesPage />} />
        <Route path="license" element={<LicensePage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="consultoria" element={<ConsultoriaPage />} />
      </Route>
      <Route path="/" element={<Navigate to={useAuthStore.getState().user?.role === 'superadmin' ? '/superadmin' : '/dashboard'} replace />} />
      <Route path="*" element={<Navigate to={useAuthStore.getState().user?.role === 'superadmin' ? '/superadmin' : '/dashboard'} replace />} />
    </Routes>
    </>
  )
}
    
