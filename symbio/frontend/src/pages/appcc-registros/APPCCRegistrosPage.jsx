import { useState, useEffect } from 'react'
import { ClipboardCheck, Thermometer, Plus, Settings, FileText, Lock, ChevronRight, AlertTriangle, CheckCircle, Clock } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import api from '../../utils/api'
import useAuthStore from '../../hooks/useAuthStore'
import toast from 'react-hot-toast'

export default function APPCCRegistrosPage() {
  const { user } = useAuthStore()
  const location = useLocation()
  const [hasAccess, setHasAccess] = useState(null)
  const [stats, setStats] = useState(null)

  useEffect(() => {
    // Verificar acceso al módulo
    api.get('/licenses/my-license')
      .then(r => {
        const lic = r.data.license
        setHasAccess(lic?.mod_appcc_registros || user?.role === 'superadmin')
      })
      .catch(() => setHasAccess(false))
  }, [])

  if (hasAccess === null) return <div className="flex justify-center py-20"><div className="spinner w-10 h-10" /></div>

  if (!hasAccess) return (
    <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
      <div className="w-20 h-20 rounded-full bg-symbio-beige flex items-center justify-center">
        <Lock size={36} className="text-symbio-red" />
      </div>
      <h2 className="text-2xl font-bold">Módulo de Registros APPCC</h2>
      <p className="text-gray-500 max-w-md">Este módulo no está incluido en tu plan actual. Incluye registros de temperaturas, limpieza, aceites y más para cumplir con la normativa sanitaria.</p>
      <div className="bg-symbio-beige rounded-xl p-6 max-w-sm">
        <p className="text-2xl font-bold text-symbio-red">25 € + IVA</p>
        <p className="text-sm text-gray-500">por restaurante / mes</p>
        <p className="text-xs text-gray-400 mt-2">Disponible para planes Symbio One y Symbio Enterprise</p>
      </div>
      <a href="mailto:admin@cookinup.es" className="btn-primary">Contratar módulo</a>
    </div>
  )

  const isRoot = location.pathname === '/dashboard/appcc-registros' || location.pathname === '/dashboard/appcc-registros/'

  if (!isRoot) return <Outlet />

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ClipboardCheck size={24} className="text-symbio-red" />
            Registros de Control APPCC
          </h1>
          <p className="text-sm text-gray-500 mt-1">Gestión de controles sanitarios y trazabilidad</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <NavLink to="equipos" className="card-hover flex items-center gap-4 p-5">
          <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center flex-shrink-0">
            <Thermometer size={24} className="text-blue-600" />
          </div>
          <div className="flex-1">
            <p className="font-bold">Equipos y elementos</p>
            <p className="text-xs text-gray-500">Cámaras, freidoras, superficies...</p>
          </div>
          <ChevronRight size={16} className="text-gray-400" />
        </NavLink>

        <NavLink to="registros" className="card-hover flex items-center gap-4 p-5">
          <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center flex-shrink-0">
            <CheckCircle size={24} className="text-green-600" />
          </div>
          <div className="flex-1">
            <p className="font-bold">Registros de control</p>
            <p className="text-xs text-gray-500">Rellenar y consultar controles</p>
          </div>
          <ChevronRight size={16} className="text-gray-400" />
        </NavLink>

        <NavLink to="cierres" className="card-hover flex items-center gap-4 p-5">
          <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center flex-shrink-0">
            <FileText size={24} className="text-purple-600" />
          </div>
          <div className="flex-1">
            <p className="font-bold">Cierres mensuales</p>
            <p className="text-xs text-gray-500">Cerrar mes y exportar PDF</p>
          </div>
          <ChevronRight size={16} className="text-gray-400" />
        </NavLink>
      </div>

      <div className="card bg-amber-50 border border-amber-200">
        <div className="flex items-start gap-3">
          <AlertTriangle size={18} className="text-amber-600 mt-0.5 flex-shrink-0" />
          <div>
            <p className="font-semibold text-amber-800 text-sm">Normativa aplicable</p>
            <p className="text-xs text-amber-700 mt-1">
              Este módulo cumple con el <strong>Reglamento CE 852/2004</strong> sobre higiene alimentaria y el <strong>RD 3484/2000</strong> de normas de higiene para la elaboración, distribución y comercio de comidas preparadas.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
