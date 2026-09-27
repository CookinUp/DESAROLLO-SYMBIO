import { useEffect, useState, useCallback } from 'react'
import { Plus, Trash2, Save, RefreshCw, TrendingUp, TrendingDown, Minus, Users, ChefHat, AlertTriangle, CheckCircle, FileText } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'

const POSICIONES_DEFAULT = [
  { id: 1, name: 'F&B Manager' },
  { id: 2, name: 'Director Cocina' },
  { id: 3, name: 'Jefe de Cocina' },
  { id: 4, name: '2º Jefe de Cocina' },
  { id: 5, name: 'Jefe de Partida' },
  { id: 6, name: 'Cocineros' },
  { id: 7, name: 'Ayudante de Cocina' },
  { id: 8, name: 'Stewarding' },
  { id: 9, name: 'Kitchen Porter' },
]

const TIPOS_CONTRATO = ['Indefinido', 'Temporal', 'Fijo discontinuo', 'Prácticas', 'Autónomo']
const COMPLEJIDAD = [
  { v: 1, label: '1 — Muy sencilla', maxCubPax: 40, desc: 'Carta simple, elaboraciones básicas' },
  { v: 2, label: '2 — Sencilla-Media', maxCubPax: 35, desc: 'Carta estándar con algunas elaboraciones' },
  { v: 3, label: '3 — Media', maxCubPax: 25, desc: 'Carta con elaboraciones intermedias' },
  { v: 4, label: '4 — Alta', maxCubPax: 18, desc: 'Carta técnica con elaboraciones complejas' },
  { v: 5, label: '5 — Muy alta', maxCubPax: 12, desc: 'Alta cocina, máxima complejidad técnica' },
]

function fmt2(v) { return parseFloat(v || 0).toFixed(2) }

export default function StaffTab({ cartaId, lastRevision, cartaDetail }) {
  // Dificultad calculada desde fichas técnicas
  const dificultadFichas = (() => {
    const fichas = cartaDetail?.fichas || []
    const conComplexidad = fichas.filter(f => f.complexity_points > 0)
    if (conComplexidad.length === 0) return null
    const avg = conComplexidad.reduce((s, f) => s + parseFloat(f.complexity_points || 0), 0) / conComplexidad.length
    return Math.round(avg * 10) / 10
  })()

  // Nivel de complejidad sugerido desde fichas (redondeado al entero más cercano, entre 1 y 5)
  const nivelSugeridoFichas = dificultadFichas ? Math.min(5, Math.max(1, Math.round(dificultadFichas))) : null

  // Fechas de temporada del restaurante (vienen aplanadas en cartaDetail)
  const esTemporada = !!(cartaDetail?.restaurant_es_temporada)
  const fechaApertura = cartaDetail?.restaurant_fecha_apertura || null
  const fechaCierre = cartaDetail?.restaurant_fecha_cierre || null
  const diasTemporada = (() => {
    if (!esTemporada || !fechaApertura || !fechaCierre) return null
    const diff = Math.round((new Date(fechaCierre) - new Date(fechaApertura)) / 86400000)
    return diff > 0 ? diff : null
  })()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [posiciones, setPosiciones] = useState(POSICIONES_DEFAULT)
  const [estructuraId, setEstructuraId] = useState(null)

  // Configuración general
  const [cfg, setCfg] = useState({
    nPartidas: 6, staffPorTurno: 2, turnosPartidos: 0, kitchenPorter: 0,
    diasAperturaSemana: 6, nServiciosDia: 2, cubiertosPrevistosDia: 100,
    facturacionPrevistaDia: 0, facturacionRealDia: 0,
    diasVacaciones: 30, diasFestivos: 0, diasLibresSemana: 1, absentismo: 1,
    vacacionesPagadas: false, cierreVacaciones: false, diasCierreVacaciones: 0,
    nivelComplejidad: 1, ratioStaffCubiertos: 35, ratioCostesLaborales: 0,
    notas: ''
  })

  // Detalle de posiciones
  const [detalle, setDetalle] = useState([])

  // ── Carga inicial ──────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    if (!cartaId) return
    setLoading(true)
    try {
      const r = await api.get(`/cartas/staff/${cartaId}`)
      const d = r.data
      if (d.posiciones?.length) setPosiciones(d.posiciones)
      if (d.estructura) {
        const e = d.estructura
        setEstructuraId(e.id)
        setCfg({
          nPartidas: e.n_partidas || 6,
          staffPorTurno: e.staff_por_turno || 0,
          turnosPartidos: e.turnos_partidos || 0,
          kitchenPorter: e.kitchen_porter || 0,
          diasAperturaSemana: e.dias_apertura_semana || 6,
          nServiciosDia: e.n_servicios_dia || 2,
          cubiertosPrevistosDia: e.cubiertos_previstos_dia || 0,
          facturacionPrevistaDia: e.facturacion_prevista_dia || 0,
          facturacionRealDia: e.facturacion_real_dia || (d.lastRevision?.facturacion_dia_real || 0),
          diasVacaciones: e.dias_vacaciones || 30,
          diasFestivos: e.dias_festivos || 0,
          diasLibresSemana: e.dias_libres_semana || 1,
          absentismo: e.absentismo || 1,
          vacacionesPagadas: !!e.vacaciones_pagadas,
          cierreVacaciones: !!e.cierre_vacaciones,
          diasCierreVacaciones: e.dias_cierre_vacaciones || 0,
          nivelComplejidad: e.nivel_complejidad || 1,
          ratioStaffCubiertos: e.ratio_staff_cubiertos || 35,
          ratioCostesLaborales: e.ratio_costes_laborales || 0,
          notas: e.notas || ''
        })
      } else if (d.lastRevision) {
        setCfg(p => ({ ...p, facturacionRealDia: d.lastRevision.facturacion_dia_real || 0 }))
      }
      if (d.detalle?.length) {
        setDetalle(d.detalle.map(x => ({
          posicionId: x.posicion_id || '',
          posicionNombre: x.posicion_nombre || '',
          cantidad: x.cantidad || 1,
          salarioBrutoMes: x.salario_bruto_mes || 0,
          porcentajeCostesLaborales: x.porcentaje_costes_laborales || 30,
          costesLaboralesMes: x.costes_laborales_mes || 0,
          costeTotalMes: x.coste_total_mes || 0,
          horasContrato: x.horas_contrato || 40,
          nTurnosPartidos: x.n_turnos_partidos || 0,
          tipoContrato: x.tipo_contrato || 'Indefinido',
        })))
      }
    } catch (e) { toast.error('Error cargando datos de staff') }
    finally { setLoading(false) }
  }, [cartaId])

  useEffect(() => { load() }, [load])

  // Auto-aplicar nivel de complejidad desde fichas si no hay estructura guardada
  useEffect(() => {
    if (nivelSugeridoFichas && !estructuraId) {
      const compObj = COMPLEJIDAD.find(x => x.v === nivelSugeridoFichas)
      setCfg(p => ({
        ...p,
        nivelComplejidad: nivelSugeridoFichas,
        ratioStaffCubiertos: compObj ? compObj.maxCubPax : p.ratioStaffCubiertos
      }))
    }
  }, [nivelSugeridoFichas, estructuraId])

  // ── Cálculos automáticos ──────────────────────────────────────────────────
  const calcs = (() => {
    const semanas = 52.5
    // Si es temporada, calcular semanas reales de apertura
    const semanasApertura = esTemporada && diasTemporada
      ? diasTemporada / 7
      : parseInt(cfg.diasAperturaSemana) * semanas / 7

    // Días libres ajustados al período real de apertura
    const diasLibresAnio = esTemporada && diasTemporada
      ? parseFloat(cfg.diasLibresSemana) * semanasApertura
      : parseFloat(cfg.diasLibresSemana) * semanas

    // Vacaciones pagadas no cuentan como ausencias (son coste pero no reducen disponibilidad)
    const vacacionesAusencia = cfg.vacacionesPagadas ? 0 : parseInt(cfg.diasVacaciones)

    // En temporada, ausencias se calculan sobre el período de apertura
    const totalAusencias = esTemporada && diasTemporada
      ? vacacionesAusencia + parseInt(cfg.diasFestivos) + diasLibresAnio + parseFloat(cfg.absentismo)
      : vacacionesAusencia + parseInt(cfg.diasFestivos) + diasLibresAnio + parseFloat(cfg.absentismo)

    // Días laborables ajustados al período de apertura
    const diasLaborablesAnio = esTemporada && diasTemporada
      ? diasTemporada - totalAusencias
      : 365 - totalAusencias

    // Días de apertura reales
    const diasAperturaAnio = esTemporada && diasTemporada
      ? diasTemporada
      : cfg.cierreVacaciones
        ? (parseInt(cfg.diasAperturaSemana) * semanas) - parseInt(cfg.diasCierreVacaciones)
        : parseInt(cfg.diasAperturaSemana) * semanas

    // Días efectivos (días que el empleado trabaja realmente durante la apertura)
    const diasEfectivos = Math.max(0, diasLaborablesAnio)
    const ratioOnOff = diasAperturaAnio > 0 ? diasEfectivos / diasAperturaAnio : 0
    // Servicios/año ajustados al período real (temporada o año completo)
    const serviciosSemana = parseInt(cfg.diasAperturaSemana) * parseInt(cfg.nServiciosDia)
    const serviciosAnio = esTemporada && diasTemporada
      ? diasTemporada * parseInt(cfg.nServiciosDia)
      : serviciosSemana * semanas
    const cubiertosServicio = parseInt(cfg.nServiciosDia) > 0 ? parseInt(cfg.cubiertosPrevistosDia) / parseInt(cfg.nServiciosDia) : 0

    // Staff total — detectar KP por nombre de posición O por nombre libre
    const isKP = (d) => {
      const pos = posiciones.find(p => p.id == d.posicionId)
      const nombre = (pos?.name || d.posicionNombre || '').toLowerCase()
      return nombre.includes('kitchen porter') || nombre.includes('stewarding') || nombre.includes('pinche')
    }
    const staffCocina = detalle.filter(d => !isKP(d)).reduce((s, d) => s + (parseInt(d.cantidad) || 0), 0)
    const kp = detalle.filter(d => isKP(d)).reduce((s, d) => s + (parseInt(d.cantidad) || 0), 0)
    const staffTotal = detalle.reduce((s, d) => s + (parseInt(d.cantidad) || 0), 0)
    const ratioReal = staffTotal > 0 ? parseInt(cfg.cubiertosPrevistosDia) / staffTotal : 0

    // Costes laborales
    const costeTotalMes = detalle.reduce((s, d) => s + (parseFloat(d.costeTotalMes) || 0), 0)
    const costeTotalDia = diasAperturaAnio > 0 ? (costeTotalMes * 12) / diasAperturaAnio : 0
    const costeLaboralCubierto = parseInt(cfg.cubiertosPrevistosDia) > 0 ? costeTotalDia / parseInt(cfg.cubiertosPrevistosDia) : 0
    const ratioCostesLab = parseFloat(cfg.facturacionPrevistaDia) > 0 ? (costeTotalDia / parseFloat(cfg.facturacionPrevistaDia)) * 100 : 0

    // Productividad
    const prodPrevista = staffTotal > 0 ? parseFloat(cfg.facturacionPrevistaDia) / staffTotal : 0
    const prodReal = staffTotal > 0 ? parseFloat(cfg.facturacionRealDia) / staffTotal : 0
    const diffProd = prodPrevista > 0 ? ((prodReal / prodPrevista) - 1) * 100 : 0

    // Recomendación
    let recomendacion = 'MANTENER STAFF'
    let recColor = 'text-green-700 bg-green-50'
    let RecIcon = CheckCircle
    const facturacionReal = parseFloat(cfg.facturacionRealDia) || 0
    const facturacionPrevista = parseFloat(cfg.facturacionPrevistaDia) || 0
    const facturacionSuperior = facturacionReal > facturacionPrevista

    if (prodReal > 0 && prodPrevista > 0) {
      if (diffProd < -10) {
        // Productividad real muy inferior a prevista → necesitamos más staff
        recomendacion = 'AUMENTAR STAFF'; recColor = 'text-red-700 bg-red-50'; RecIcon = TrendingDown
      } else if (diffProd > 15 && !facturacionSuperior) {
        // Productividad superior pero facturación real NO supera la prevista → podría reducirse staff
        recomendacion = 'REDUCIR STAFF'; recColor = 'text-blue-700 bg-blue-50'; RecIcon = TrendingUp
      }
      // Si facturación real > prevista, el equipo trabaja más de lo esperado → MANTENER STAFF
    } else if (ratioReal > 0 && parseFloat(cfg.ratioStaffCubiertos) > 0) {
      if (ratioReal > parseFloat(cfg.ratioStaffCubiertos) * 1.15) { recomendacion = 'AUMENTAR STAFF'; recColor = 'text-red-700 bg-red-50'; RecIcon = TrendingDown }
      else if (ratioReal < parseFloat(cfg.ratioStaffCubiertos) * 0.85 && !facturacionSuperior) { recomendacion = 'REDUCIR STAFF'; recColor = 'text-blue-700 bg-blue-50'; RecIcon = TrendingUp }
    }

    // Sugerencia de staff basada en complejidad + productividad
    const complejidadObj = COMPLEJIDAD.find(c => c.v === parseInt(cfg.nivelComplejidad)) || COMPLEJIDAD[0]
    let maxCubPaxBase = complejidadObj.maxCubPax
    // Ajuste por productividad: si prod real > prevista en >10%, el ratio puede ser más generoso (+15%)
    let ajusteProd = 1
    if (prodReal > 0 && prodPrevista > 0) {
      if (diffProd > 20) ajusteProd = 1.20
      else if (diffProd > 10) ajusteProd = 1.10
      else if (diffProd < -10) ajusteProd = 0.90
    }
    const maxCubPaxAjustado = maxCubPaxBase * ajusteProd
    // El staff cubre todos los servicios del día con el mismo equipo (turno partido o jornada completa)
    // Por eso usamos cubiertos totales del día, no por servicio
    const cubiertosServicioCalc = parseInt(cfg.cubiertosPrevistosDia) || 0
    const staffSugeridoCocina = maxCubPaxAjustado > 0 ? Math.ceil(cubiertosServicioCalc / maxCubPaxAjustado) : 0
    const staffSugeridoKP = Math.max(1, Math.ceil(staffSugeridoCocina * 0.25)) // 1 KP por cada 4 cocineros aprox
    const staffSugeridoTotal = staffSugeridoCocina + staffSugeridoKP

    // Cocineros a turno partido (del detalle)
    const turnosPartidosTotal = detalle.reduce((s, d) => s + (parseInt(d.nTurnosPartidos) || 0), 0)

    return {
      totalAusencias, diasLaborablesAnio, diasAperturaAnio, diasEfectivos, diasLibresAnio,
      ratioOnOff, serviciosSemana, serviciosAnio, cubiertosServicio,
      staffCocina, kp, staffTotal, ratioReal,
      costeTotalMes, costeTotalDia, costeLaboralCubierto, ratioCostesLab,
      prodPrevista, prodReal, diffProd,
      recomendacion, recColor, RecIcon,
      maxCubPaxBase, maxCubPaxAjustado, ajusteProd, cubiertosServicioCalc,
      staffSugeridoCocina, staffSugeridoKP, staffSugeridoTotal,
      turnosPartidosTotal, complejidadObj
    }
  })()

  // ── Helpers detalle ───────────────────────────────────────────────────────
  const addPosicion = () => setDetalle(p => [...p, {
    posicionId: '', posicionNombre: '', cantidad: 1,
    salarioBrutoMes: 0, porcentajeCostesLaborales: 30,
    costesLaboralesMes: 0, costeTotalMes: 0,
    horasContrato: 40, nTurnosPartidos: 0, tipoContrato: 'Indefinido'
  }])

  const updateDetalle = (i, field, value) => {
    setDetalle(prev => {
      const next = [...prev]
      next[i] = { ...next[i], [field]: value }
      // Recalcular costes laborales y total
      if (field === 'salarioBrutoMes' || field === 'porcentajeCostesLaborales' || field === 'cantidad') {
        const sal = parseFloat(field === 'salarioBrutoMes' ? value : next[i].salarioBrutoMes) || 0
        const pct = parseFloat(field === 'porcentajeCostesLaborales' ? value : next[i].porcentajeCostesLaborales) || 0
        const cant = parseInt(field === 'cantidad' ? value : next[i].cantidad) || 1
        const costesLab = sal * (pct / 100)
        const total = (sal + costesLab) * cant
        next[i].costesLaboralesMes = parseFloat(costesLab.toFixed(2))
        next[i].costeTotalMes = parseFloat(total.toFixed(2))
      }
      return next
    })
  }

  const removePosicion = (i) => setDetalle(p => p.filter((_, idx) => idx !== i))

  // ── Guardar ───────────────────────────────────────────────────────────────
  const handleSave = async () => {
    setSaving(true)
    try {
      const r = await api.post(`/cartas/staff/${cartaId}`, {
        estructura: { ...cfg, id: estructuraId },
        detalle
      })
      setEstructuraId(r.data.estructuraId)
      toast.success('Estructura de staff guardada')
    } catch { toast.error('Error guardando staff') }
    finally { setSaving(false) }
  }

  const c = cfg
  const set = (field, val) => setCfg(p => ({ ...p, [field]: val }))

  if (loading) return <div className="flex justify-center py-12"><div className="spinner w-8 h-8" /></div>

  return (
    <div className="space-y-5">

      {/* ── Recomendación ── */}
      {calcs.staffTotal > 0 && (
        <div className={`rounded-xl p-3 flex items-center gap-3 font-bold text-sm ${calcs.recColor}`}>
          <calcs.RecIcon size={20} />
          <span>{calcs.recomendacion}</span>
          {calcs.prodReal > 0 && calcs.prodPrevista > 0 && (
            <span className="font-normal text-xs ml-auto">
              Productividad real: {fmt2(calcs.prodReal)} €/persona vs prevista: {fmt2(calcs.prodPrevista)} €/persona
              ({calcs.diffProd > 0 ? '+' : ''}{calcs.diffProd.toFixed(1)}%)
            </span>
          )}
        </div>
      )}

      {/* ── KPIs calculados ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { label: 'Servicios/año', val: Math.round(calcs.serviciosAnio), unit: '' },
          { label: 'Cubiertos/servicio', val: Math.round(calcs.cubiertosServicio), unit: '' },
          { label: 'Días efectivos/año', val: Math.round(calcs.diasEfectivos), unit: '' },
          { label: 'Ratio ON/OFF', val: (calcs.ratioOnOff * 100).toFixed(1), unit: '%' },
          { label: 'Staff cocina', val: calcs.staffCocina, unit: '' },
          { label: 'Kitchen Porter', val: calcs.kp, unit: '' },
          { label: 'Ratio cubiertos/persona', val: fmt2(calcs.ratioReal), unit: '' },
          { label: 'Coste laboral/cubierto', val: fmt2(calcs.costeLaboralCubierto), unit: '€' },
        ].map(k => (
          <div key={k.label} className="bg-symbio-beige rounded-lg p-2 text-center">
            <p className="text-gray-500 text-xs">{k.label}</p>
            <p className="font-bold text-symbio-black text-base">{k.val}{k.unit}</p>
          </div>
        ))}
      </div>

      {/* ── Configuración general ── */}
      <div className="card">
        <p className="font-semibold text-sm mb-3 flex items-center gap-2"><ChefHat size={15} className="text-symbio-red" />Configuración del servicio</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          <div><label className="label text-xs">Días apertura/semana</label>
            <input type="number" min="1" max="7" value={c.diasAperturaSemana} onChange={e=>set('diasAperturaSemana',e.target.value)} className="input-field text-sm" /></div>
          <div><label className="label text-xs">Servicios/día</label>
            <select value={c.nServiciosDia} onChange={e=>set('nServiciosDia',e.target.value)} className="input-field text-sm">
              <option value="1">1 servicio</option><option value="2">2 servicios</option>
            </select></div>
          <div><label className="label text-xs">Cubiertos previstos/día</label>
            <input type="number" value={c.cubiertosPrevistosDia} onChange={e=>set('cubiertosPrevistosDia',e.target.value)} className="input-field text-sm" /></div>
          <div><label className="label text-xs">Nº partidas cocina</label>
            <input type="number" value={c.nPartidas} onChange={e=>set('nPartidas',e.target.value)} className="input-field text-sm" /></div>
          <div>
            <label className="label text-xs">
              Complejidad carta
              {dificultadFichas && (
                <span className="ml-2 text-xs text-symbio-red font-semibold">
                  (fichas: {dificultadFichas.toFixed(1)} → nivel {nivelSugeridoFichas})
                </span>
              )}
            </label>
            <select
              value={c.nivelComplejidad}
              onChange={e => {
                const nivel = e.target.value
                const compObj = COMPLEJIDAD.find(x => x.v === parseInt(nivel))
                set('nivelComplejidad', nivel)
                if (compObj) set('ratioStaffCubiertos', compObj.maxCubPax)
              }}
              className="input-field text-sm"
            >
              {COMPLEJIDAD.map(x=><option key={x.v} value={x.v}>{x.label}</option>)}
            </select>
            {nivelSugeridoFichas && parseInt(c.nivelComplejidad) !== nivelSugeridoFichas && (
              <button
                type="button"
                onClick={() => {
                  const compObj = COMPLEJIDAD.find(x => x.v === nivelSugeridoFichas)
                  set('nivelComplejidad', nivelSugeridoFichas)
                  if (compObj) set('ratioStaffCubiertos', compObj.maxCubPax)
                }}
                className="text-xs text-symbio-red underline mt-1 block"
              >
                Usar nivel de fichas ({nivelSugeridoFichas} — {COMPLEJIDAD.find(x=>x.v===nivelSugeridoFichas)?.label})
              </button>
            )}
            <p className="text-xs text-gray-400 mt-1">{calcs.complejidadObj?.desc} · Máx. {calcs.maxCubPaxBase} cub/cocinero</p>
          </div>
          <div>
            <label className="label text-xs">Ratio objetivo cubiertos/persona</label>
            <div className="flex items-center gap-2">
              <input type="number" step="0.5" value={c.ratioStaffCubiertos} onChange={e=>set('ratioStaffCubiertos',e.target.value)} className="input-field text-sm" />
              <span className="text-xs text-gray-400 whitespace-nowrap">cub/persona</span>
            </div>
            <p className="text-xs text-gray-400 mt-1">
              Base complejidad: <strong>{calcs.maxCubPaxBase}</strong>
              {calcs.ajusteProd !== 1 && <> · Ajustado prod.: <strong className="text-green-700">{calcs.maxCubPaxAjustado.toFixed(1)}</strong></>}
            </p>
          </div>
          <div><label className="label text-xs">Cocineros a turno partido</label>
            <input type="number" min="0" value={c.turnosPartidos} onChange={e=>set('turnosPartidos',e.target.value)} className="input-field text-sm" />
            <p className="text-xs text-gray-400 mt-1">Nº de personas con jornada partida</p>
          </div>
          <div><label className="label text-xs">Kitchen Porter necesarios</label>
            <input type="number" min="0" value={c.kitchenPorter} onChange={e=>set('kitchenPorter',e.target.value)} className="input-field text-sm" />
            <p className="text-xs text-gray-400 mt-1">Sugerido: {calcs.staffSugeridoKP} (≈1 por cada 4 cocineros)</p>
          </div>
          <div><label className="label text-xs">Facturación prevista/día (€)</label>
            <input type="number" step="0.01" value={c.facturacionPrevistaDia} onChange={e=>set('facturacionPrevistaDia',e.target.value)} className="input-field text-sm" /></div>
          <div><label className="label text-xs">Facturación real/día (€) <span className="text-gray-400">(de revisión)</span></label>
            <input type="number" step="0.01" value={c.facturacionRealDia} onChange={e=>set('facturacionRealDia',e.target.value)} className="input-field text-sm" /></div>
        </div>
      </div>

      {/* ── Parámetros laborales ── */}
      <div className="card">
        <p className="font-semibold text-sm mb-3 flex items-center gap-2"><Users size={15} className="text-symbio-red" />Parámetros laborales</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          <div><label className="label text-xs">Días vacaciones/año</label>
            <input type="number" value={c.diasVacaciones} onChange={e=>set('diasVacaciones',e.target.value)} className="input-field text-sm" /></div>
          <div><label className="label text-xs">Días festivos/año</label>
            <input type="number" value={c.diasFestivos} onChange={e=>set('diasFestivos',e.target.value)} className="input-field text-sm" /></div>
          <div><label className="label text-xs">Días libres/semana</label>
            <input type="number" step="0.5" min="0" max="3" value={c.diasLibresSemana} onChange={e=>set('diasLibresSemana',e.target.value)} className="input-field text-sm" /></div>
          <div><label className="label text-xs">Absentismo (días/empleado/año)</label>
            <input type="number" step="0.5" value={c.absentismo} onChange={e=>set('absentismo',e.target.value)} className="input-field text-sm" /></div>
          <div className="col-span-2 sm:col-span-1">
            <label className="label text-xs">Vacaciones</label>
            <div className="flex items-center gap-3 mt-2">
              <input type="checkbox" checked={c.vacacionesPagadas} onChange={e=>set('vacacionesPagadas',e.target.checked)} className="w-4 h-4 accent-symbio-red" />
              <span className="text-sm text-gray-600">Vacaciones pagadas</span>
            </div>
            {c.vacacionesPagadas && <p className="text-xs text-amber-600 mt-1">⚠ No cuentan como ausencias pero sí como coste</p>}
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="label text-xs">Cierre por vacaciones</label>
            <div className="flex items-center gap-3 mt-2">
              <input type="checkbox" checked={c.cierreVacaciones} onChange={e=>set('cierreVacaciones',e.target.checked)} className="w-4 h-4 accent-symbio-red" />
              <span className="text-sm text-gray-600">Sí, cierra</span>
            </div>
          </div>
          {c.cierreVacaciones && (
            <div>
              <label className="label text-xs">Días de cierre/año</label>
              <input type="number" value={c.diasCierreVacaciones} onChange={e=>set('diasCierreVacaciones',e.target.value)} className="input-field text-sm" />
              {diasTemporada && (
                <button type="button" onClick={() => set('diasCierreVacaciones', 365 - diasTemporada)} className="text-xs text-symbio-red underline mt-1 block">
                  Usar temporada del restaurante ({diasTemporada} días abierto → {365 - diasTemporada} días cierre)
                </button>
              )}
            </div>
          )}
          {esTemporada && fechaApertura && fechaCierre && (
            <div className="col-span-2 sm:col-span-4 bg-amber-50 border border-amber-200 rounded-lg p-2 text-xs text-amber-800">
              <strong>🗓 Restaurante de temporada:</strong> {new Date(fechaApertura).toLocaleDateString('es-ES')} → {new Date(fechaCierre).toLocaleDateString('es-ES')} · <strong>{diasTemporada} días abierto</strong>
            </div>
          )}
        </div>
        {/* Resumen ausencias */}
        <div className="mt-3 bg-symbio-beige rounded-lg p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-center">
          <div>
            <p className="text-gray-500">Días libres/período</p>
            <p className="font-bold">{calcs.diasLibresAnio.toFixed(1)}</p>
            {esTemporada && diasTemporada && <p className="text-amber-600 text-xs">ajustado a temporada</p>}
          </div>
          <div>
            <p className="text-gray-500">Total ausencias/período</p>
            <p className="font-bold text-red-600">{calcs.totalAusencias.toFixed(1)}</p>
            {c.vacacionesPagadas && <p className="text-amber-600 text-xs">(+{c.diasVacaciones}d vacac. pagadas)</p>}
          </div>
          <div>
            <p className="text-gray-500">Días laborables/período</p>
            <p className="font-bold">{calcs.diasLaborablesAnio.toFixed(1)}</p>
            {esTemporada && diasTemporada && <p className="text-amber-600 text-xs">sobre {diasTemporada}d temporada</p>}
          </div>
          <div>
            <p className="text-gray-500">Días apertura/año</p>
            <p className={`font-bold ${esTemporada && diasTemporada ? 'text-amber-700' : ''}`}>{calcs.diasAperturaAnio.toFixed(1)}</p>
            {esTemporada && diasTemporada && <p className="text-amber-600 text-xs">📅 desde temporada</p>}
          </div>
        </div>
      </div>

      {/* ── Sugerencia de staff ── */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <p className="font-bold text-sm text-blue-800 mb-3 flex items-center gap-2">
          <Users size={15} />💡 Sugerencia de staff según complejidad y productividad
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
          <div className="bg-white rounded-lg p-3 text-center border border-blue-100">
            <p className="text-xs text-gray-500">Complejidad carta</p>
            <p className="font-bold text-blue-800 text-lg">{calcs.complejidadObj?.v}/5</p>
            <p className="text-xs text-gray-400">{calcs.complejidadObj?.desc}</p>
          </div>
          <div className="bg-white rounded-lg p-3 text-center border border-blue-100">
            <p className="text-xs text-gray-500">Máx. cub/cocinero/servicio</p>
            <p className="font-bold text-blue-800 text-lg">{calcs.maxCubPaxAjustado.toFixed(0)}</p>
            <p className="text-xs text-gray-400">base: {calcs.maxCubPaxBase} {calcs.ajusteProd !== 1 ? `× ${calcs.ajusteProd.toFixed(2)} (prod.)` : ''}</p>
          </div>
          <div className="bg-white rounded-lg p-3 text-center border border-blue-100">
            <p className="text-xs text-gray-500">Cocineros sugeridos</p>
            <p className="font-bold text-green-700 text-lg">{calcs.staffSugeridoCocina}</p>
            <p className="text-xs text-gray-400">{Math.round(calcs.cubiertosServicioCalc)} cub/día ÷ {calcs.maxCubPaxAjustado.toFixed(0)}</p>
          </div>
          <div className="bg-white rounded-lg p-3 text-center border border-blue-100">
            <p className="text-xs text-gray-500">Kitchen Porter sugeridos</p>
            <p className="font-bold text-orange-700 text-lg">{calcs.staffSugeridoKP}</p>
            <p className="text-xs text-gray-400">≈1 por cada 4 cocineros</p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <div className={`flex-1 rounded-lg p-2 text-center ${calcs.staffCocina === calcs.staffSugeridoCocina ? 'bg-green-100 text-green-800' : calcs.staffCocina < calcs.staffSugeridoCocina ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'}`}>
            <strong>Staff actual: {calcs.staffCocina} cocineros + {calcs.kp} KP</strong>
            {calcs.staffCocina > 0 && (
              <span className="ml-2">
                {calcs.staffCocina === calcs.staffSugeridoCocina ? '✓ Correcto' : calcs.staffCocina < calcs.staffSugeridoCocina ? `⚠ Faltan ${calcs.staffSugeridoCocina - calcs.staffCocina} cocineros` : `ℹ ${calcs.staffCocina - calcs.staffSugeridoCocina} cocineros por encima`}
              </span>
            )}
          </div>
          {calcs.turnosPartidosTotal > 0 && (
            <div className="bg-purple-100 text-purple-800 rounded-lg p-2 text-center">
              <strong>{calcs.turnosPartidosTotal} personas</strong> a turno partido
            </div>
          )}
        </div>
        {calcs.ajusteProd !== 1 && (
          <p className="text-xs text-blue-600 mt-2">
            ℹ El ratio máximo de cubiertos/cocinero se ha ajustado {calcs.ajusteProd > 1 ? 'al alza' : 'a la baja'} un {Math.abs((calcs.ajusteProd - 1) * 100).toFixed(0)}% por la productividad {calcs.ajusteProd > 1 ? 'superior' : 'inferior'} a la prevista.
          </p>
        )}
      </div>

      {/* ── Detalle de posiciones ── */}
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <p className="font-semibold text-sm flex items-center gap-2"><ChefHat size={15} className="text-symbio-red" />Estructura de personal</p>
          <button type="button" onClick={addPosicion} className="btn-outline btn-sm text-xs flex items-center gap-1"><Plus size={13}/>Añadir posición</button>
        </div>
        {detalle.length === 0 ? (
          <div className="text-center py-6 text-gray-400 border-2 border-dashed rounded-xl text-sm">Sin posiciones. Añade el personal de cocina.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table text-xs">
              <thead>
                <tr>
                  <th className="text-left">Posición</th>
                  <th className="text-center w-16">Cant.</th>
                  <th className="text-right w-28">Salario bruto/mes</th>
                  <th className="text-center w-16">% C.L.</th>
                  <th className="text-right w-28">Subtotal/mes</th>
                  <th className="w-8"></th>
                </tr>
              </thead>
              <tbody>
                {detalle.map((d, i) => (
                  <tr key={i}>
                    <td>
                      <select value={d.posicionId} onChange={e=>updateDetalle(i,'posicionId',e.target.value)} className="input-field text-xs py-1 px-2">
                        <option value="">— Seleccionar —</option>
                        {posiciones.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    </td>
                    <td><input type="number" min="1" value={d.cantidad} onChange={e=>updateDetalle(i,'cantidad',e.target.value)} className="input-field text-xs py-1 px-2 w-16 text-center" /></td>
                    <td><input type="number" step="0.01" value={d.salarioBrutoMes} onChange={e=>updateDetalle(i,'salarioBrutoMes',e.target.value)} className="input-field text-xs py-1 px-2 w-24 text-right" /></td>
                    <td><input type="number" step="0.1" min="0" max="100" value={d.porcentajeCostesLaborales} onChange={e=>updateDetalle(i,'porcentajeCostesLaborales',e.target.value)} className="input-field text-xs py-1 px-2 w-16 text-center" /></td>
                    <td className="text-right font-semibold text-symbio-black pr-2">{fmt2(d.costeTotalMes)} €</td>
                    <td><button type="button" onClick={()=>setDetalle(prev=>prev.filter((_,j)=>j!==i))} className="text-red-400 hover:text-red-600 p-1">✕</button></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-gray-200 bg-gray-50">
                  <td colSpan={4} className="text-right font-bold text-xs pr-2 py-2">TOTAL/MES</td>
                  <td className="text-right font-bold text-symbio-red pr-2">{fmt2(calcs.costeTotalMes)} €</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        {/* Resumen costes */}
        {calcs.costeTotalMes > 0 && (
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-center">
            <div className="bg-red-50 rounded-lg p-2"><p className="text-gray-500">Coste total/mes</p><p className="font-bold text-symbio-red">{fmt2(calcs.costeTotalMes)} €</p></div>
            <div className="bg-orange-50 rounded-lg p-2"><p className="text-gray-500">Coste total/año</p><p className="font-bold text-orange-700">{fmt2(calcs.costeTotalMes*12)} €</p></div>
            <div className="bg-yellow-50 rounded-lg p-2"><p className="text-gray-500">Coste laboral/día</p><p className="font-bold text-yellow-700">{fmt2(calcs.costeTotalDia)} €</p></div>
            <div className="bg-blue-50 rounded-lg p-2"><p className="text-gray-500">% s/facturación prevista</p><p className="font-bold text-blue-700">{fmt2(calcs.ratioCostesLab)}%</p></div>
          </div>
        )}
      </div>

      {/* ── Productividad ── */}
      <div className="card">
        <p className="font-semibold text-sm mb-3 flex items-center gap-2"><TrendingUp size={15} className="text-symbio-red" />Productividad por empleado</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="bg-symbio-beige rounded-lg p-3 text-center">
            <p className="text-xs text-gray-500 mb-1">Productividad prevista</p>
            <p className="text-xl font-bold text-symbio-black">{fmt2(calcs.prodPrevista)} €</p>
            <p className="text-xs text-gray-400">por persona/día</p>
          </div>
          <div className={`rounded-lg p-3 text-center ${calcs.prodReal > 0 ? (calcs.diffProd >= 0 ? 'bg-green-50' : 'bg-red-50') : 'bg-symbio-beige'}`}>
            <p className="text-xs text-gray-500 mb-1">Productividad real</p>
            <p className={`text-xl font-bold ${calcs.prodReal > 0 ? (calcs.diffProd >= 0 ? 'text-green-700' : 'text-red-600') : 'text-gray-400'}`}>
              {calcs.prodReal > 0 ? `${fmt2(calcs.prodReal)} €` : '—'}
            </p>
            <p className="text-xs text-gray-400">por persona/día</p>
          </div>
          <div className={`rounded-lg p-3 text-center ${calcs.diffProd > 0 ? 'bg-green-50' : calcs.diffProd < 0 ? 'bg-red-50' : 'bg-symbio-beige'}`}>
            <p className="text-xs text-gray-500 mb-1">Desviación</p>
            <p className={`text-xl font-bold flex items-center justify-center gap-1 ${calcs.diffProd > 0 ? 'text-green-700' : calcs.diffProd < 0 ? 'text-red-600' : 'text-gray-400'}`}>
              {calcs.prodReal > 0 ? (
                <>{calcs.diffProd > 0 ? <TrendingUp size={18}/> : calcs.diffProd < 0 ? <TrendingDown size={18}/> : <Minus size={18}/>}
                {calcs.diffProd > 0 ? '+' : ''}{calcs.diffProd.toFixed(1)}%</>
              ) : '—'}
            </p>
            <p className="text-xs text-gray-400">vs previsto</p>
          </div>
        </div>
      </div>

      {/* ── Notas ── */}
      <div>
        <label className="label text-xs">Notas del asesor</label>
        <textarea value={c.notas} onChange={e=>set('notas',e.target.value)} rows={3} className="input-field text-sm" placeholder="Observaciones, recomendaciones específicas..." />
      </div>

      {/* ── Acciones ── */}
      <div className="flex gap-3 pt-4 border-t flex-wrap">
        <button type="button" onClick={load} className="btn-secondary btn-sm flex items-center gap-1"><RefreshCw size={13}/>Recargar</button>
        {estructuraId && (
          <button type="button" onClick={async () => {
            const { default: useAuthStore } = await import('../../hooks/useAuthStore')
            const token = localStorage.getItem('accessToken')
            window.open(`/api/cartas/staff-pdf/${cartaId}?token=${token}`, '_blank')
          }} className="btn-outline btn-sm flex items-center gap-1 text-xs"><FileText size={13}/>PDF Informe Staff</button>
        )}
        <button type="button" onClick={handleSave} disabled={saving} className="btn-primary flex-1 flex items-center justify-center gap-2">
          {saving ? <div className="spinner w-4 h-4"/> : <Save size={14}/>}
          Guardar estructura de staff
        </button>
      </div>
    </div>
  )
}
