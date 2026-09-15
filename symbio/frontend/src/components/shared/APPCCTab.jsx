import { useState, useEffect } from 'react'
import { Shield, Zap, Plus, Edit2, Trash2, FileText, ChevronDown, ChevronUp, AlertTriangle, CheckCircle } from 'lucide-react'
import api from '../../utils/api'
import toast from 'react-hot-toast'

const FASE_COLORS = {
  RMP: '#2980b9', AMP: '#8e44ad', LMP: '#27ae60',
  ELA: '#c0392b', ENF: '#16a085', ENV: '#d35400', CON: '#2c3e50', CUSTOM: '#7f8c8d'
}

export default function APPCCTab({ entityId, entityType = 'recipe', readOnly = false }) {
  const [fases, setFases] = useState([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [editFase, setEditFase] = useState(null)
  const [expanded, setExpanded] = useState({})

  useEffect(() => { if (entityId) load() }, [entityId])

  const load = async () => {
    setLoading(true)
    try {
      const r = await api.get(`/appcc?type=${entityType}&id=${entityId}`)
      setFases(r.data?.fases || r.data?.data?.fases || [])
    } catch (e) {
      console.error('APPCC load error:', e.response?.data || e)
      setFases([])
    }
    finally { setLoading(false) }
  }

  const generate = async () => {
    if (!confirm('¿Generar APPCC automáticamente? Se reemplazarán las fases generadas anteriormente.')) return
    setGenerating(true)
    try {
      const r = await api.post(`/appcc/generate?type=${entityType}&id=${entityId}`, {})
      console.log('APPCC response:', JSON.stringify(r.data))
      // Response::success hace array_merge, así que fases está en r.data directamente
      const fases = Array.isArray(r.data?.fases) ? r.data.fases : 
                    Array.isArray(r.data?.data?.fases) ? r.data.data.fases : []
      const generated = r.data?.generated ?? r.data?.data?.generated ?? fases.length
      setFases(fases)
      if (fases.length > 0) {
        toast.success(`APPCC generado: ${generated} fases`)
      } else {
        toast.error(`No se generaron fases. Respuesta: ${JSON.stringify(r.data).substring(0,100)}`)
      }
    } catch (e) {
      const msg = e.response?.data?.error || e.message || 'Error al generar'
      toast.error(msg)
      console.error('APPCC generate error:', e.response?.data || e)
    }
    finally { setGenerating(false) }
  }

  const deleteFase = async (id) => {
    if (!confirm('¿Eliminar esta fase?')) return
    try {
      await api.post(`/appcc?type=${entityType}&id=${entityId}`, { action: 'delete_fase', id })
      setFases(f => f.filter(x => x.id !== id))
      toast.success('Fase eliminada')
    } catch { toast.error('Error al eliminar') }
  }

  const saveFase = async (fase) => {
    try {
      await api.post(`/appcc?type=${entityType}&id=${entityId}`, { action: 'save_fase', fase })
      toast.success('Fase guardada')
      setEditFase(null)
      load()
    } catch { toast.error('Error al guardar') }
  }

  const exportPdf = () => {
    const token = localStorage.getItem('accessToken')
    if (!token) { toast.error('Sesión expirada'); return }
    window.open(`/api/appcc/pdf?type=${entityType}&id=${entityId}&token=${encodeURIComponent(token)}`, '_blank')
  }

  const toggleExpand = (id) => setExpanded(e => ({ ...e, [id]: !e[id] }))

  if (loading) return <div className="flex justify-center py-8"><div className="spinner w-8 h-8" /></div>

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="font-bold text-base flex items-center gap-2">
            <Shield size={16} className="text-symbio-red" />
            APPCC — Análisis de Peligros y Puntos de Control Crítico
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">{fases.length} fases · {fases.filter(f => f.es_pcc).length} PCC identificados</p>
        </div>
        {!readOnly && (
          <div className="flex gap-2 flex-wrap">
            <button type="button" onClick={generate} disabled={generating} className="btn-primary btn-sm flex items-center gap-1">
              <Zap size={13} />{generating ? 'Generando...' : 'Generar APPCC automático'}
            </button>
            <button type="button" onClick={() => setEditFase({ fase_codigo: 'CUSTOM', fase_nombre: '', es_pcc: false })} className="btn-outline btn-sm flex items-center gap-1">
              <Plus size={13} />Añadir fase
            </button>
            {fases.length > 0 && (
              <button type="button" onClick={exportPdf} className="btn-secondary btn-sm flex items-center gap-1">
                <FileText size={13} />PDF APPCC
              </button>
            )}
          </div>
        )}
      </div>

      {fases.length === 0 ? (
        <div className="text-center py-10 bg-symbio-beige rounded-xl">
          <Shield size={32} className="mx-auto text-gray-300 mb-3" />
          <p className="text-gray-500 font-medium">Sin fases APPCC</p>
          <p className="text-xs text-gray-400 mt-1">Pulsa "Generar APPCC automático" para crear las fases basadas en la receta</p>
        </div>
      ) : (
        <div className="space-y-3">
          {fases.map((f, i) => (
            <div key={f.id} className="border border-gray-200 rounded-xl overflow-hidden">
              {/* Cabecera de fase */}
              <div
                className="flex items-center gap-3 p-3 cursor-pointer"
                style={{ background: FASE_COLORS[f.fase_codigo] || '#7f8c8d' }}
                onClick={() => toggleExpand(f.id)}
              >
                <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-white font-bold text-xs flex-shrink-0">
                  {i + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-white/70 text-xs font-mono">{f.fase_codigo}</span>
                    <span className="text-white font-bold text-xs sm:text-sm">{f.fase_nombre}</span>
                    {f.generado_automaticamente ? <span className="text-white/60 text-xs">· Auto</span> : null}
                  </div>
                  {f.descripcion_control && <p className="text-white/70 text-xs line-clamp-2">{f.descripcion_control}</p>}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {f.es_pcc ? (
                    <span className="bg-white text-red-600 text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                      <AlertTriangle size={10} />PCC
                    </span>
                  ) : (
                    <span className="bg-white/20 text-white text-xs px-2 py-0.5 rounded-full">No PCC</span>
                  )}
                  {!readOnly && (
                    <>
                      <button type="button" onClick={e => { e.stopPropagation(); setEditFase(f) }} className="text-white/70 hover:text-white p-1"><Edit2 size={13} /></button>
                      <button type="button" onClick={e => { e.stopPropagation(); deleteFase(f.id) }} className="text-white/70 hover:text-white p-1"><Trash2 size={13} /></button>
                    </>
                  )}
                  {expanded[f.id] ? <ChevronUp size={16} className="text-white" /> : <ChevronDown size={16} className="text-white" />}
                </div>
              </div>

              {/* Detalle expandible */}
              {expanded[f.id] && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-0 divide-y sm:divide-y-0 sm:divide-x divide-gray-100">
                  {/* Bloque 1: Peligros */}
                  <div className="p-3 space-y-2">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Peligros identificados</p>
                    {f.peligro_biologico && <div className="text-xs"><span className="font-semibold text-red-600">Biológico: </span>{f.peligro_biologico}</div>}
                    {f.peligro_quimico && <div className="text-xs"><span className="font-semibold text-orange-600">Químico: </span>{f.peligro_quimico}</div>}
                    {f.peligro_fisico && <div className="text-xs"><span className="font-semibold text-blue-600">Físico: </span>{f.peligro_fisico}</div>}
                    {f.medidas_preventivas && <div className="text-xs mt-2 bg-green-50 p-2 rounded"><span className="font-semibold text-green-700">Medidas preventivas: </span>{f.medidas_preventivas}</div>}
                    {f.frecuencia_medidas && <div className="text-xs text-gray-500">Frecuencia: {f.frecuencia_medidas} · Resp: {f.responsable_medidas}</div>}
                  </div>

                  {/* Bloque 2: PCC */}
                  <div className="p-3 space-y-2">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Determinación de PCC</p>
                    {f.justificacion_pcc && <div className="text-xs"><span className="font-semibold">Justificación: </span>{f.justificacion_pcc}</div>}
                    {f.limite_critico && <div className="text-xs bg-yellow-50 border-l-2 border-yellow-400 p-2 rounded"><span className="font-semibold text-yellow-700">Límite crítico: </span>{f.limite_critico}</div>}
                    {f.metodo_control && <div className="text-xs"><span className="font-semibold">Método: </span>{f.metodo_control}</div>}
                    {f.acciones_correctoras && <div className="text-xs bg-red-50 p-2 rounded"><span className="font-semibold text-red-700">Acciones correctoras: </span>{f.acciones_correctoras}</div>}
                    {f.registros_control && <div className="text-xs text-gray-500">Registros: {f.registros_control}</div>}
                  </div>

                  {/* Bloque 3: Verificación */}
                  <div className="p-3 space-y-2">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Verificación</p>
                    {f.responsable_verificacion && <div className="text-xs"><span className="font-semibold">Responsable: </span>{f.responsable_verificacion}</div>}
                    {f.metodo_verificacion && <div className="text-xs"><span className="font-semibold">Método: </span>{f.metodo_verificacion}</div>}
                    {f.frecuencia_verificacion && <div className="text-xs"><span className="font-semibold">Frecuencia: </span>{f.frecuencia_verificacion}</div>}
                    {f.procedimientos_verificacion && <div className="text-xs"><span className="font-semibold">Procedimientos: </span>{f.procedimientos_verificacion}</div>}
                    {f.observaciones && <div className="text-xs bg-blue-50 p-2 rounded"><span className="font-semibold text-blue-700">Observaciones: </span>{f.observaciones}</div>}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal editar fase */}
      {editFase && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto" onClick={() => setEditFase(null)}>
          <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-2xl my-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg flex items-center gap-2"><Shield size={18} className="text-symbio-red" />{editFase.id ? 'Editar fase' : 'Nueva fase'}</h3>
              <button type="button" onClick={() => setEditFase(null)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>
            <FaseForm fase={editFase} onSave={saveFase} onCancel={() => setEditFase(null)} />
          </div>
        </div>
      )}
    </div>
  )
}

function FaseForm({ fase, onSave, onCancel }) {
  const [form, setForm] = useState(fase)
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  return (
    <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">Código fase</label><input value={form.fase_codigo||''} onChange={e=>set('fase_codigo',e.target.value)} className="input-field" placeholder="RMP, ELA, CUSTOM..." /></div>
        <div><label className="label">Nombre de la fase *</label><input value={form.fase_nombre||''} onChange={e=>set('fase_nombre',e.target.value)} className="input-field" /></div>
      </div>
      <div><label className="label">Descripción del control</label><textarea value={form.descripcion_control||''} onChange={e=>set('descripcion_control',e.target.value)} rows={2} className="input-field resize-none" /></div>

      <div className="bg-red-50 rounded-xl p-3 space-y-2">
        <p className="text-xs font-bold text-red-700 uppercase">Peligros identificados</p>
        <div><label className="label text-xs">Peligro biológico</label><input value={form.peligro_biologico||''} onChange={e=>set('peligro_biologico',e.target.value)} className="input-field" /></div>
        <div><label className="label text-xs">Peligro químico</label><input value={form.peligro_quimico||''} onChange={e=>set('peligro_quimico',e.target.value)} className="input-field" /></div>
        <div><label className="label text-xs">Peligro físico</label><input value={form.peligro_fisico||''} onChange={e=>set('peligro_fisico',e.target.value)} className="input-field" /></div>
        <div><label className="label text-xs">Medidas preventivas</label><textarea value={form.medidas_preventivas||''} onChange={e=>set('medidas_preventivas',e.target.value)} rows={2} className="input-field resize-none" /></div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className="label text-xs">Frecuencia</label><input value={form.frecuencia_medidas||''} onChange={e=>set('frecuencia_medidas',e.target.value)} className="input-field" /></div>
          <div><label className="label text-xs">Responsable</label><input value={form.responsable_medidas||''} onChange={e=>set('responsable_medidas',e.target.value)} className="input-field" /></div>
        </div>
      </div>

      <div className="bg-yellow-50 rounded-xl p-3 space-y-2">
        <div className="flex items-center gap-2">
          <p className="text-xs font-bold text-yellow-700 uppercase flex-1">Determinación de PCC</p>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={!!form.es_pcc} onChange={e=>set('es_pcc',e.target.checked)} className="w-4 h-4 accent-symbio-red" />
            <span className="text-xs font-semibold text-red-600">Es PCC</span>
          </label>
        </div>
        <div><label className="label text-xs">Justificación PCC</label><input value={form.justificacion_pcc||''} onChange={e=>set('justificacion_pcc',e.target.value)} className="input-field" /></div>
        <div><label className="label text-xs">Límite crítico</label><input value={form.limite_critico||''} onChange={e=>set('limite_critico',e.target.value)} className="input-field" placeholder="Ej: >65°C, <5°C..." /></div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className="label text-xs">Método de control</label><input value={form.metodo_control||''} onChange={e=>set('metodo_control',e.target.value)} className="input-field" /></div>
          <div><label className="label text-xs">Frecuencia control</label><input value={form.frecuencia_control||''} onChange={e=>set('frecuencia_control',e.target.value)} className="input-field" /></div>
        </div>
        <div><label className="label text-xs">Acciones correctoras</label><textarea value={form.acciones_correctoras||''} onChange={e=>set('acciones_correctoras',e.target.value)} rows={2} className="input-field resize-none" /></div>
        <div><label className="label text-xs">Registros asociados</label><input value={form.registros_control||''} onChange={e=>set('registros_control',e.target.value)} className="input-field" /></div>
      </div>

      <div className="bg-blue-50 rounded-xl p-3 space-y-2">
        <p className="text-xs font-bold text-blue-700 uppercase">Verificación</p>
        <div className="grid grid-cols-2 gap-2">
          <div><label className="label text-xs">Responsable</label><input value={form.responsable_verificacion||''} onChange={e=>set('responsable_verificacion',e.target.value)} className="input-field" /></div>
          <div><label className="label text-xs">Método</label><input value={form.metodo_verificacion||''} onChange={e=>set('metodo_verificacion',e.target.value)} className="input-field" /></div>
        </div>
        <div><label className="label text-xs">Procedimientos</label><textarea value={form.procedimientos_verificacion||''} onChange={e=>set('procedimientos_verificacion',e.target.value)} rows={2} className="input-field resize-none" /></div>
        <div><label className="label text-xs">Observaciones</label><textarea value={form.observaciones||''} onChange={e=>set('observaciones',e.target.value)} rows={2} className="input-field resize-none" /></div>
      </div>

      <div className="flex gap-3 pt-2">
        <button type="button" onClick={onCancel} className="btn-secondary flex-1">Cancelar</button>
        <button type="button" onClick={() => onSave(form)} className="btn-primary flex-1">Guardar fase</button>
      </div>
    </div>
  )
}
