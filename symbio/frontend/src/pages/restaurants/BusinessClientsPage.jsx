import { useEffect, useState, useCallback } from 'react'
import { Plus, Search, Edit2, Trash2, X, Users, ChevronLeft, ChevronRight, Upload, Building2, Phone, Mail, Globe, CreditCard } from 'lucide-react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import useAuthStore from '../../hooks/useAuthStore'
import Pagination from '../../components/shared/Pagination'

export default function BusinessClientsPage() {
  const { user } = useAuthStore()
  const [clients, setClients] = useState([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [saving, setSaving] = useState(false)
  const [logoFile, setLogoFile] = useState(null)
  const limit = 20
  const isAdmin = user?.role === 'admin'
  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm()
  const appliesVat = watch('appliesVat')

  const load = useCallback((forcePage) => {
    setLoading(true)
    api.get('/business-clients', { params: { search, page: forcePage ?? page, limit } })
      .then(r => { setClients(r.data.clients || []); setTotal(r.data.total || 0) })
      .catch(() => {}).finally(() => setLoading(false))
  }, [search, page])

  useEffect(() => { load() }, [load])

  const openCreate = () => { reset({ country: 'España', appliesVat: false, vatRate: 0.21 }); setLogoFile(null); setModal('create') }
  const openEdit = (c) => {
    reset({ nif: c.nif || '', name: c.name, address: c.address || '', postalCode: c.postal_code || '', city: c.city || '', province: c.province || '', country: c.country || 'España', phone: c.phone || '', email: c.email || '', website: c.website || '', contactName: c.contact_name || '', contactRole: c.contact_role || '', contactPhone: c.contact_phone || '', contactEmail: c.contact_email || '', paymentMethod: c.payment_method || '', appliesVat: !!c.applies_vat, vatRate: c.vat_rate || 0.21, notes: c.notes || '' })
    setLogoFile(null); setModal(c)
  }

  const onSubmit = async (data) => {
    setSaving(true)
    try {
      let id
      if (modal === 'create') { const r = await api.post('/business-clients', data); id = r.data.id; toast.success('Cliente creado') }
      else { await api.put(`/business-clients/${modal.id}`, data); id = modal.id; toast.success('Cliente actualizado') }
      if (logoFile && id) {
        const fd = new FormData(); fd.append('logo', logoFile)
        await api.post(`/business-clients/upload-logo/${id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      }
      if (modal === 'create') setSearch(data.name || '')
      setPage(1); load(1); setModal(null)
    } catch (err) { toast.error(err.response?.data?.error || 'Error al guardar') }
    finally { setSaving(false) }
  }

  const deleteClient = async (id) => {
    if (!confirm('¿Eliminar este cliente?')) return
    try { await api.delete(`/business-clients/${id}`); toast.success('Cliente eliminado'); load() }
    catch (err) { toast.error(err.response?.data?.error || 'Error') }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div><h1 className="text-2xl font-bold text-symbio-black">Clientes</h1><p className="text-gray-500 text-sm">{total} clientes de asesoría</p></div>
        {isAdmin && <button onClick={openCreate} className="btn-primary"><Plus size={18} />Nuevo cliente</button>}
      </div>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} placeholder="Buscar cliente..." className="input-field pl-9" />
      </div>

      {loading ? <div className="flex justify-center py-12"><div className="spinner w-10 h-10" /></div> : clients.length === 0 ? (
        <div className="card text-center py-16">
          <Users size={48} className="mx-auto text-gray-200 mb-4" />
          <p className="text-gray-500 font-medium">No hay clientes todavía</p>
          {isAdmin && <button onClick={openCreate} className="btn-primary btn-sm mt-4 inline-flex"><Plus size={14} />Crear cliente</button>}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {clients.map(c => (
            <div key={c.id} className="card hover:shadow-symbio-lg transition-shadow">
              <div className="flex items-start gap-3 mb-3">
                {c.logo_url
                  ? <img src={c.logo_url} alt={c.name} className="w-14 h-14 object-contain rounded-xl border border-gray-100 flex-shrink-0" onError={e => e.target.style.display='none'} />
                  : <div className="w-14 h-14 rounded-xl bg-symbio-beige flex items-center justify-center flex-shrink-0"><Building2 size={24} className="text-gray-400" /></div>
                }
                <div className="min-w-0">
                  <p className="font-bold text-symbio-black truncate">{c.name}</p>
                  {c.nif && <p className="text-xs text-gray-400">{c.nif}</p>}
                  {c.restaurant_count > 0 && <span className="badge-blue text-xs">{c.restaurant_count} restaurante{c.restaurant_count !== 1 ? 's' : ''}</span>}
                </div>
              </div>
              <div className="space-y-1 text-xs text-gray-500">
                {c.city && <p>📍 {c.city}{c.province ? `, ${c.province}` : ''}</p>}
                {c.phone && <p className="flex items-center gap-1"><Phone size={11} />{c.phone}</p>}
                {c.email && <p className="flex items-center gap-1 truncate"><Mail size={11} />{c.email}</p>}
                {c.contact_name && <p>👤 {c.contact_name}{c.contact_role ? ` — ${c.contact_role}` : ''}</p>}
                <div className="flex items-center gap-2 mt-1">
                  {c.applies_vat ? <span className="badge-orange">IVA {(parseFloat(c.vat_rate)*100).toFixed(0)}%</span> : <span className="badge-gray">Sin IVA</span>}
                  {c.payment_method && <span className="badge-gray">{c.payment_method}</span>}
                </div>
              </div>
              {isAdmin && (
                <div className="flex gap-2 mt-4">
                  <button onClick={() => openEdit(c)} className="btn-outline btn-sm flex-1"><Edit2 size={14} />Editar</button>
                  <button onClick={() => deleteClient(c.id)} className="btn-danger btn-sm"><Trash2 size={14} /></button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Pagination page={page} total={total} limit={limit} onPageChange={setPage} />
      {modal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-2xl my-4">
            <div className="flex items-center justify-between p-6 border-b sticky top-0 bg-white rounded-t-2xl z-10">
              <h2 className="text-lg font-bold">{modal === 'create' ? 'Nuevo cliente' : `Editar: ${modal.name}`}</h2>
              <button onClick={() => setModal(null)}><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2"><label className="label">Nombre / Razón social *</label><input {...register('name', { required: 'Requerido' })} className={`input-field ${errors.name ? 'input-error' : ''}`} />{errors.name && <p className="error-msg">{errors.name.message}</p>}</div>
                <div><label className="label">NIF/CIF</label><input {...register('nif')} className="input-field" /></div>
                <div><label className="label">Teléfono</label><input {...register('phone')} className="input-field" /></div>
                <div><label className="label">Email</label><input {...register('email')} type="email" className="input-field" /></div>
                <div><label className="label">Web</label><input {...register('website')} className="input-field" /></div>
                <div className="sm:col-span-2"><label className="label">Dirección</label><input {...register('address')} className="input-field" /></div>
                <div><label className="label">Código postal</label><input {...register('postalCode')} className="input-field" /></div>
                <div><label className="label">Ciudad</label><input {...register('city')} className="input-field" /></div>
                <div><label className="label">Provincia</label><input {...register('province')} className="input-field" /></div>
                <div><label className="label">País</label><input {...register('country')} className="input-field" /></div>
                <div><label className="label">Persona de contacto</label><input {...register('contactName')} className="input-field" /></div>
                <div><label className="label">Cargo</label><input {...register('contactRole')} className="input-field" /></div>
                <div><label className="label">Tel. contacto</label><input {...register('contactPhone')} className="input-field" /></div>
                <div><label className="label">Email contacto</label><input {...register('contactEmail')} type="email" className="input-field" /></div>
                <div><label className="label">Forma de pago</label><input {...register('paymentMethod')} placeholder="Efectivo, Transferencia..." className="input-field" /></div>
                <div className="sm:col-span-2">
                  <div className="bg-symbio-beige rounded-xl p-4 space-y-3">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input {...register('appliesVat')} type="checkbox" className="w-4 h-4 accent-symbio-red" />
                      <span className="font-semibold text-sm">Aplicar IVA en presupuestos</span>
                    </label>
                    {appliesVat && (
                      <div><label className="label text-xs">Tipo de IVA</label>
                        <select {...register('vatRate')} className="input-field w-auto">
                          <option value="0.04">4% (superreducido)</option>
                          <option value="0.10">10% (reducido)</option>
                          <option value="0.21">21% (general)</option>
                        </select>
                      </div>
                    )}
                  </div>
                </div>
                <div className="sm:col-span-2"><label className="label">Notas</label><textarea {...register('notes')} rows={2} className="input-field resize-none" /></div>
                <div className="sm:col-span-2">
                  <label className="label">Logo del cliente</label>
                  <div className="flex items-center gap-3">
                    {modal !== 'create' && modal.logo_url && <img src={modal.logo_url} alt="Logo" className="w-16 h-16 object-contain rounded-lg border border-gray-100" onError={e => e.target.style.display='none'} />}
                    <label className="btn-secondary btn-sm cursor-pointer"><Upload size={14} />Subir logo<input type="file" accept="image/*" className="hidden" onChange={e => setLogoFile(e.target.files[0])} /></label>
                    {logoFile && <span className="text-xs text-green-600 font-medium">✓ {logoFile.name}</span>}
                  </div>
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button>
                <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : 'Guardar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
