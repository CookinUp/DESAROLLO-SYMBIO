import { useState, useRef } from 'react'
import { X, Upload, FileText, Table, FileType, AlertTriangle, CheckCircle, Download, ChevronRight, Loader } from 'lucide-react'
import api from '../../utils/api'
import toast from 'react-hot-toast'

const FORMATS = [
  { id: 'csv', label: 'CSV', icon: Table, desc: 'Hoja de cálculo en formato CSV', color: 'bg-green-100 text-green-700', accept: '.csv' },
  { id: 'excel', label: 'Excel', icon: Table, desc: 'Archivo .xlsx de Microsoft Excel', color: 'bg-blue-100 text-blue-700', accept: '.xlsx,.xls' },
  { id: 'word', label: 'Word', icon: FileText, desc: 'Documento .docx de Microsoft Word', color: 'bg-blue-100 text-blue-700', accept: '.docx' },
  { id: 'pdf', label: 'PDF', icon: FileType, desc: 'PDF con texto seleccionable', color: 'bg-red-100 text-red-700', accept: '.pdf', comingSoon: true },
]

export default function ImportRecipesModal({ type = 'base', onClose, onImported }) {
  const [step, setStep] = useState('format') // format | upload | preview | done
  const [format, setFormat] = useState(null)
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [preview, setPreview] = useState([])
  const [selected, setSelected] = useState({})
  const [result, setResult] = useState(null)
  const fileRef = useRef()

  const typeLabel = type === 'ficha' ? 'Fichas Técnicas' : 'Recetas Base'

  // Mensajes de precisión por formato
  const FORMAT_ACCURACY = {
    csv:   { level: 'high',   color: 'bg-green-50 border-green-200 text-green-800',   icon: '✅', msg: 'Alta precisión — formato estructurado. Recomendado para importaciones masivas.' },
    excel: { level: 'high',   color: 'bg-green-50 border-green-200 text-green-800',   icon: '✅', msg: 'Alta precisión — formato estructurado. Recomendado para importaciones masivas.' },
    word:  { level: 'medium', color: 'bg-amber-50 border-amber-200 text-amber-800',   icon: '⚠️', msg: 'Precisión media — depende del formato del documento. Revisa los ingredientes antes de confirmar.' },
    pdf:   { level: 'low',    color: 'bg-orange-50 border-orange-200 text-orange-800', icon: '⚠️', msg: 'Precisión variable — el resultado depende del formato del PDF. Algunos ingredientes pueden no detectarse correctamente. Revisa siempre la previsualización.' },
  }

  const downloadTemplate = () => {
    const token = localStorage.getItem('accessToken')
    const url = `/api/import/recipe-template?type=${type}&token=${encodeURIComponent(token)}&t=${Date.now()}`
    const a = document.createElement('a')
    a.href = url
    a.download = `plantilla_${type === 'ficha' ? 'fichas' : 'recetas_base'}.csv`
    document.body.appendChild(a); a.click(); document.body.removeChild(a)
  }

  const handleFile = (f) => {
    if (!f) return
    setFile(f)
  }

  const analyzeFile = async () => {
    if (!file) { toast.error('Selecciona un archivo'); return }
    setLoading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const r = await api.post(`/import/recipes?action=preview&type=${type}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      const recipes = r.data.recipes || []
      setPreview(recipes)
      // Seleccionar todas por defecto
      const sel = {}
      recipes.forEach((_, i) => { sel[i] = true })
      setSelected(sel)
      setStep('preview')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al analizar el archivo')
    } finally { setLoading(false) }
  }

  const confirmImport = async () => {
    const toImport = preview
      .map((r, i) => selected[i] ? { ...r, import: true } : { ...r, import: false })
    const count = toImport.filter(r => r.import).length
    if (count === 0) { toast.error('Selecciona al menos una receta'); return }
    setLoading(true)
    try {
      const r = await api.post(`/import/recipes?action=confirm&type=${type}`, {
        type, recipes: toImport
      })
      setResult(r.data)
      setStep('done')
      if (onImported) onImported()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al importar')
    } finally { setLoading(false) }
  }

  const toggleAll = (val) => {
    const sel = {}
    preview.forEach((_, i) => { sel[i] = val })
    setSelected(sel)
  }

  const selectedCount = Object.values(selected).filter(Boolean).length
  const duplicateCount = preview.filter((r, i) => r.is_duplicate && selected[i]).length

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-symbio-lg w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b bg-symbio-black text-white">
          <div>
            <h3 className="font-bold text-lg flex items-center gap-2">
              <Upload size={18} /> Importar {typeLabel}
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">CSV, Excel, Word o PDF</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white"><X size={20} /></button>
        </div>

        <div className="overflow-y-auto flex-1 p-5">

          {/* PASO 1: Seleccionar formato */}
          {step === 'format' && (
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-800">
                <p className="font-semibold mb-1">💡 Consejo</p>
                <p>Para mejores resultados, descarga la plantilla CSV y rellénala. Para Word y PDF, asegúrate de que el texto sea seleccionable (no escaneado).</p>
              </div>

              <button onClick={downloadTemplate} className="btn-outline btn-sm w-full flex items-center justify-center gap-2">
                <Download size={14} /> Descargar plantilla CSV de ejemplo
              </button>

              <p className="text-sm font-semibold text-gray-700">Selecciona el formato de tu archivo:</p>
              <div className="grid grid-cols-2 gap-3">
                {FORMATS.map(f => {
                  const Icon = f.icon
                  if (f.comingSoon) {
                    return (
                      <div key={f.id} className="relative flex items-center gap-3 p-4 rounded-xl border-2 border-gray-100 bg-gray-50 opacity-60 cursor-not-allowed text-left">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${f.color}`}>
                          <Icon size={20} />
                        </div>
                        <div className="flex-1">
                          <p className="font-bold text-sm">{f.label}</p>
                          <p className="text-xs text-gray-500">{f.desc}</p>
                        </div>
                        <span className="absolute top-2 right-2 bg-amber-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">Próximamente</span>
                      </div>
                    )
                  }
                  return (
                    <button key={f.id} onClick={() => { setFormat(f); setStep('upload') }}
                      className="flex items-center gap-3 p-4 rounded-xl border-2 border-gray-100 hover:border-symbio-red hover:bg-red-50 transition-all text-left">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${f.color}`}>
                        <Icon size={20} />
                      </div>
                      <div>
                        <p className="font-bold text-sm">{f.label}</p>
                        <p className="text-xs text-gray-500">{f.desc}</p>
                      </div>
                      <ChevronRight size={14} className="ml-auto text-gray-300" />
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* PASO 2: Subir archivo */}
          {step === 'upload' && format && (
            <div className="space-y-4">
              <button onClick={() => setStep('format')} className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1">
                ← Cambiar formato
              </button>

              {/* Aviso de precisión según formato */}
              {FORMAT_ACCURACY[format?.id] && (
                <div className={`rounded-xl p-3 border flex items-start gap-2 ${FORMAT_ACCURACY[format.id].color}`}>
                  <span className="text-base flex-shrink-0">{FORMAT_ACCURACY[format.id].icon}</span>
                  <div>
                    <p className="font-semibold text-xs uppercase tracking-wide mb-0.5">
                      Precisión {FORMAT_ACCURACY[format.id].level === 'high' ? 'alta' : FORMAT_ACCURACY[format.id].level === 'medium' ? 'media' : 'variable'}
                    </p>
                    <p className="text-xs">{FORMAT_ACCURACY[format.id].msg}</p>
                    {(format.id === 'word' || format.id === 'pdf') && (
                      <p className="text-xs mt-1 font-medium">
                        💡 Siempre podrás revisar y corregir los datos antes de confirmar la importación.
                      </p>
                    )}
                  </div>
                </div>
              )}
              <div
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${file ? 'border-green-400 bg-green-50' : 'border-gray-200 hover:border-symbio-red hover:bg-red-50'}`}
                onClick={() => fileRef.current?.click()}
                onDragOver={e => e.preventDefault()}
                onDrop={e => { e.preventDefault(); handleFile(e.dataTransfer.files[0]) }}
              >
                <input ref={fileRef} type="file" accept={format.accept} className="hidden"
                  onChange={e => handleFile(e.target.files[0])} />
                {file ? (
                  <>
                    <CheckCircle size={32} className="mx-auto text-green-500 mb-2" />
                    <p className="font-semibold text-green-700">{file.name}</p>
                    <p className="text-xs text-gray-500 mt-1">{(file.size / 1024).toFixed(1)} KB · Haz clic para cambiar</p>
                  </>
                ) : (
                  <>
                    <Upload size={32} className="mx-auto text-gray-300 mb-2" />
                    <p className="font-semibold text-gray-600">Arrastra tu archivo {format.label} aquí</p>
                    <p className="text-xs text-gray-400 mt-1">o haz clic para seleccionar · Máx. 10MB</p>
                  </>
                )}
              </div>

              {file && (
                <button onClick={analyzeFile} disabled={loading} className="btn-primary w-full">
                  {loading ? <><Loader size={16} className="animate-spin" />Analizando...</> : <><FileText size={16} />Analizar archivo</>}
                </button>
              )}
            </div>
          )}

          {/* PASO 3: Preview */}
          {step === 'preview' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-sm">{preview.length} recetas detectadas</p>
                <div className="flex gap-2">
                  <button onClick={() => toggleAll(true)} className="text-xs text-symbio-red hover:underline">Seleccionar todas</button>
                  <span className="text-gray-300">|</span>
                  <button onClick={() => toggleAll(false)} className="text-xs text-gray-500 hover:underline">Deseleccionar</button>
                </div>
              </div>

              {duplicateCount > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2 text-sm text-amber-800">
                  <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">{duplicateCount} receta{duplicateCount > 1 ? 's' : ''} duplicada{duplicateCount > 1 ? 's' : ''}</p>
                    <p className="text-xs mt-0.5">Se importarán con el sufijo "(importado {new Date().toLocaleDateString('es-ES')})" para que puedas decidir cuál conservar.</p>
                  </div>
                </div>
              )}

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {preview.map((r, i) => (
                  <label key={i} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${selected[i] ? 'border-symbio-red bg-red-50' : 'border-gray-100 bg-white hover:bg-gray-50'}`}>
                    <input type="checkbox" checked={!!selected[i]} onChange={e => setSelected(s => ({ ...s, [i]: e.target.checked }))}
                      className="w-4 h-4 accent-red-600 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-sm truncate">{r.import_name || r.name}</p>
                        {r.is_duplicate && <span className="badge badge-yellow text-xs flex-shrink-0">⚠ Duplicada</span>}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {r.ingredient_count} ingrediente{r.ingredient_count !== 1 ? 's' : ''}
                        {r.has_elaboration ? ' · Con elaboración' : ''}
                      </p>
                    </div>
                  </label>
                ))}
              </div>

              <div className="bg-gray-50 rounded-xl p-3 text-sm text-gray-600">
                <strong>{selectedCount}</strong> de {preview.length} recetas seleccionadas para importar
              </div>
            </div>
          )}

          {/* PASO 4: Resultado */}
          {step === 'done' && result && (
            <div className="text-center py-8 space-y-4">
              <CheckCircle size={48} className="mx-auto text-green-500" />
              <div>
                <p className="text-xl font-bold text-green-700">{result.imported} recetas importadas</p>
                {result.skipped > 0 && <p className="text-sm text-gray-500 mt-1">{result.skipped} omitidas</p>}
              </div>
              {result.errors?.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-left">
                  <p className="text-sm font-semibold text-red-700 mb-2">Errores:</p>
                  {result.errors.map((e, i) => <p key={i} className="text-xs text-red-600">{e.name}: {e.error}</p>)}
                </div>
              )}
              <p className="text-sm text-gray-500">Las recetas importadas aparecen en el listado. Los ingredientes sin coincidencia exacta en el catálogo quedan sin producto asignado — puedes editarlos manualmente.</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t flex justify-between items-center">
          <button onClick={onClose} className="btn-secondary btn-sm">
            {step === 'done' ? 'Cerrar' : 'Cancelar'}
          </button>
          {step === 'preview' && (
            <button onClick={confirmImport} disabled={loading || selectedCount === 0} className="btn-primary btn-sm">
              {loading ? <><Loader size={14} className="animate-spin" />Importando...</> : <>Importar {selectedCount} receta{selectedCount !== 1 ? 's' : ''}</>}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
