import { Scan, Lock } from 'lucide-react'

export default function AlbaranPage() {
  return (
    <div className="max-w-2xl mx-auto mt-16 text-center">
      <div className="card p-10">
        <div className="w-20 h-20 bg-symbio-beige rounded-full flex items-center justify-center mx-auto mb-6">
          <Scan size={36} className="text-symbio-red" />
        </div>
        <h2 className="text-2xl font-bold text-symbio-black mb-3">Lector de Albaranes</h2>
        <div className="inline-block bg-amber-100 text-amber-800 text-xs font-bold px-3 py-1 rounded-full mb-4">🔌 PRÓXIMAMENTE</div>
        <p className="text-gray-500 mb-6">El lector de albaranes con IA permitirá escanear facturas y albaranes de proveedores para actualizar automáticamente los precios de tus ingredientes.</p>
        <div className="bg-symbio-beige rounded-xl p-4 mb-6 text-sm text-left space-y-2">
          <p className="font-semibold text-symbio-black mb-2">Incluirá:</p>
          {[
            'Escaneo de albaranes con foto o PDF',
            'Extracción automática de productos y precios con IA (Mindee)',
            'Actualización automática de precios en tus ingredientes',
            'Recalculación en cascada de escandallos y fichas técnicas',
            'Historial de precios por proveedor',
          ].map(f => (
            <div key={f} className="flex items-center gap-2 text-gray-600">
              <div className="w-1.5 h-1.5 rounded-full bg-symbio-red flex-shrink-0" />{f}
            </div>
          ))}
        </div>
        <div className="flex items-center justify-center gap-2 text-gray-400 text-xs">
          <Lock size={12} />
          <span>Disponible para planes Symbio One y Symbio Enterprise · En desarrollo</span>
        </div>
      </div>
    </div>
  )
}
