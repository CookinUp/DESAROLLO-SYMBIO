import { useState, useEffect, useCallback } from 'react'
import { useForm } from 'react-hook-form'
import { Plus, Search, Edit2, Trash2, X, FileText, CheckCircle, Clock, Download, Eye } from 'lucide-react'
import api from '../../utils/api'
import toast from 'react-hot-toast'

const FORMA_PAGO = ['Transferencia bancaria', 'Domiciliación bancaria', 'Tarjeta de crédito', 'PayPal', 'Otro']

function Badge({ firmado }) {
  return firmado
    ? <span className="badge-green text-xs px-2 py-0.5 rounded-full flex items-center gap-1"><CheckCircle size={10} />Firmado</span>
    : <span className="badge-yellow text-xs px-2 py-0.5 rounded-full flex items-center gap-1"><Clock size={10} />Pendiente</span>
}

export default function SuperAdminContratos() {
  const [contratos, setContratos] = useState([])
  const [clients, setClients] = useState([])
  const [licenses, setLicenses] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [filterFirmado, setFilterFirmado] = useState('')
  const [loading, setLoading] = useState(false)
  const [modal, setModal] = useState(null) // null | { type: 'create'|'edit', contrato? }
  const [saving, setSaving] = useState(false)
  const { register, handleSubmit, reset, watch, setValue } = useForm()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page, search, firmado: filterFirmado }
      const res = await api.get('/superadmin/contratos', { params })
      setContratos(res.data.contratos || [])
      setTotal(res.data.total || 0)
    } catch { toast.error('Error cargando contratos') }
    finally { setLoading(false) }
  }, [page, search, filterFirmado])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    // Cargar licencias para el selector de licencia vinculada
    api.get('/licenses?limit=200').then(r => {
      const lics = r.data.licenses || []
      setLicenses(lics)
      // Extraer clientes únicos de las licencias (clientes de licencia, no business clients)
      const cls = {}
      lics.forEach(l => {
        if (l.client_id && !cls[l.client_id]) {
          cls[l.client_id] = { id: l.client_id, company_name: l.company_name || l.admin_email || `Cliente ${l.client_id}` }
        }
      })
      setClients(Object.values(cls).sort((a, b) => a.company_name.localeCompare(b.company_name)))
    }).catch(() => {})
  }, [])

  const openCreate = () => {
    reset({ permanenciaMeses: 12, formaPago: 'Transferencia bancaria', firmado: false, incluyeAppcc: false, incluyeConsultoria: false, precioMensualBase: '', precioMensual: '', precioAnual: '', lugarFirma: '' })
    setModal({ type: 'create' })
  }

  const openEdit = async (c) => {
    reset({
      clientId: c.client_id, licenseId: c.license_id || '',
      fechaContrato: c.fecha_contrato?.slice(0, 10) || '',
      fechaInicio: c.fecha_inicio?.slice(0, 10) || '',
      fechaFin: c.fecha_fin?.slice(0, 10) || '',
      planNombre: c.plan_nombre || '', precioMensual: c.precio_mensual || '',
      precioAnual: c.precio_anual || '', maxRestaurantes: c.max_restaurantes || '',
      incluyeAppcc: !!c.incluye_appcc, incluyeConsultoria: !!c.incluye_consultoria,
      permanenciaMeses: c.permanencia_meses || 12, formaPago: c.forma_pago || 'Transferencia bancaria',
      firmado: !!c.firmado, fechaFirma: c.fecha_firma?.slice(0, 10) || '',
      firmadoPor: c.firmado_por || '', firmadoCargo: c.firmado_cargo || '', firmadoDni: c.firmado_dni || '', lugarFirma: c.lugar_firma || '', notas: c.notas || '',
      clausulasAdicionales: c.clausulas_adicionales || ''
    })
    setModal({ type: 'edit', contrato: c })
  }

  const onSubmit = async (data) => {
    setSaving(true)
    try {
      if (modal.type === 'create') {
        await api.post('/superadmin/contratos', data)
        toast.success('Contrato creado')
      } else {
        await api.put(`/superadmin/contratos/${modal.contrato.id}`, data)
        toast.success('Contrato actualizado')
      }
      setModal(null); load()
    } catch (err) { toast.error(err.response?.data?.error || 'Error') }
    finally { setSaving(false) }
  }

  const onDelete = async (c) => {
    if (!confirm(`¿Eliminar contrato ${c.numero}?`)) return
    try { await api.delete(`/superadmin/contratos/${c.id}`); toast.success('Eliminado'); load() }
    catch { toast.error('Error al eliminar') }
  }

  const openPdf = (c) => {
    const token = localStorage.getItem('accessToken')
    window.open(`/api/superadmin/contrato-pdf/${c.id}?token=${token}`, '_blank')
  }

  const firmado = watch('firmado')
  const incluyeAppcc = watch('incluyeAppcc')
  const incluyeConsultoria = watch('incluyeConsultoria')
  const licenseId = watch('licenseId')
  const precioMensualBase = watch('precioMensualBase')
  const precioAppccWatch = watch('precioAppcc')
  const precioConsultoriaModWatch = watch('precioConsultoriaMod')

  // Calcular precio total automáticamente según nº restaurantes
  const maxRestaurantesWatch = watch('maxRestaurantes')
  useEffect(() => {
    const lic = licenses.find(l => String(l.id) === String(licenseId))
    const basePorRest = parseFloat(precioMensualBase || lic?.price_monthly || 0)
    const nRest = parseInt(maxRestaurantesWatch) || 0
    // Si ilimitados (vacío o 0) solo aplica si precio base es 0
    const baseTotal = nRest > 0 ? basePorRest * nRest : (basePorRest === 0 ? 0 : basePorRest)
    const appcc = incluyeAppcc ? parseFloat(precioAppccWatch || lic?.precio_appcc_registros || 25) * (nRest > 0 ? nRest : 1) : 0
    const consultoria = incluyeConsultoria ? parseFloat(precioConsultoriaModWatch || lic?.precio_consultoria || 18) : 0
    const totalMensual = baseTotal + appcc + consultoria
    const totalAnual = totalMensual * 12
    if (!isNaN(totalMensual)) {
      setValue('precioMensual', totalMensual.toFixed(2))
      setValue('precioAnual', totalAnual.toFixed(2))
    }
  }, [incluyeAppcc, incluyeConsultoria, licenseId, precioMensualBase, precioAppccWatch, precioConsultoriaModWatch, maxRestaurantesWatch, licenses])

  return (
    <div className="p-4 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Contratos</h1>
          <p className="text-sm text-gray-500 mt-1">{total} contrato{total !== 1 ? 's' : ''} registrado{total !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={openCreate} className="btn-primary flex items-center gap-2"><Plus size={16} />Nuevo contrato</button>
      </div>

      {/* Filtros */}
      <div className="flex gap-3 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} placeholder="Buscar por nº o cliente..." className="input-field pl-9 text-sm" />
        </div>
        <select value={filterFirmado} onChange={e => { setFilterFirmado(e.target.value); setPage(1) }} className="input-field text-sm w-40">
          <option value="">Todos</option>
          <option value="1">Firmados</option>
          <option value="0">Pendientes</option>
        </select>
      </div>

      {/* Tabla */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-600">Nº Contrato</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600">Cliente</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600">Plan</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600">Precio/mes</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600">Fecha</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600">Estado</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={7} className="text-center py-8 text-gray-400">Cargando...</td></tr>
              ) : contratos.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-8 text-gray-400">No hay contratos</td></tr>
              ) : contratos.map(c => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono font-bold text-symbio-red">{c.numero}</td>
                  <td className="px-4 py-3 font-medium">{c.company_name || '-'}</td>
                  <td className="px-4 py-3 text-gray-600">{c.plan_nombre || '-'}</td>
                  <td className="px-4 py-3 font-semibold">{c.precio_mensual ? `${Number(c.precio_mensual).toLocaleString('es-ES', { minimumFractionDigits: 2 })} €` : '-'}</td>
                  <td className="px-4 py-3 text-gray-500">{c.fecha_contrato ? new Date(c.fecha_contrato).toLocaleDateString('es-ES') : '-'}</td>
                  <td className="px-4 py-3"><Badge firmado={c.firmado} /></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => openPdf(c)} className="p-1.5 text-gray-400 hover:text-symbio-red" title="Ver PDF"><FileText size={15} /></button>
                      <button onClick={() => openEdit(c)} className="p-1.5 text-gray-400 hover:text-blue-600" title="Editar"><Edit2 size={15} /></button>
                      <button onClick={() => onDelete(c)} className="p-1.5 text-gray-400 hover:text-red-600" title="Eliminar"><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL CREAR/EDITAR */}
      {modal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl my-4">
            <div className="flex items-center justify-between p-5 border-b">
              <div>
                <h2 className="text-lg font-bold">{modal.type === 'create' ? 'Nuevo contrato' : `Editar ${modal.contrato?.numero}`}</h2>
                <p className="text-sm text-gray-500">Rellena los datos del contrato</p>
              </div>
              <button onClick={() => setModal(null)}><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit(onSubmit)} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">

              {/* Cliente y licencia */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Cliente *</label>
                  <select {...register('clientId', { required: true })} className="input-field">
                    <option value="">Seleccionar cliente...</option>
                    {clients.map(c => <option key={c.id} value={c.id}>{c.company_name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Licencia vinculada</label>
                  <select {...register('licenseId')} className="input-field">
                    <option value="">Sin vincular</option>
                    {licenses.map(l => <option key={l.id} value={l.id}>{l.company_name} — {l.plan_name}</option>)}
                  </select>
                </div>
              </div>

              {/* Fechas */}
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="label">Fecha contrato *</label>
                  <input type="date" {...register('fechaContrato', { required: true })} className="input-field" />
                </div>
                <div>
                  <label className="label">Fecha inicio</label>
                  <input type="date" {...register('fechaInicio')} className="input-field" />
                </div>
                <div>
                  <label className="label">Fecha fin</label>
                  <input type="date" {...register('fechaFin')} className="input-field" />
                </div>
              </div>

              {/* Plan y precios */}
              <div>
                <label className="label">Plan contratado</label>
                <input {...register('planNombre')} placeholder="Ej: Symbio Enterprise" className="input-field" />
              </div>
              <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                <p className="text-sm font-semibold text-gray-700">💰 Precios</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Precio base plan (€/restaurante/mes)</label>
                    <input type="number" step="0.01" {...register('precioMensualBase')} placeholder="Precio por restaurante/mes" className="input-field" />
                    <p className="text-xs text-gray-400 mt-1">💡 Se multiplica por el nº de establecimientos. Si es ilimitado (0), solo aplica si el precio es 0.</p>
                  </div>
                  <div>
                    <label className="label">Módulo APPCC (€/mes)</label>
                    <input type="number" step="0.01" {...register('precioAppcc')} defaultValue="25" className="input-field" disabled={!incluyeAppcc} />
                  </div>
                  <div>
                    <label className="label">Módulo Consultoría (€/mes)</label>
                    <input type="number" step="0.01" {...register('precioConsultoriaMod')} defaultValue="18" className="input-field" disabled={!incluyeConsultoria} />
                  </div>
                  <div>
                    <label className="label">Nº establecimientos</label>
                    <input type="number" {...register('maxRestaurantes')} placeholder="Vacío = ilimitados" className="input-field" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 pt-2 border-t border-gray-200">
                  <div>
                    <label className="label">Total mensual (€) <span className="text-xs text-green-600 font-normal">✓ calculado</span></label>
                    <input type="number" step="0.01" {...register('precioMensual')} readOnly className="input-field bg-white font-bold text-symbio-red text-lg" />
                  </div>
                  <div>
                    <label className="label">Total anual (€) <span className="text-xs text-green-600 font-normal">✓ calculado</span></label>
                    <input type="number" step="0.01" {...register('precioAnual')} readOnly className="input-field bg-white font-bold text-symbio-red text-lg" />
                  </div>
                </div>
              </div>

              {/* Condiciones */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Permanencia (meses)</label>
                  <input type="number" {...register('permanenciaMeses')} className="input-field" />
                </div>
                <div>
                  <label className="label">Forma de pago</label>
                  <select {...register('formaPago')} className="input-field">
                    {FORMA_PAGO.map(f => <option key={f} value={f}>{f}</option>)}
                  </select>
                </div>
              </div>

              {/* Módulos */}
              <div className="flex gap-6">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" {...register('incluyeAppcc')} className="w-4 h-4 accent-symbio-red" />
                  <span className="text-sm font-medium">Incluye módulo APPCC</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" {...register('incluyeConsultoria')} className="w-4 h-4 accent-symbio-red" />
                  <span className="text-sm font-medium">Incluye módulo Consultoría</span>
                </label>
              </div>

              {/* Firma */}
              <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" {...register('firmado')} className="w-4 h-4 accent-green-600" />
                  <span className="text-sm font-semibold">Contrato firmado</span>
                </label>
                {firmado && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="label">Fecha de firma</label>
                      <input type="date" {...register('fechaFirma')} className="input-field" />
                    </div>
                    <div>
                      <label className="label">Firmado por (nombre completo)</label>
                      <input {...register('firmadoPor')} placeholder="Nombre del firmante" className="input-field" />
                    </div>
                    <div>
                      <label className="label">Cargo del firmante</label>
                      <input {...register('firmadoCargo')} placeholder="Ej: Director de IT, CEO..." className="input-field" />
                    </div>
                    <div>
                      <label className="label">DNI/NIF del firmante</label>
                      <input {...register('firmadoDni')} placeholder="Ej: 12345678A" className="input-field" />
                    </div>
                    <div className="col-span-2">
                      <label className="label">Lugar de firma</label>
                      <input {...register('lugarFirma')} placeholder="Ej: Marbella, Málaga..." className="input-field" />
                    </div>
                  </div>
                )}
              </div>

              {/* Cláusulas adicionales */}
              <div>
                <label className="label">Cláusulas adicionales <span className="text-gray-400 font-normal">(opcional — si vacío se usan las cláusulas estándar)</span></label>
                <textarea {...register('clausulasAdicionales')} rows={4} placeholder="Escribe aquí las cláusulas específicas de este contrato..." className="input-field resize-none" />
              </div>

              {/* Notas internas */}
              <div>
                <label className="label">Notas internas</label>
                <textarea {...register('notas')} rows={2} placeholder="Notas solo visibles para superadmin..." className="input-field resize-none" />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setModal(null)} className="btn-outline">Cancelar</button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Guardando...' : modal.type === 'create' ? 'Crear contrato' : 'Guardar cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
