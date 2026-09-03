import { useEffect, useState, useCallback } from 'react'
import { Plus, Search, Edit2, Trash2, X, Upload, Building2, ChevronLeft, ChevronRight, FileSpreadsheet, FileText, Download, Copy, Globe, CheckSquare } from 'lucide-react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import useAuthStore from '../../hooks/useAuthStore'
import Pagination from '../../components/shared/Pagination'

async function downloadFile(url, filename) {
  const token = localStorage.getItem('accessToken')
  try { const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } }); if (!res.ok) { toast.error('Error al descargar'); return }; const blob = await res.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); URL.revokeObjectURL(a.href) } catch { toast.error('Error al descargar') }
}

export default function SuppliersPage() {
  const { user } = useAuthStore()
  const [suppliers, setSuppliers] = useState([]); const [total, setTotal] = useState(0); const [search, setSearch] = useState(''); const [filterType, setFilterType] = useState('own'); const [page, setPage] = useState(1); const [loading, setLoading] = useState(true); const [modal, setModal] = useState(null); const [saving, setSaving] = useState(false); const [logoFile, setLogoFile] = useState(null); const [importing, setImporting] = useState(false)
  const limit = 25; const isAdmin = user?.role === 'admin'
  const { register, handleSubmit, reset, formState: { errors } } = useForm()

  const load = useCallback((forcePage) => { setLoading(true); api.get('/suppliers', { params: { search, page: forcePage ?? page, limit, type: filterType } }).then(r => { setSuppliers(r.data.suppliers || []); setTotal(r.data.total || 0) }).catch(() => {}).finally(() => setLoading(false)) }, [search, page, filterType])
  useEffect(() => { load() }, [load])

  const openCreate = () => { reset({ country: 'España' }); setLogoFile(null); setModal('create') }
  const openEdit = (s) => { reset({ name: s.name, cif: s.cif || '', productsDesc: s.products_desc || '', phone: s.phone || '', address: s.address || '', postalCode: s.postal_code || '', city: s.city || '', province: s.province || '', country: s.country || 'España', email: s.email || '', website: s.website || '', contactName: s.contact_name || '', contactPhone: s.contact_phone || '', contactEmail: s.contact_email || '', notes: s.notes || '' }); setLogoFile(null); setModal(s) }

  const onSubmit = async (data) => {
    setSaving(true)
    try {
      let id
      if (modal === 'create') { const r = await api.post('/suppliers', data); id = r.data.id; toast.success('Proveedor creado') }
      else { await api.put(`/suppliers/${modal.id}`, data); id = modal.id; toast.success('Proveedor actualizado') }
      if (logoFile && id) { const fd = new FormData(); fd.append('logo', logoFile); await api.post(`/suppliers/upload-logo/${id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }) }
      if (modal === 'create') setSearch(data.name || '')
      setPage(1); load(1); setModal(null)
    } catch (err) { toast.error(err.response?.data?.error || 'Error al guardar') }
    finally { setSaving(false) }
  }

  const [selected, setSelected] = useState(new Set())
  const [selectMode, setSelectMode] = useState(false)

  const toggleSelect = (id) => setSelected(prev => {
    const next = new Set(prev)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })

  const selectAll = () => {
    // En 'own': seleccionar propios | En 'global'/'all': seleccionar globales
    const toSelect = filterType === 'own'
      ? suppliers.filter(s => s.client_id)
      : suppliers.filter(s => !s.client_id || s.client_id === null)
    setSelected(new Set(toSelect.map(s => s.id)))
  }

  const cloneBatch = async () => {
    if (selected.size === 0) { toast.error('Selecciona al menos un proveedor'); return }
    try {
      const r = await api.post('/suppliers/clone-batch', { ids: Array.from(selected) })
      toast.success(r.data.message || `${r.data.copied} proveedores copiados`)
      setSelected(new Set()); setSelectMode(false); setFilterType('own'); load()
    } catch (err) { toast.error(err.response?.data?.error || 'Error') }
  }

  const cloneSupplier = async (s) => { try { const r = await api.post(`/suppliers/clone/${s.id}`); toast.success(r.data.message || 'Proveedor copiado'); setFilterType('own'); load() } catch (err) { const msg = err.response?.data?.error || 'Error'; if (err.response?.status === 409) toast(msg, { icon: 'ℹ️' }); else toast.error(msg) } }
  const deleteBatch = async () => {
    if (selected.size === 0) { toast.error('Selecciona al menos un proveedor'); return }
    if (!confirm(`¿Eliminar ${selected.size} proveedores seleccionados? Esta acción no se puede deshacer.`)) return
    let deleted = 0; let errors = 0
    for (const id of selected) {
      const s = suppliers.find(x => x.id === id)
      if (!s || !s.client_id) continue // nunca eliminar globales
      if (s.product_count > 0) { errors++; continue }
      try { await api.delete(`/suppliers/${id}`); deleted++ } catch { errors++ }
    }
    toast.success(`${deleted} proveedores eliminados${errors > 0 ? ` · ${errors} no eliminados (tienen productos)` : ''}`)
    setSelected(new Set()); setSelectMode(false); load()
  }

  const deleteSupplier = async (id, productCount) => { if (productCount > 0) { toast.error(`Este proveedor tiene ${productCount} productos asociados`); return }; if (!confirm('¿Eliminar este proveedor?')) return; try { await api.delete(`/suppliers/${id}`); toast.success('Proveedor eliminado'); load() } catch (err) { toast.error(err.response?.data?.error || 'Error') } }

  const exportData = async (format) => { const token = localStorage.getItem('accessToken'); if (format === 'pdf') { window.open(`/api/suppliers/export?format=pdf&token=${token}`, '_blank') } else { await downloadFile(`/api/suppliers/export?format=excel&token=${token}`, `proveedores_${new Date().toISOString().slice(0,10)}.csv`) } }
  const handleImport = async (e) => { const file = e.target.files[0]; if (!file) return; setImporting(true); const fd = new FormData(); fd.append('file', file); try { const r = await api.post('/suppliers/import', fd, { headers: { 'Content-Type': 'multipart/form-data' } }); toast.success(`${r.data.imported} proveedores importados`); if (r.data.errors?.length > 0) toast(`⚠️ ${r.data.errors.length} filas omitidas`, { icon: '⚠️' }); load() } catch (err) { toast.error(err.response?.data?.error || 'Error al importar') } finally { setImporting(false); e.target.value = '' } }

  const isGlobal = (s) => s.client_id === null

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div><h1 className="text-2xl font-bold text-symbio-black">Proveedores</h1><p className="text-gray-500 text-sm">{total} proveedores</p></div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => exportData('excel')} className="btn-secondary btn-sm"><FileSpreadsheet size={15} />Excel</button>
          <button onClick={() => exportData('pdf')} className="btn-secondary btn-sm"><FileText size={15} />PDF</button>
          {isAdmin && (<><button onClick={() => downloadFile('/api/suppliers/template', 'plantilla_proveedores.csv')} className="btn-outline btn-sm"><Download size={15} />Plantilla</button><label className={`btn-secondary btn-sm cursor-pointer ${importing ? 'opacity-50' : ''}`}><Upload size={15} />{importing ? 'Importando...' : 'Importar CSV'}<input type="file" accept=".csv" className="hidden" onChange={handleImport} disabled={importing} /></label>
          {isAdmin && (<>
            <button onClick={() => { setSelectMode(!selectMode); setSelected(new Set()) }} className={`btn-sm flex items-center gap-1 ${selectMode ? 'btn-primary' : 'btn-outline'}`}><CheckSquare size={14}/>{selectMode ? 'Cancelar selección' : 'Selección múltiple'}</button>
            {selectMode && (<>
              <button onClick={selectAll} className="btn-secondary btn-sm text-xs">Seleccionar todos</button>
              {selected.size > 0 && <>
                <button onClick={cloneBatch} className="btn-primary btn-sm flex items-center gap-1"><Copy size={13}/>Copiar {selected.size}</button>
                {filterType === 'own' && <button onClick={deleteBatch} className="btn-danger btn-sm flex items-center gap-1"><Trash2 size={13}/>Eliminar {selected.size}</button>}
              </>}
            </>)}
          </>)}
          <button onClick={openCreate} className="btn-primary btn-sm"><Plus size={15} />Nuevo</button></>)}
        </div>
      </div>
      <div className="flex gap-2 flex-wrap">
        {[['own','Mis proveedores'], ['global','Catálogo global']].map(([v, l]) => (<button key={v} onClick={() => { setFilterType(v); setPage(1) }} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${filterType === v ? 'bg-symbio-red text-white' : 'bg-white text-gray-600 hover:bg-symbio-beige'}`}>{v === 'global' && <Globe size={13} className="inline mr-1" />}{l}</button>))}
      </div>
      <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} placeholder="Buscar proveedor..." className="input-field pl-9" /></div>
      {filterType === 'global' && <div className="card bg-blue-50 border-0 flex items-start gap-3 py-3"><Globe size={18} className="text-blue-500 mt-0.5 flex-shrink-0" /><p className="text-sm text-blue-700">Catálogo global. Haz clic en <strong>"Copiar"</strong> para añadirlos a tu lista y editarlos con tus datos.</p></div>}
      {loading ? <div className="flex justify-center py-12"><div className="spinner w-10 h-10" /></div> : suppliers.length === 0 ? (
        <div className="card text-center py-16"><Building2 size={48} className="mx-auto text-gray-200 mb-4" /><p className="text-gray-500 font-medium">{filterType === 'own' ? 'No tienes proveedores propios todavía' : 'No se encontraron proveedores'}</p>{filterType === 'own' && isAdmin && <div className="flex gap-3 justify-center mt-4"><button onClick={() => setFilterType('global')} className="btn-outline btn-sm"><Globe size={14} />Ver catálogo global</button><button onClick={openCreate} className="btn-primary btn-sm"><Plus size={14} />Crear proveedor</button></div>}</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {suppliers.map(s => (
            <div key={s.id} className={`card hover:shadow-symbio-lg transition-shadow ${isGlobal(s) ? 'border-l-4 border-blue-200' : ''}`}>
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-3 min-w-0">{s.logo_url ? <img src={s.logo_url} alt={s.name} className="w-12 h-12 object-contain rounded-lg border border-gray-100 flex-shrink-0" onError={e => e.target.style.display='none'} /> : <div className="w-12 h-12 rounded-lg bg-symbio-beige flex items-center justify-center flex-shrink-0"><Building2 size={20} className="text-gray-400" /></div>}<div className="min-w-0"><p className="font-semibold text-sm leading-tight truncate">{s.name}</p>{s.products_desc && <p className="text-xs text-gray-400 truncate">{s.products_desc}</p>}</div></div>
                {isGlobal(s) && <span className="badge-blue text-xs flex-shrink-0 flex items-center gap-1"><Globe size={10} />Global</span>}
              </div>
              <div className="space-y-1 text-xs text-gray-500">{s.city && <p>📍 {s.city}{s.province ? `, ${s.province}` : ''}</p>}{s.phone && <p>📞 {s.phone}</p>}{s.email && <p className="truncate">✉️ {s.email}</p>}{s.product_count > 0 && <p className="text-symbio-red font-medium">📦 {s.product_count} productos</p>}</div>
              <div className="flex gap-2 mt-4">
                {isGlobal(s) ? (isAdmin && <div className="flex gap-1 flex-1">
                    {selectMode && <input type="checkbox" checked={selected.has(s.id)} onChange={() => toggleSelect(s.id)} className="w-4 h-4 accent-symbio-red flex-shrink-0 mt-1" onClick={e=>e.stopPropagation()} />}
                    <button onClick={() => cloneSupplier(s)} className="btn-outline btn-sm flex-1"><Copy size={14} />Copiar</button>
                  </div>) : (isAdmin && <div className="flex items-center gap-1 flex-1">
                      {selectMode && <input type="checkbox" checked={selected.has(s.id)} onChange={() => toggleSelect(s.id)} className="w-4 h-4 accent-symbio-red flex-shrink-0" onClick={e=>e.stopPropagation()} />}
                      <button onClick={() => openEdit(s)} className="btn-outline btn-sm flex-1"><Edit2 size={14} />Editar</button>
                      <button onClick={() => deleteSupplier(s.id, s.product_count)} className="btn-danger btn-sm"><Trash2 size={14} /></button>
                    </div>)}
              </div>
            </div>
          ))}
        </div>
      )}
      <Pagination page={page} total={total} limit={limit} onPageChange={setPage} />
      {modal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-2xl my-4">
            <div className="flex items-center justify-between p-6 border-b sticky top-0 bg-white rounded-t-2xl z-10"><h2 className="text-lg font-bold">{modal === 'create' ? 'Nuevo proveedor' : `Editar: ${modal.name}`}</h2><button onClick={() => setModal(null)}><X size={20} /></button></div>
            <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2"><label className="label">Nombre *</label><input {...register('name', { required: 'Requerido' })} className={`input-field ${errors.name ? 'input-error' : ''}`} />{errors.name && <p className="error-msg">{errors.name.message}</p>}</div>
                <div><label className="label">CIF/NIF</label><input {...register('cif')} className="input-field" /></div>
                <div><label className="label">Productos/Descripción</label><input {...register('productsDesc')} className="input-field" /></div>
                <div><label className="label">Teléfono</label><input {...register('phone')} className="input-field" /></div>
                <div><label className="label">Email</label><input {...register('email')} type="email" className="input-field" /></div>
                <div className="sm:col-span-2"><label className="label">Dirección</label><input {...register('address')} className="input-field" /></div>
                <div><label className="label">Código postal</label><input {...register('postalCode')} className="input-field" /></div>
                <div><label className="label">Ciudad</label><input {...register('city')} className="input-field" /></div>
                <div><label className="label">Provincia</label><input {...register('province')} className="input-field" /></div>
                <div><label className="label">País</label><input {...register('country')} className="input-field" /></div>
                <div><label className="label">Web</label><input {...register('website')} className="input-field" /></div>
                <div><label className="label">Contacto</label><input {...register('contactName')} className="input-field" /></div>
                <div><label className="label">Tel. contacto</label><input {...register('contactPhone')} className="input-field" /></div>
                <div><label className="label">Email contacto</label><input {...register('contactEmail')} type="email" className="input-field" /></div>
                <div className="sm:col-span-2"><label className="label">Notas</label><textarea {...register('notes')} rows={2} className="input-field resize-none" /></div>
                <div className="sm:col-span-2"><label className="label">Logo del proveedor</label><div className="flex items-center gap-3">{modal !== 'create' && modal.logo_url && <img src={modal.logo_url} alt="Logo" className="w-16 h-16 object-contain rounded-lg border border-gray-100" onError={e => e.target.style.display='none'} />}<label className="btn-secondary btn-sm cursor-pointer"><Upload size={14} />Subir logo<input type="file" accept="image/*" className="hidden" onChange={e => setLogoFile(e.target.files[0])} /></label>{logoFile && <span className="text-xs text-green-600 font-medium">✓ {logoFile.name}</span>}</div></div>
              </div>
              <div className="flex gap-3 pt-2"><button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">Cancelar</button><button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? <div className="spinner w-5 h-5" /> : 'Guardar'}</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
