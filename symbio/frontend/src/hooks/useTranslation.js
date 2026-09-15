import { create } from 'zustand'

const translations = {
  es: {
    // Nav
    dashboard: 'Inicio', products: 'Productos', suppliers: 'Proveedores',
    baseRecipes: 'Recetas Base', fichas: 'Fichas Técnicas', calculadora: 'Calculadora',
    cartas: 'Cartas', restaurants: 'Restaurantes', clients: 'Clientes',
    profile: 'Mi Perfil', logout: 'Cerrar sesión',
    // Common
    save: 'Guardar', cancel: 'Cancelar', delete: 'Eliminar', edit: 'Editar',
    create: 'Crear', search: 'Buscar', loading: 'Cargando...', close: 'Cerrar',
    yes: 'Sí', no: 'No', name: 'Nombre', notes: 'Notas', actions: 'Acciones',
    total: 'Total', export: 'Exportar', import: 'Importar', download: 'Descargar',
    // Products
    product: 'Producto', unit: 'Unidad', price: 'Precio', cost: 'Coste',
    supplier: 'Proveedor', family: 'Familia', allergens: 'Alérgenos',
    purchaseCost: 'Coste compra', unitCost: 'Coste/ud', realUnitCost: 'Coste real/ud',
    wastePercent: 'Merma %', vatRate: 'IVA %', conservation: 'Conservación',
    // Recipes
    recipe: 'Receta', ingredients: 'Ingredientes', elaboration: 'Elaboración',
    portions: 'Raciones', yieldQty: 'Cantidad neta', yieldUnit: 'Unidad',
    totalCost: 'Coste total', costPerUnit: 'Coste/ud', appcc: 'APPCC',
    subrecipes: 'Subrecetas', miseEnPlace: 'Mise en Place',
    // Fichas
    pvp: 'PVP', pvpWithVat: 'PVP+IVA', foodCost: 'Food Cost',
    ratioFoodCost: 'Ratio food cost', nonFoodCost: 'Coste non-food',
    // Staff
    staff: 'Staff', staffCocina: 'Staff Cocina', position: 'Posición',
    quantity: 'Cantidad', grossSalary: 'Salario bruto', laborCosts: 'Costes laborales',
    totalCostMonth: 'Coste total/mes', hoursContract: 'Horas contrato',
    contractType: 'Tipo contrato', productivity: 'Productividad',
    recommendation: 'Recomendación', increaseStaff: 'AUMENTAR STAFF',
    maintainStaff: 'MANTENER STAFF', reduceStaff: 'REDUCIR STAFF',
    // Cartas
    carta: 'Carta', season: 'Temporada', year: 'Año', restaurant: 'Restaurante',
    composition: 'Composición', analysis: 'Análisis', revision: 'Revisión',
    checklist: 'Checklist', ingredientsList: 'Ingredientes',
    // Dates
    startDate: 'Fecha inicio', endDate: 'Fecha fin', revisionDate: 'Fecha revisión',
    periodDays: 'Días del período',
    // Messages
    savedOk: 'Guardado correctamente', errorSaving: 'Error al guardar',
    deletedOk: 'Eliminado correctamente', createdOk: 'Creado correctamente',
    confirmDelete: '¿Confirmar eliminación?',
    users: 'Usuarios', devices: 'Dispositivos', myLicense: 'Mi Licencia',
    logout: 'Cerrar sesión', scannerLabel: 'Lector Albaranes 🔜',
  },
  en: {
    // Nav
    dashboard: 'Home', products: 'Products', suppliers: 'Suppliers',
    baseRecipes: 'Base Recipes', fichas: 'Technical Sheets', calculadora: 'Calculator',
    cartas: 'Menus', restaurants: 'Restaurants', clients: 'Clients',
    profile: 'My Profile', logout: 'Log out',
    // Common
    save: 'Save', cancel: 'Cancel', delete: 'Delete', edit: 'Edit',
    create: 'Create', search: 'Search', loading: 'Loading...', close: 'Close',
    yes: 'Yes', no: 'No', name: 'Name', notes: 'Notes', actions: 'Actions',
    total: 'Total', export: 'Export', import: 'Import', download: 'Download',
    // Products
    product: 'Product', unit: 'Unit', price: 'Price', cost: 'Cost',
    supplier: 'Supplier', family: 'Family', allergens: 'Allergens',
    purchaseCost: 'Purchase cost', unitCost: 'Cost/unit', realUnitCost: 'Real cost/unit',
    wastePercent: 'Waste %', vatRate: 'VAT %', conservation: 'Storage',
    // Recipes
    recipe: 'Recipe', ingredients: 'Ingredients', elaboration: 'Method',
    portions: 'Portions', yieldQty: 'Net quantity', yieldUnit: 'Unit',
    totalCost: 'Total cost', costPerUnit: 'Cost/unit', appcc: 'HACCP',
    subrecipes: 'Sub-recipes', miseEnPlace: 'Mise en Place',
    // Fichas
    pvp: 'Selling price', pvpWithVat: 'Price incl. VAT', foodCost: 'Food Cost',
    ratioFoodCost: 'Food cost ratio', nonFoodCost: 'Non-food cost',
    // Staff
    staff: 'Staff', staffCocina: 'Kitchen Staff', position: 'Position',
    quantity: 'Quantity', grossSalary: 'Gross salary', laborCosts: 'Labour costs',
    totalCostMonth: 'Total cost/month', hoursContract: 'Contract hours',
    contractType: 'Contract type', productivity: 'Productivity',
    recommendation: 'Recommendation', increaseStaff: 'INCREASE STAFF',
    maintainStaff: 'MAINTAIN STAFF', reduceStaff: 'REDUCE STAFF',
    // Cartas
    carta: 'Menu', season: 'Season', year: 'Year', restaurant: 'Restaurant',
    composition: 'Composition', analysis: 'Analysis', revision: 'Review',
    checklist: 'Checklist', ingredientsList: 'Ingredients',
    // Dates
    startDate: 'Start date', endDate: 'End date', revisionDate: 'Review date',
    periodDays: 'Period days',
    // Messages
    savedOk: 'Saved successfully', errorSaving: 'Error saving',
    deletedOk: 'Deleted successfully', createdOk: 'Created successfully',
    confirmDelete: 'Confirm deletion?',
    users: 'Users', devices: 'Devices', myLicense: 'My License',
    logout: 'Log out', scannerLabel: 'Invoice Scanner 🔜',
  }
}

const useLangStore = create((set, get) => ({
  lang: localStorage.getItem('symbio_lang') || 'es',
  setLang: (lang) => {
    localStorage.setItem('symbio_lang', lang)
    set({ lang })
  },
  t: (key) => {
    const { lang } = get()
    return translations[lang]?.[key] || translations['es']?.[key] || key
  }
}))

export default useLangStore
