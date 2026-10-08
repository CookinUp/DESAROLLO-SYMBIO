import { useEffect, useState, useCallback } from 'react'
import { BarChart2, TrendingUp, TrendingDown, FileText, Printer, ChevronDown } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'

const hoy = new Date()
const year = hoy.getFullYear()

const TRIMESTRES = [
  { value: '', label: 'Personalizado' },
  { value: 'T1', label: `T1 ${year} (Ene-Mar)` },
  { value: 'T2', label: `T2 ${year} (Abr-Jun)` },
  { value: 'T3', label: `T3 ${year} (Jul-Sep)` },
  { value: 'T4', label: `T4 ${year} (Oct-Dic)` },
]

const fmtMoney = v => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(v || 0)
const fmtDate = d => d ? new Date(d).toLocaleDateString('es-ES') : '-'

const CAT_LABELS = {
  seguridad_social: '🏛️ Seguridad Social', oficina: '🏢 Oficina', viajes: '✈️ Viajes',
  tickets: '🧾 Tickets/Varios', impuestos: '📋 Impuestos', personal: '👥 Personal',
  marketing: '📢 Marketing', otros: '⚙️ Otros'
}

export default function SuperAdminBalance() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [trimestre, setTrimestre] = useState('T' + Math.ceil((hoy.getMonth() + 1) / 3))
  const [fechaInicio, setFechaInicio] = useState(`${year}-01-01`)
  const [fechaFin, setFechaFin] = useState(`${year}-12-31`)
  const [seccion, setSeccion] = useState('resumen')

  const load = useCallback(() => {
    setLoading(true)
    const params = trimestre
      ? { trimestre }
      : { fecha_inicio: fechaInicio, fecha_fin: fechaFin }
    api.get('/superadmin/balance', { params })
      .then(r => setData(r.data))
      .catch(() => toast.error('Error cargando balance'))
      .finally(() => setLoading(false))
  }, [trimestre, fechaInicio, fechaFin])

  useEffect(() => { load() }, [load])

  const handleTrimestre = (t) => {
    setTrimestre(t)
    if (!t) {
      setFechaInicio(`${year}-01-01`)
      setFechaFin(`${year}-12-31`)
    }
  }

  const generarPDF = () => {
    const token = localStorage.getItem('accessToken')
    const params = trimestre
      ? `trimestre=${trimestre}`
      : `fecha_inicio=${fechaInicio}&fecha_fin=${fechaFin}`
    window.open(`/api/superadmin/balance-pdf?${params}&token=${token}`, '_blank')
  }

  const b = data?.balance || {}
  const ing = data?.ingresos_facturados || {}
  const extra = data?.ingresos_extra || {}
  const gastos = data?.gastos || {}
  const periodo = data?.periodo || {}

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-symbio-black flex items-center gap-2">
            <BarChart2 size={24} className="text-symbio-red" />Balance Económico
          </h1>
          <p className="text-gray-500 text-sm mt-1">Ingresos vs gastos — contable y extracontable</p>
        </div>
        <button onClick={generarPDF} className="btn-outline flex items-center gap-2">
          <Printer size={15} />Exportar PDF
        </button>
      </div>

      {/* Filtros */}
      <div className="flex gap-2 flex-wrap items-center">
        {TRIMESTRES.map(t => (
          <button key={t.value} onClick={() => handleTrimestre(t.value)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${trimestre === t.value ? 'bg-symbio-red text-white' : 'bg-symbio-beige text-gray-600 hover:bg-symbio-beige-dark'}`}>
            {t.label}
          </button>
        ))}
        {!trimestre && (
          <div className="flex gap-2 ml-2">
            <input type="date" value={fechaInicio} onChange={e => setFechaInicio(e.target.value)} className="input-field w-auto text-xs" />
            <input type="date" value={fechaFin} onChange={e => setFechaFin(e.target.value)} className="input-field w-auto text-xs" />
          </div>
        )}
      </div>

      {loading ? <div className="flex justify-center py-16"><div className="spinner w-10 h-10" /></div> : !data ? null : (
        <>
          {/* KPIs principales */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Ingresos', val: fmtMoney(b.total_ingresos), color: 'bg-green-50 border-green-200', textColor: 'text-green-700', icon: TrendingUp },
              { label: 'Total Gastos', val: fmtMoney(b.total_gastos), color: 'bg-red-50 border-red-200', textColor: 'text-symbio-red', icon: TrendingDown },
              { label: 'Resultado Real', val: fmtMoney(b.resultado_real), color: b.resultado_real >= 0 ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200', textColor: b.resultado_real >= 0 ? 'text-green-700' : 'text-symbio-red', icon: BarChart2 },
              { label: 'IVA a Liquidar', val: fmtMoney(b.iva_liquidar), color: 'bg-symbio-beige border-symbio-beige-dark', textColor: 'text-symbio-black', icon: FileText },
            ].map(k => (
              <div key={k.label} className={`${k.color} border rounded-xl p-4`}>
                <div className="flex items-center gap-2 mb-2">
                  <k.icon size={14} className={k.textColor} />
                  <span className="text-xs text-gray-500">{k.label}</span>
                </div>
                <div className={`text-xl font-bold ${k.textColor}`}>{k.val}</div>
              </div>
            ))}
          </div>

          {/* Resultado contable vs real */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-green-50 border border-green-200 rounded-xl p-4">
              <div className="text-xs text-gray-500 mb-1">Resultado Contable</div>
              <div className={`text-2xl font-bold ${b.resultado_contable >= 0 ? 'text-green-700' : 'text-symbio-red'}`}>{fmtMoney(b.resultado_contable)}</div>
              <div className="text-xs text-gray-400 mt-1">Ingresos facturados − Gastos deducibles</div>
            </div>
            <div className="bg-symbio-beige border border-symbio-beige-dark rounded-xl p-4">
              <div className="text-xs text-gray-500 mb-1">IVA Repercutido</div>
              <div className="text-2xl font-bold text-symbio-black">{fmtMoney(b.iva_repercutido)}</div>
              <div className="text-xs text-gray-400 mt-1">IVA Soportado: {fmtMoney(b.iva_soportado)}</div>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-xl p-4">
              <div className="text-xs text-gray-500 mb-1">Liquidación IVA</div>
              <div className={`text-2xl font-bold ${b.iva_liquidar >= 0 ? 'text-symbio-red' : 'text-green-700'}`}>{fmtMoney(b.iva_liquidar)}</div>
              <div className="text-xs text-gray-400 mt-1">{b.iva_liquidar >= 0 ? 'A pagar a Hacienda' : 'A devolver'}</div>
            </div>
          </div>

          {/* Tabs de detalle */}
          <div className="bg-white rounded-xl shadow-symbio overflow-hidden">
            <div className="flex border-b border-gray-100">
              {[
                { id: 'resumen', label: 'Resumen' },
                { id: 'ingresos', label: `Ingresos (${(ing.facturas||[]).length + (extra.items||[]).length})` },
                { id: 'gastos', label: `Gastos (${(gastos.items||[]).length})` },
              ].map(t => (
                <button key={t.id} onClick={() => setSeccion(t.id)}
                  className={`px-4 py-3 text-xs font-semibold border-b-2 transition-colors ${seccion === t.id ? 'border-symbio-red text-symbio-red' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
                  {t.label}
                </button>
              ))}
            </div>

            <div className="p-4 sm:p-6">
              {/* RESUMEN */}
              {seccion === 'resumen' && (
                <div className="space-y-4">
                  <table className="w-full text-sm">
                    <tbody>
                      {[
                        { label: 'Ingresos facturados (licencias)', val: fmtMoney(ing.total), color: 'text-green-700' },
                        { label: 'Ingresos extracontables', val: fmtMoney(extra.total), color: 'text-green-600' },
                        { label: 'TOTAL INGRESOS', val: fmtMoney(b.total_ingresos), color: 'text-green-700', bold: true },
                        { label: '', val: '' },
                        { label: 'Gastos deducibles', val: fmtMoney(gastos.deducible), color: 'text-symbio-red' },
                        { label: 'Gastos no deducibles', val: fmtMoney(gastos.no_deducible), color: 'text-gray-500' },
                        { label: 'TOTAL GASTOS', val: fmtMoney(b.total_gastos), color: 'text-symbio-red', bold: true },
                        { label: '', val: '' },
                        { label: 'RESULTADO CONTABLE', val: fmtMoney(b.resultado_contable), color: b.resultado_contable >= 0 ? 'text-green-700' : 'text-symbio-red', bold: true, big: true },
                        { label: 'RESULTADO REAL', val: fmtMoney(b.resultado_real), color: b.resultado_real >= 0 ? 'text-green-700' : 'text-symbio-red', bold: true, big: true },
                      ].map((row, i) => row.label ? (
                        <tr key={i} className={row.big ? 'border-t-2 border-gray-200' : ''}>
                          <td className={`py-2 text-xs ${row.bold ? 'font-bold' : 'text-gray-600'}`}>{row.label}</td>
                          <td className={`py-2 text-right text-xs font-bold ${row.color} ${row.big ? 'text-base' : ''}`}>{row.val}</td>
                        </tr>
                      ) : <tr key={i}><td colSpan={2} className="py-1 border-t border-gray-100"></td></tr>)}
                    </tbody>
                  </table>

                  {/* Por categoría */}
                  {(gastos.por_categoria||[]).length > 0 && (
                    <div>
                      <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Gastos por categoría</h3>
                      <div className="space-y-1">
                        {(gastos.por_categoria||[]).map(pc => (
                          <div key={pc.categoria} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2">
                            <span className="text-xs">{CAT_LABELS[pc.categoria] || pc.categoria}</span>
                            <div className="flex items-center gap-3">
                              <span className="text-xs text-gray-400">{pc.cnt} gastos</span>
                              <span className="text-xs font-bold text-symbio-black">{fmtMoney(pc.total)}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* INGRESOS */}
              {seccion === 'ingresos' && (
                <div className="space-y-4">
                  <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">Facturas de licencias cobradas</h3>
                  {(ing.facturas||[]).length === 0 ? <p className="text-xs text-gray-400 italic">Sin facturas cobradas en este período</p> : (
                    <table className="w-full text-xs">
                      <thead><tr className="bg-symbio-black text-white"><th className="px-3 py-2 text-left">Nº Factura</th><th className="px-3 py-2 text-left">Fecha</th><th className="px-3 py-2 text-right">Base</th><th className="px-3 py-2 text-right">IVA</th><th className="px-3 py-2 text-right">Total</th></tr></thead>
                      <tbody>
                        {(ing.facturas||[]).map(f => (
                          <tr key={f.numero} className="border-b border-gray-100">
                            <td className="px-3 py-2 font-semibold">{f.numero}</td>
                            <td className="px-3 py-2 text-gray-500">{fmtDate(f.fecha)}</td>
                            <td className="px-3 py-2 text-right">{fmtMoney(f.subtotal)}</td>
                            <td className="px-3 py-2 text-right text-gray-500">{fmtMoney(f.iva_importe)}</td>
                            <td className="px-3 py-2 text-right font-bold">{fmtMoney(f.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}

                  {(extra.items||[]).length > 0 && (
                    <>
                      <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide mt-4">Ingresos extracontables</h3>
                      <table className="w-full text-xs">
                        <thead><tr className="bg-symbio-black text-white"><th className="px-3 py-2 text-left">Fecha</th><th className="px-3 py-2 text-left">Concepto</th><th className="px-3 py-2 text-left">Referencia</th><th className="px-3 py-2 text-right">Total</th></tr></thead>
                        <tbody>
                          {(extra.items||[]).map(i => (
                            <tr key={i.id} className="border-b border-gray-100">
                              <td className="px-3 py-2 text-gray-500">{fmtDate(i.fecha)}</td>
                              <td className="px-3 py-2 font-semibold">{i.concepto}</td>
                              <td className="px-3 py-2 text-gray-400">{i.referencia||'-'}</td>
                              <td className="px-3 py-2 text-right font-bold text-green-700">{fmtMoney(i.total)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </>
                  )}
                </div>
              )}

              {/* GASTOS */}
              {seccion === 'gastos' && (
                <div>
                  {(gastos.items||[]).length === 0 ? <p className="text-xs text-gray-400 italic">Sin gastos en este período</p> : (
                    <table className="w-full text-xs">
                      <thead><tr className="bg-symbio-black text-white"><th className="px-3 py-2 text-left">Fecha</th><th className="px-3 py-2 text-left">Categoría</th><th className="px-3 py-2 text-left">Concepto</th><th className="px-3 py-2 text-right">Total</th><th className="px-3 py-2 text-center">Deducible</th></tr></thead>
                      <tbody>
                        {(gastos.items||[]).map(g => (
                          <tr key={g.id} className="border-b border-gray-100">
                            <td className="px-3 py-2 text-gray-500 whitespace-nowrap">{fmtDate(g.fecha)}</td>
                            <td className="px-3 py-2 text-gray-500">{CAT_LABELS[g.categoria]||g.categoria}</td>
                            <td className="px-3 py-2 font-semibold">{g.concepto}</td>
                            <td className="px-3 py-2 text-right font-bold text-symbio-red">{fmtMoney(g.total)}</td>
                            <td className="px-3 py-2 text-center">{g.deducible ? '✅' : '❌'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
