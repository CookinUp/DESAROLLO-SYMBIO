import { useState, useCallback } from 'react'
import { Search, RefreshCw, Percent, Calculator, X, Printer } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'

export default function CalculadoraRecetasPage() {
  const [search, setSearch] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [recipe, setRecipe] = useState(null)
  const [ingredients, setIngredients] = useState([])
  const [totalWeight, setTotalWeight] = useState('')
  const [showPct, setShowPct] = useState(true)
  const [activeInput, setActiveInput] = useState(null)
  // Nueva columna: índice del ingrediente de referencia y su cantidad
  const [refIdx, setRefIdx] = useState(null)
  const [refQty, setRefQty] = useState('')

  const searchRecipes = useCallback(async (q) => {
    if (!q || q.length < 2) { setResults([]); return }
    setSearching(true)
    try {
      const r = await api.get('/base-recipes', { params: { search: q, limit: 15 } })
      setResults(r.data.recipes || [])
    } catch { toast.error('Error buscando recetas') }
    finally { setSearching(false) }
  }, [])

  const loadRecipe = async (id) => {
    try {
      const r = await api.get(`/base-recipes/${id}`)
      const rec = r.data.recipe
      const ings = r.data.ingredients || []
      const totalBase = ings.reduce((s, i) => s + (parseFloat(i.quantity) || 0), 0)
      setRecipe(rec)
      setIngredients(ings.map(i => {
        const qty = parseFloat(i.quantity) || 0
        const pct = totalBase > 0 ? (qty / totalBase) * 100 : 0
        return { id: i.id, name: i.ingredient_name || 'Ingrediente', unit: i.unit || 'kg', baseQty: qty, pct: parseFloat(pct.toFixed(4)), calcQty: qty }
      }))
      setTotalWeight(totalBase.toFixed(3))
      setSearch('')
      setResults([])
      setRefIdx(null)
      setRefQty('')
      setActiveInput(null)
    } catch { toast.error('Error cargando receta') }
  }

  const reset = () => {
    if (!recipe) return
    const totalBase = ingredients.reduce((s, i) => s + i.baseQty, 0)
    setIngredients(ingredients.map(i => ({ ...i, calcQty: i.baseQty })))
    setTotalWeight(totalBase.toFixed(3))
    setRefIdx(null)
    setRefQty('')
    setActiveInput(null)
  }

  const exportPdf = () => {
    if (!recipe || !ingredients.length) return
    const factor = scaleFactor
    const totalCalc = parseFloat(totalWeight || 0)
    const rows = ingredients.map(ing => `
      <tr>
        <td style="padding:5px 10px;border-bottom:1px solid #f0f0f0">${ing.name}</td>
        <td style="text-align:center;padding:5px 8px;border-bottom:1px solid #f0f0f0">${ing.baseQty.toFixed(3)}</td>
        <td style="text-align:center;padding:5px 8px;border-bottom:1px solid #f0f0f0;${Math.abs(ing.calcQty - ing.baseQty) > 0.0001 ? 'font-weight:700;color:#c0392b' : ''}">${ing.calcQty.toFixed(3)}</td>
        <td style="text-align:center;padding:5px 8px;border-bottom:1px solid #f0f0f0">${ing.unit}</td>
        <td style="text-align:center;padding:5px 8px;border-bottom:1px solid #f0f0f0">${ing.pct.toFixed(1)}%</td>
      </tr>`).join('')
    const elaboracion = recipe.elaboration || recipe.description || ''
    const notas = recipe.notes || ''
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>Calculadora — ${recipe.name}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#1a1a1a;background:#fff;padding:20px;}
.header{border-bottom:3px solid #c0392b;padding-bottom:12px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:flex-start;}
.title h1{font-size:18px;font-weight:700;}
.title p{font-size:10px;color:#666;margin-top:3px;}
.badge{display:inline-block;background:#c0392b;color:#fff;font-size:10px;font-weight:700;padding:3px 10px;border-radius:20px;}
.factor{text-align:right;}
.factor .val{font-size:24px;font-weight:700;color:${factor > 1 ? '#27ae60' : factor < 1 ? '#c0392b' : '#1a1a1a'};}
.factor p{font-size:9px;color:#666;}
.section{margin-bottom:16px;}
.section-title{font-size:11px;font-weight:700;color:#c0392b;text-transform:uppercase;letter-spacing:0.8px;border-bottom:1px solid #eee;padding-bottom:4px;margin-bottom:8px;}
table{width:100%;border-collapse:collapse;font-size:10px;}
th{background:#1a1a1a;color:#fff;padding:5px 8px;text-align:left;font-size:9px;text-transform:uppercase;}
.totals{background:#f5f0eb;border-radius:8px;padding:10px;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;margin-top:10px;}
.totals .lbl{font-size:9px;color:#666;}
.totals .val{font-size:16px;font-weight:700;}
.elaboracion{background:#f9f9f9;border-radius:8px;padding:12px;font-size:10px;line-height:1.8;white-space:pre-wrap;}
.footer{margin-top:16px;border-top:1px solid #eee;padding-top:8px;display:flex;justify-content:space-between;font-size:9px;color:#aaa;}
@media print{body{padding:8px;}@page{margin:1cm;}}
</style></head><body>
<div class="header">
  <div class="title">
    <h1>${recipe.name}</h1>
    <p>${recipe.family_name || ''} ${recipe.partida_name ? '· ' + recipe.partida_name : ''}</p>
    <div style="margin-top:6px"><span class="badge">CALCULADORA DE RECETAS</span></div>
  </div>
  <div class="factor">
    <p>Factor de escala</p>
    <div class="val">×${factor.toFixed(2)}</div>
    <p>Peso total calculado: <strong>${totalCalc.toFixed(3)} ${ingredients[0]?.unit || 'kg'}</strong></p>
  </div>
</div>

<div class="section">
  <div class="section-title">Escandallo calculado</div>
  <table>
    <thead><tr>
      <th>Ingrediente</th>
      <th style="text-align:center;width:80px">Base</th>
      <th style="text-align:center;width:80px">Calculado</th>
      <th style="text-align:center;width:50px">Ud.</th>
      <th style="text-align:center;width:50px">%</th>
    </tr></thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr style="background:#f5f0eb;font-weight:700">
        <td style="padding:5px 10px">TOTAL</td>
        <td style="text-align:center;padding:5px 8px">${ingredients.reduce((s,i)=>s+i.baseQty,0).toFixed(3)}</td>
        <td style="text-align:center;padding:5px 8px;color:#c0392b">${totalCalc.toFixed(3)}</td>
        <td style="text-align:center;padding:5px 8px">${ingredients[0]?.unit || 'kg'}</td>
        <td style="text-align:center;padding:5px 8px">100%</td>
      </tr>
    </tfoot>
  </table>
  <div class="totals">
    <div><p class="lbl">Peso base total</p><p class="val">${ingredients.reduce((s,i)=>s+i.baseQty,0).toFixed(3)} ${ingredients[0]?.unit||'kg'}</p></div>
    <div><p class="lbl">Peso calculado</p><p class="val" style="color:#c0392b">${totalCalc.toFixed(3)} ${ingredients[0]?.unit||'kg'}</p></div>
    <div><p class="lbl">Factor escala</p><p class="val" style="color:${factor>1?'#27ae60':factor<1?'#c0392b':'#1a1a1a'}">×${factor.toFixed(2)}</p></div>
  </div>
</div>

${elaboracion ? `<div class="section">
  <div class="section-title">Elaboración</div>
  <div class="elaboracion">${elaboracion.replace(/</g,'&lt;').replace(/>/g,'&gt;')}</div>
</div>` : ''}

${notas ? `<div class="section">
  <div class="section-title">Notas</div>
  <div style="background:#fffbf0;border-left:3px solid #f39c12;padding:10px 14px;border-radius:0 8px 8px 0;font-size:10px;line-height:1.7;white-space:pre-wrap">${notas.replace(/</g,'&lt;').replace(/>/g,'&gt;')}</div>
</div>` : ''}

<div class="footer">
  <span>SYMBIO by CookinUp — Calculadora de Recetas</span>
  <span>${new Date().toLocaleDateString('es-ES')}</span>
</div>
<script>window.onload=function(){window.print();}</script>
</body></html>`
    const w = window.open('', '_blank')
    w.document.write(html)
    w.document.close()
  }

  // Escalar desde peso total
  const recalcFromTotal = (val) => {
    setTotalWeight(val)
    setRefIdx(null)
    setRefQty('')
    const newTotal = parseFloat(val) || 0
    if (newTotal <= 0) return
    const baseTotal = ingredients.reduce((s, i) => s + i.baseQty, 0)
    if (baseTotal <= 0) return
    const factor = newTotal / baseTotal
    setIngredients(prev => prev.map(i => ({ ...i, calcQty: parseFloat((i.baseQty * factor).toFixed(4)) })))
  }

  // Escalar desde un ingrediente (columna calculada — modo antiguo, se mantiene)
  const recalcFromIngredient = (idx, val) => {
    const newQty = parseFloat(val) || 0
    const base = ingredients[idx]?.baseQty || 0
    if (base <= 0) return
    const factor = newQty / base
    const newTotal = ingredients.reduce((s, i) => s + i.baseQty * factor, 0)
    setTotalWeight(newTotal.toFixed(3))
    setIngredients(prev => prev.map((i, j) => ({
      ...i, calcQty: j === idx ? newQty : parseFloat((i.baseQty * factor).toFixed(4))
    })))
  }

  // ── NUEVA: escalar desde columna de referencia ──────────────────────────
  const handleRefQtyChange = (idx, val) => {
    // Si se pone cantidad en otro ingrediente, limpiar el anterior
    setRefIdx(idx)
    setRefQty(val)
    const newQty = parseFloat(val)
    if (!val || isNaN(newQty) || newQty <= 0) {
      // Limpiar: volver a base
      const totalBase = ingredients.reduce((s, i) => s + i.baseQty, 0)
      setIngredients(prev => prev.map(i => ({ ...i, calcQty: i.baseQty })))
      setTotalWeight(totalBase.toFixed(3))
      return
    }
    recalcFromIngredient(idx, newQty)
  }

  const clearRef = () => {
    setRefIdx(null)
    setRefQty('')
    const totalBase = ingredients.reduce((s, i) => s + i.baseQty, 0)
    setIngredients(prev => prev.map(i => ({ ...i, calcQty: i.baseQty })))
    setTotalWeight(totalBase.toFixed(3))
  }

  const scaleFactor = ingredients.length > 0 && ingredients[0].baseQty > 0
    ? (ingredients[0].calcQty / ingredients[0].baseQty) : 1

  return (
    <div className="max-w-4xl mx-auto space-y-5 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-symbio-black flex items-center gap-2">
          <Calculator size={24} className="text-symbio-red" />Calculadora de Recetas
        </h1>
        <p className="text-gray-500 text-sm mt-1">Escala cualquier receta base introduciendo la cantidad de un ingrediente o el peso total.</p>
      </div>

      {/* Buscador */}
      <div className="card">
        <label className="label">Buscar receta base</label>
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); searchRecipes(e.target.value) }}
            placeholder="Escribe el nombre de la receta..."
            className="input-field pl-9"
          />
          {searching && <div className="absolute right-3 top-1/2 -translate-y-1/2 spinner w-4 h-4" />}
        </div>
        {results.length > 0 && (
          <div className="mt-1 border border-gray-200 rounded-xl overflow-hidden shadow-symbio max-h-56 overflow-y-auto">
            {results.map(r => (
              <button key={r.id} onClick={() => loadRecipe(r.id)}
                className="w-full text-left px-4 py-2.5 hover:bg-symbio-beige text-sm border-b border-gray-50 last:border-0 flex items-center justify-between">
                <span className="font-medium">{r.name}</span>
                <span className="text-xs text-gray-400">{r.family_name || '—'} · {r.ingredient_count} ing.</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {recipe && ingredients.length > 0 && (
        <>
          {/* Header receta */}
          <div className="bg-symbio-black text-white rounded-xl p-4 flex items-center justify-between">
            <div>
              <h2 className="font-bold text-lg">{recipe.name}</h2>
              <p className="text-gray-400 text-xs mt-0.5">{recipe.family_name || ''} {recipe.partida_name ? `· ${recipe.partida_name}` : ''}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-400">Factor de escala</p>
              <p className={`text-xl font-bold ${scaleFactor > 1 ? 'text-green-400' : scaleFactor < 1 ? 'text-red-400' : 'text-white'}`}>×{scaleFactor.toFixed(2)}</p>
            </div>
          </div>

          {/* Control peso total */}
          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <p className="font-semibold text-sm">Escalar por peso total</p>
              <div className="flex items-center gap-2">
                <button onClick={reset} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors">
                  <RefreshCw size={12} />Restablecer
                </button>
                <button onClick={exportPdf} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-symbio-red text-white hover:bg-symbio-red-dark transition-colors">
                  <Printer size={12} />Exportar PDF
                </button>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="number" step="0.001" min="0"
                value={totalWeight}
                onChange={e => recalcFromTotal(e.target.value)}
                onFocus={e => { setActiveInput('total'); e.target.select() }}
                className={`input-field text-base sm:text-lg font-bold flex-1 ${activeInput === 'total' ? 'border-symbio-red ring-2 ring-symbio-red' : ''}`}
                placeholder="0.000" inputMode="decimal"
              />
              <span className="text-gray-500 font-medium w-12">{ingredients[0]?.unit || 'kg'}</span>
            </div>
          </div>

          {/* Tabla ingredientes */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="font-semibold text-sm text-gray-700">Ingredientes</p>
              <div className="flex items-center gap-2">
                {refIdx !== null && (
                  <button onClick={clearRef} className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs bg-amber-100 text-amber-700 hover:bg-amber-200">
                    <X size={11}/>Limpiar referencia
                  </button>
                )}
                <button onClick={() => setShowPct(!showPct)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${showPct ? 'bg-symbio-red text-white' : 'bg-gray-100 text-gray-600'}`}>
                  <Percent size={12} />{showPct ? 'Ocultar %' : 'Mostrar %'}
                </button>
              </div>
            </div>

            <div className="card p-0 overflow-x-auto">
              <table className="w-full text-sm" style={{minWidth: '520px'}}>
                <thead>
                  <tr className="bg-symbio-black text-white">
                    <th className="px-4 py-3 text-left font-medium text-xs uppercase tracking-wide">Ingrediente</th>
                    {showPct && <th className="px-3 py-3 text-center font-medium text-xs uppercase tracking-wide w-14">%</th>}
                    <th className="px-3 py-3 text-center font-medium text-xs uppercase tracking-wide w-24">Base</th>
                    <th className="px-3 py-3 text-center font-medium text-xs uppercase tracking-wide w-28 bg-amber-700">
                      <div className="flex items-center justify-center gap-1">
                        <Calculator size={11}/>Referencia
                      </div>
                    </th>
                    <th className="px-4 py-3 text-center font-medium text-xs uppercase tracking-wide">Calculado</th>
                  </tr>
                </thead>
                <tbody>
                  {ingredients.map((ing, idx) => {
                    const isRef = refIdx === idx
                    const changed = Math.abs(ing.calcQty - ing.baseQty) > 0.0001
                    return (
                      <tr key={idx} className={`border-b border-gray-50 ${isRef ? 'bg-amber-50' : changed ? 'bg-green-50/30' : ''}`}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-symbio-black text-sm">{ing.name}</p>
                          <p className="text-xs text-gray-400">{ing.unit}</p>
                        </td>
                        {showPct && (
                          <td className="px-3 py-3 text-center">
                            <span className="inline-block bg-symbio-beige text-symbio-black text-xs font-bold px-2 py-1 rounded-lg">{ing.pct.toFixed(1)}%</span>
                          </td>
                        )}
                        <td className="px-3 py-3 text-center text-gray-400 text-sm">{ing.baseQty.toFixed(3)}</td>
                        {/* Columna referencia */}
                        <td className="px-2 py-2 bg-amber-50/50">
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              step="0.001"
                              min="0"
                              value={isRef ? refQty : ''}
                              onChange={e => handleRefQtyChange(idx, e.target.value)}
                              onFocus={e => e.target.select()}
                              placeholder="—"
                              style={{ fontSize: '11px', padding: '4px 6px' }}
                              className={`input-field font-semibold flex-1 min-w-0 text-center ${isRef ? 'border-amber-500 ring-2 ring-amber-400 bg-white' : 'bg-amber-50/50 border-amber-200'}`}
                              inputMode="decimal"
                            />
                            <span className="text-xs text-gray-400 w-6 flex-shrink-0 truncate">{ing.unit}</span>
                          </div>
                        </td>
                        {/* Columna calculado (solo lectura) */}
                        <td className="px-2 py-2 sm:px-4 sm:py-3">
                          <div className="flex items-center gap-1 sm:gap-2">
                            <div className={`input-field font-semibold flex-1 min-w-0 text-center text-sm py-1.5 cursor-default select-all ${changed ? 'border-green-400 bg-green-50 text-green-800' : 'bg-gray-50 text-gray-600'}`}
                              style={{ fontSize: '11px', padding: '4px 6px' }}>
                              {ing.calcQty.toFixed(3)}
                            </div>
                            <span className="text-xs text-gray-400 w-6 sm:w-8 flex-shrink-0 truncate">{ing.unit}</span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-symbio-beige font-bold">
                    <td className="px-4 py-3 text-sm">TOTAL</td>
                    {showPct && <td className="px-3 py-3 text-center text-sm">100%</td>}
                    <td className="px-3 py-3 text-center text-sm text-gray-500">{ingredients.reduce((s, i) => s + i.baseQty, 0).toFixed(3)}</td>
                    <td className="px-3 py-3 text-center text-xs text-amber-600 font-medium">
                      {refIdx !== null ? `Ref: ${refQty || '—'}` : '—'}
                    </td>
                    <td className="px-4 py-3 text-center text-symbio-red text-sm font-bold">{parseFloat(totalWeight || 0).toFixed(3)} {ingredients[0]?.unit || 'kg'}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Leyenda */}
          <div className="bg-symbio-beige rounded-xl p-4 text-xs text-gray-600 space-y-1">
            <p className="font-semibold text-symbio-black mb-2">¿Cómo usar la calculadora?</p>
            <p>• Modifica el <strong>peso total</strong> para escalar toda la receta proporcionalmente.</p>
            <p>• Usa la columna <strong className="text-amber-700">Referencia</strong> para introducir la cantidad de un ingrediente concreto — el resto se calculará automáticamente. Solo puede haber un ingrediente de referencia a la vez.</p>
            <p>• La columna <strong>Calculado</strong> muestra el resultado (solo lectura).</p>
            <p>• Pulsa <strong>Restablecer</strong> para volver a las cantidades originales.</p>
          </div>
        </>
      )}

      {!recipe && (
        <div className="text-center py-16 text-gray-400">
          <Calculator size={48} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">Busca una receta base para empezar a calcular</p>
        </div>
      )}
    </div>
  )
}
