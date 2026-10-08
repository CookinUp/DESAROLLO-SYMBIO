import { useEffect, useState, useCallback } from 'react'
import { Plus, Search, Edit2, Trash2, X, Users, Upload, Building2, Phone, Mail, Globe, CreditCard, FileText, ClipboardList, Receipt, CreditCard as CreditCardIcon, Eye, BarChart2, ExternalLink } from 'lucide-react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import api from '../../utils/api'
import useAuthStore from '../../hooks/useAuthStore'
import Pagination from '../../components/shared/Pagination'

function HistorialCliente({ clienteId }) {
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!clienteId) return
    Promise.all([
      api.get(`/consultoria/presupuestos?business_client_id=${clienteId}&limit=100`).catch(()=>({data:{}})),
      api.get(`/consultoria/trabajos?business_client_id=${clienteId}&limit=100`).catch(()=>({data:{}})),
      api.get(`/consultoria/albaranes?business_client_id=${clienteId}&limit=100`).catch(()=>({data:{}})),
      api.get(`/consultoria/facturas?business_client_id=${clienteId}&limit=100`).catch(()=>({data:{}})),
      api.get(`/consultoria/visitas?business_client_id=${clienteId}&limit=100`).catch(()=>({data:{}})),
      api.get(`/restaurants?business_client_id=${clienteId}&limit=100`).catch(()=>({data:{}})),
      api.get(`/cartas?business_client_id=${clienteId}&limit=100`).catch(()=>({data:{}})),
      api.get(`/menus?business_client_id=${clienteId}&limit=100`).catch(()=>({data:{}})),
    ]).then(([pres, trab, alb, fact, vis, rests, cartas, menus]) => {
      // Filtrar cartas y menús por business_client_id en el cliente
      const cartasFiltradas = (cartas.data.cartas || []).filter(c => String(c.business_client_id) === String(clienteId))
      const menusFiltrados = (menus.data.menus || []).filter(m => String(m.business_client_id) === String(clienteId))
      const restsFiltrados = (rests.data.restaurants || []).filter(r => String(r.business_client_id) === String(clienteId))
      const presFiltrados = (pres.data.presupuestos || pres.data.list || []).filter(p => String(p.business_client_id) === String(clienteId))
      const trabFiltrados = (trab.data.trabajos || trab.data.list || []).filter(t => String(t.business_client_id) === String(clienteId))
      const albFiltrados = (alb.data.albaranes || alb.data.list || []).filter(a => String(a.business_client_id) === String(clienteId))
      const factFiltradas = (fact.data.facturas || fact.data.list || []).filter(f => String(f.business_client_id) === String(clienteId))
      const visFiltradas = (vis.data.visitas || vis.data.list || []).filter(v => String(v.business_client_id) === String(clienteId))
      setData({
        presupuestos: presFiltrados,
        trabajos: trabFiltrados,
        albaranes: albFiltrados,
        facturas: factFiltradas,
        visitas: visFiltradas,
        restaurantes: restsFiltrados,
        cartas: cartasFiltradas,
        menus: menusFiltrados,
      })
    }).finally(() => setLoading(false))
  }, [clienteId])

  if (loading) return <div className="flex justify-center py-8"><div className="spinner w-8 h-8"/></div>
  if (!data) return null

  const totalFacturado = data.facturas.reduce((s,f) => s + parseFloat(f.total||0), 0)
  const totalCobrado = data.facturas.filter(f=>f.estado==='pagada').reduce((s,f) => s + parseFloat(f.total||0), 0)
  const totalPres = data.presupuestos.reduce((s,p) => s + parseFloat(p.total||0), 0)

  const fmtMoney = v => new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format(v)
  const fmtDate = d => d ? new Date(d).toLocaleDateString('es-ES') : '-'

  const estadoBadge = {
    pendiente: 'badge-orange', pagada: 'badge-green', vencida: 'badge-red',
    borrador: 'badge-gray', anulada: 'badge-gray', aceptado: 'badge-green',
    rechazado: 'badge-red', enviado: 'badge-blue'
  }

  const goTo = (tab) => {
    navigate('/dashboard/consultoria')
    setTimeout(() => {
      const btn = document.querySelector(`[data-tab="${tab}"]`)
      if (btn) btn.click()
    }, 300)
  }

  return (
    <div className="space-y-5">
      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Restaurantes', val: data.restaurantes?.length||0, color: 'bg-symbio-beige', icon: Building2 },
          { label: 'Cartas', val: data.cartas?.length||0, color: 'bg-symbio-beige', icon: FileText },
          { label: 'Menús/Eventos', val: data.menus?.length||0, color: 'bg-symbio-beige', icon: ClipboardList },
          { label: 'Presupuestos', val: data.presupuestos.length, sub: fmtMoney(totalPres), color: 'bg-symbio-beige', icon: FileText },
          { label: 'Facturas', val: data.facturas.length, sub: fmtMoney(totalFacturado), color: 'bg-symbio-beige', icon: CreditCardIcon },
          { label: 'Cobrado', val: '', sub: fmtMoney(totalCobrado), color: 'bg-symbio-beige', icon: Eye },
          { label: 'Trabajos', val: data.trabajos.length, color: 'bg-symbio-beige', icon: ClipboardList },
          { label: 'Visitas', val: data.visitas.length, color: 'bg-symbio-beige', icon: Eye },
        ].map(k => (
          <div key={k.label} className={`${k.color} rounded-xl p-3 text-center border border-symbio-beige-dark`}>
            <k.icon size={16} className="mx-auto text-symbio-red mb-1"/>
            <div className="text-xl font-bold text-symbio-black">{k.val}</div>
            <div className="text-xs text-gray-500">{k.label}</div>
            {k.sub && <div className="text-xs font-semibold text-symbio-red mt-1">{k.sub}</div>}
          </div>
        ))}
      </div>

      {/* Restaurantes */}
      {(data.restaurantes?.length||0) > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">Restaurantes</h3>
          </div>
          <div className="space-y-1">
            {data.restaurantes.map(r => (
              <div key={r.id} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2 text-xs">
                <span className="font-semibold text-symbio-black">{r.name}</span>
                <span className="text-gray-400">{r.city||''}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Cartas */}
      {(data.cartas?.length||0) > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">Cartas</h3>
            <button onClick={()=>goTo('cartas')} className="text-xs text-symbio-red flex items-center gap-1 hover:underline"><ExternalLink size={11}/>Ver todas</button>
          </div>
          <div className="space-y-1">
            {data.cartas.slice(0,5).map(c => (
              <div key={c.id} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2 text-xs">
                <span className="font-semibold text-symbio-black">{c.nombre||c.name}</span>
                <span className="text-gray-400">{c.temporada||c.season||''}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Menús/Eventos */}
      {(data.menus?.length||0) > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">Menús / Eventos</h3>
            <button onClick={()=>goTo('menus')} className="text-xs text-symbio-red flex items-center gap-1 hover:underline"><ExternalLink size={11}/>Ver todos</button>
          </div>
          <div className="space-y-1">
            {data.menus.slice(0,5).map(m => (
              <div key={m.id} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2 text-xs">
                <span className="font-semibold text-symbio-black">{m.nombre||m.name}</span>
                <span className="text-gray-400">{m.tipo||''}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Facturas */}
      {data.facturas.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">Facturas</h3>
            <button onClick={()=>goTo('facturas')} className="text-xs text-symbio-red flex items-center gap-1 hover:underline"><ExternalLink size={11}/>Ver todas</button>
          </div>
          <div className="space-y-1">
            {data.facturas.slice(0,5).map(f => (
              <div key={f.id} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-symbio-black">{f.numero}</span>
                  <span className="text-gray-400">{fmtDate(f.fecha)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={estadoBadge[f.estado]||'badge-gray'}>{f.estado}</span>
                  <span className="font-bold text-symbio-black">{fmtMoney(f.total)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Presupuestos */}
      {data.presupuestos.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">Presupuestos</h3>
            <button onClick={()=>goTo('presupuestos')} className="text-xs text-symbio-red flex items-center gap-1 hover:underline"><ExternalLink size={11}/>Ver todos</button>
          </div>
          <div className="space-y-1">
            {data.presupuestos.slice(0,5).map(p => (
              <div key={p.id} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-symbio-black">{p.numero}</span>
                  <span className="text-gray-400 truncate max-w-[120px]">{p.titulo}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={estadoBadge[p.estado]||'badge-gray'}>{p.estado}</span>
                  <span className="font-bold text-symbio-black">{fmtMoney(p.total)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Albaranes */}
      {data.albaranes.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">Albaranes</h3>
            <button onClick={()=>goTo('albaranes')} className="text-xs text-symbio-red flex items-center gap-1 hover:underline"><ExternalLink size={11}/>Ver todos</button>
          </div>
          <div className="space-y-1">
            {data.albaranes.slice(0,5).map(a => (
              <div key={a.id} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-symbio-black">{a.numero}</span>
                  <span className="text-gray-400">{fmtDate(a.fecha)}</span>
                </div>
                <div className="flex items-center gap-2">
                  {a.facturado ? <span className="badge-green">Facturado</span> : <span className="badge-gray">Pendiente</span>}
                  <span className="font-bold text-symbio-black">{fmtMoney(a.total)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Visitas */}
      {data.visitas.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">Visitas</h3>
            <button onClick={()=>goTo('visitas')} className="text-xs text-symbio-red flex items-center gap-1 hover:underline"><ExternalLink size={11}/>Ver todas</button>
          </div>
          <div className="space-y-1">
            {data.visitas.slice(0,5).map(v => (
              <div key={v.id} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-symbio-black">{v.numero}</span>
                  <span className="text-gray-400">{fmtDate(v.fecha_visita)}</span>
                </div>
                <span className="text-gray-500">{v.tipo_visita||'-'}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Trabajos */}
      {data.trabajos.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">Trabajos</h3>
            <button onClick={()=>goTo('trabajos')} className="text-xs text-symbio-red flex items-center gap-1 hover:underline"><ExternalLink size={11}/>Ver todos</button>
          </div>
          <div className="space-y-1">
            {data.trabajos.slice(0,5).map(t => (
              <div key={t.id} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-gray-600 truncate max-w-[180px]">{t.descripcion||t.servicio_nombre||'-'}</span>
                  <span className="text-gray-400">{fmtDate(t.fecha)}</span>
                </div>
                <div className="flex items-center gap-2">
                  {t.cobrado ? <span className="badge-green">Cobrado</span> : <span className="badge-orange">Pendiente</span>}
                  <span className="font-bold text-symbio-black">{fmtMoney(t.total)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {Object.values(data).every(arr => !arr || arr.length === 0) && (
        <div className="text-center py-8 text-gray-400">
          <BarChart2 size={32} className="mx-auto mb-2 opacity-30"/>
          <p className="text-sm">Sin actividad registrada para este cliente</p>
        </div>
      )}
    </div>
  )
}

export default function BusinessClientsPage() {
  const { user } = useAuthStore()
  const [clients, setClients] = useState([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [modalTab, setModalTab] = useState('datos')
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

  const openCreate = () => { reset({ country: 'España', appliesVat: false, vatRate: 0.21 }); setLogoFile(null); setModalTab('datos'); setModal('create') }
  const openEdit = (c) => {
    reset({ nif: c.nif || '', name: c.name, address: c.address || '', postalCode: c.postal_code || '', city: c.city || '', province: c.province || '', country: c.country || 'España', phone: c.phone || '', email: c.email || '', website: c.website || '', contactName: c.contact_name || '', contactRole: c.contact_role || '', contactPhone: c.contact_phone || '', contactEmail: c.contact_email || '', paymentMethod: c.payment_method || '', appliesVat: !!c.applies_vat, vatRate: c.vat_rate || 0.21, notes: c.notes || '' })
    setLogoFile(null); setModalTab('datos'); setModal(c)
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
              <h2 className="text-lg font-bold">{modal === 'create' ? 'Nuevo cliente' : `${modal.name}`}</h2>
              <button onClick={() => setModal(null)}><X size={20} /></button>
            </div>

            {/* Tabs del modal */}
            <div className="flex border-b border-gray-100 px-6">
              <button onClick={() => setModalTab('datos')}
                className={`px-4 py-3 text-xs font-semibold border-b-2 transition-colors ${modalTab==='datos' ? 'border-symbio-red text-symbio-red' : 'border-transparent text-gray-500'}`}>
                Datos del cliente
              </button>
              {modal !== 'create' && (
                <button onClick={() => setModalTab('historial')}
                  className={`px-4 py-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1 ${modalTab==='historial' ? 'border-symbio-red text-symbio-red' : 'border-transparent text-gray-500'}`}>
                  <BarChart2 size={12} />Actividad
                </button>
              )}
            </div>

            {modalTab === 'datos' && (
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
            )}

            {modalTab === 'historial' && modal !== 'create' && (
              <div className="p-6">
                <HistorialCliente clienteId={modal.id} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
