import { useState, useEffect } from 'react'
import { Building2, Save } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'

export default function SuperAdminEmpresa() {
  const [form, setForm] = useState({
    companyName: '', nombreComercial: '', taxId: '',
    address: '', city: '', province: '', postalCode: '', country: 'España',
    phone: '', email: '', website: '',
    iban: '', banco: '', notasFactura: ''
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api.get('/superadmin/empresa').then(r => {
      const e = r.data.empresa || {}
      setForm({
        companyName: e.company_name || '',
        nombreComercial: e.nombre_comercial || '',
        taxId: e.tax_id || '',
        address: e.address || '',
        city: e.city || '',
        province: e.province || '',
        postalCode: e.postal_code || '',
        country: e.country || 'España',
        phone: e.phone || '',
        email: e.email || '',
        website: e.website || '',
        iban: e.iban || '',
        banco: e.banco || '',
        notasFactura: e.notas_factura || '',
      })
    }).catch(() => toast.error('Error cargando perfil'))
    .finally(() => setLoading(false))
  }, [])

  const save = async () => {
    setSaving(true)
    try {
      await api.put('/superadmin/empresa', form)
      toast.success('Perfil de empresa guardado')
    } catch { toast.error('Error guardando') }
    finally { setSaving(false) }
  }

  const set = (f, v) => setForm(p => ({ ...p, [f]: v }))

  if (loading) return <div className="flex justify-center py-12"><div className="spinner w-8 h-8" /></div>

  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Building2 size={22} className="text-symbio-red" />Perfil de Empresa</h1>
        <p className="text-gray-500 text-sm mt-1">Datos del emisor que aparecerán en presupuestos y facturas</p>
      </div>

      <div className="card space-y-4">
        <p className="font-semibold text-sm text-symbio-red border-b pb-2">Datos fiscales</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><label className="label">Razón social *</label><input value={form.companyName} onChange={e=>set('companyName',e.target.value)} className="input-field" placeholder="Rafael da Silva García" /></div>
          <div><label className="label">Nombre comercial</label><input value={form.nombreComercial} onChange={e=>set('nombreComercial',e.target.value)} className="input-field" placeholder="CookinUp Servicios Gastronómicos" /></div>
          <div><label className="label">CIF / NIF</label><input value={form.taxId} onChange={e=>set('taxId',e.target.value)} className="input-field" placeholder="B12345678" /></div>
          <div><label className="label">Teléfono</label><input value={form.phone} onChange={e=>set('phone',e.target.value)} className="input-field" placeholder="+34 600 000 000" /></div>
          <div><label className="label">Email</label><input type="email" value={form.email} onChange={e=>set('email',e.target.value)} className="input-field" placeholder="admin@cookinup.es" /></div>
          <div><label className="label">Web</label><input value={form.website} onChange={e=>set('website',e.target.value)} className="input-field" placeholder="https://symbio.cookinup.es" /></div>
        </div>

        <p className="font-semibold text-sm text-symbio-red border-b pb-2 mt-2">Dirección</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2"><label className="label">Dirección</label><input value={form.address} onChange={e=>set('address',e.target.value)} className="input-field" placeholder="Calle, número..." /></div>
          <div><label className="label">Ciudad</label><input value={form.city} onChange={e=>set('city',e.target.value)} className="input-field" placeholder="Marbella" /></div>
          <div><label className="label">Provincia</label><input value={form.province} onChange={e=>set('province',e.target.value)} className="input-field" placeholder="Málaga" /></div>
          <div><label className="label">C.P.</label><input value={form.postalCode} onChange={e=>set('postalCode',e.target.value)} className="input-field" placeholder="29600" /></div>
          <div><label className="label">País</label><input value={form.country} onChange={e=>set('country',e.target.value)} className="input-field" placeholder="España" /></div>
        </div>

        <p className="font-semibold text-sm text-symbio-red border-b pb-2 mt-2">Datos bancarios</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><label className="label">IBAN</label><input value={form.iban} onChange={e=>set('iban',e.target.value)} className="input-field" placeholder="ES00 0000 0000 0000 0000 0000" /></div>
          <div><label className="label">Banco</label><input value={form.banco} onChange={e=>set('banco',e.target.value)} className="input-field" placeholder="Banco Santander" /></div>
        </div>

        <p className="font-semibold text-sm text-symbio-red border-b pb-2 mt-2">Notas en facturas</p>
        <div><textarea value={form.notasFactura} onChange={e=>set('notasFactura',e.target.value)} rows={3} className="input-field resize-none" placeholder="Texto que aparecerá al pie de las facturas (condiciones de pago, etc.)" /></div>

        <div className="flex justify-end pt-2">
          <button onClick={save} disabled={saving} className="btn-primary flex items-center gap-2">
            {saving ? <div className="spinner w-5 h-5" /> : <><Save size={16} />Guardar perfil</>}
          </button>
        </div>
      </div>
    </div>
  )
}
