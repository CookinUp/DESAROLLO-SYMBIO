<?php
require_once __DIR__.'/../lib/SimpleXLSX.php';

class RecipeParser {

    private static $UNITS = ['kg','g','gr','mg','lt','l','ml','cl','dl','ud','uds','unidad','unidades','pz','pza','pieza','piezas','lata','bote','sobre','bolsa','manojo','ramo','diente','dientes','hoja','hojas','rama','ramas','cucharada','cucharadita','taza','vaso','copa','botella','brik','paquete','bandeja','filete','filetes','rodaja','rodajas','loncha','lonchas','rebanada','rebanadas'];

    // Detectar si una línea es un ingrediente
    private static function isIngredientLine(string $line): ?array {
        $line = trim($line);
        if (strlen($line) < 3) return null;
        // Patrón Symbio Desktop: "0,500 KG TOMATES CHERRY"
        if (preg_match('/^(\d+[.,]\d+|\d+)\s*(kg|g|gr|lt|l|ml|cl|dl|ud|uds|pz|pza|cucharada|cucharadita|taza|vaso|copa|botella|lata|bote|sobre|bolsa|manojo|ramo|diente|hoja|rama|rebanada|loncha|rodaja|filete|bandeja|paquete|brik)\s+(.+)$/iu', $line, $m)) {
            return ['name' => trim($m[3]), 'quantity' => (float)str_replace(',','.',$m[1]), 'unit' => strtolower($m[2]), 'waste' => 0];
        }
        // Patrón: número + nombre + unidad
        if (preg_match('/^(\d+[.,]?\d*)\s+(.+?)\s+(kg|g|gr|lt|l|ml|cl|ud|uds|pz|pza)$/iu', $line, $m)) {
            return ['name' => trim($m[2]), 'quantity' => (float)str_replace(',','.',$m[1]), 'unit' => strtolower($m[3]), 'waste' => 0];
        }
        // Patrón con "de": "250 gr de mantequilla"
        if (preg_match('/^(\d+[.,]\d+)\s*(kg|g|gr|lt|l|ml|cl|ud|uds)\s+(?:de\s+)?(.+)$/iu', $line, $m)) {
            return ['name' => trim($m[3]), 'quantity' => (float)str_replace(',','.',$m[1]), 'unit' => strtolower($m[2]), 'waste' => 0];
        }
        return null;
    }

    // ============================================================
    // PARSER ESPECÍFICO PARA PDFs DE SYMBIO DESKTOP
    // Formato: RECETAS BASE / REFERENCIA XXX / NOMBRE / FAMILIA / PARTIDA / INGREDIENTES / ELABORACIÓN
    // ============================================================
    private static function parseSymbioDesktopPDF(string $text): array {
        $recipes = [];
        // Dividir por bloques de receta usando REFERENCIA como separador
        $blocks = preg_split('/(?=REFERENCIA\s+\d+)/u', $text);
        
        foreach ($blocks as $block) {
            $block = trim($block);
            if (empty($block) || !preg_match('/REFERENCIA\s+\d+/u', $block)) continue;
            
            $lines = preg_split('/\r?\n/', $block);
            $recipe = [
                'name' => '', 'family' => '', 'partida' => '',
                'elaboration' => '', 'notes' => '',
                'net_quantity' => 0, 'net_unit' => 'kg',
                'waste_percent' => 0, 'ingredients' => [],
            ];
            
            $inIngredients = false;
            $inElaboration = false;
            $inNotes = false;
            $elaborationLines = [];
            $notesLines = [];
            $nameFound = false;
            
            foreach ($lines as $line) {
                $trimmed = trim($line);
                if (empty($trimmed)) continue;
                
                // Saltar cabeceras genéricas
                if (preg_match('/^(RECETAS BASE|FICHA SEGURIDAD|APPCC|NON FOOD ITEMS|INFORMACI[ÓO]N SOBRE|CONTIENE:|SULFITOS|CRUSTÁCEOS|GLUTEN|LÁCTEOS|HUEVOS|PESCADOS|CACAHUETES|SOJA|FRUTOS|MOSTAZA|SÉSAMO|APIO|MOLUSCOS|ALTRAMUCES|Página \d+|\*Cereales|\*\* Frutos)/ui', $trimmed)) continue;
                
                // Referencia (saltar)
                if (preg_match('/^REFERENCIA\s+\d+$/u', $trimmed)) continue;
                
                // Línea con INGREDIENTES y ELABORACIÓN en la misma línea (formato 2 columnas)
                // "INGREDIENTES                    ELABORACIÓN"
                if (preg_match('/^INGREDIENTES\s+ELABORACI[ÓO]N/ui', $trimmed)) {
                    $inIngredients = true;
                    $inElaboration = false;
                    continue;
                }
                
                // Sección ingredientes sola
                if (preg_match('/^INGREDIENTES\s*:?\s*$/ui', $trimmed)) {
                    $inIngredients = true;
                    $inElaboration = false;
                    $inNotes = false;
                    continue;
                }
                
                // Sección elaboración sola
                if (preg_match('/^ELABORACI[ÓO]N\s*:?\s*$/ui', $trimmed)) {
                    $inIngredients = false;
                    $inElaboration = true;
                    $inNotes = false;
                    continue;
                }
                
                // Notas de conservación
                if (preg_match('/^NOTAS DE CONSERVACI[ÓO]N\s*:?\s*$/ui', $trimmed)) {
                    $inIngredients = false;
                    $inElaboration = false;
                    $inNotes = true;
                    continue;
                }
                
                // Fin de elaboración
                if ($inElaboration && preg_match('/^(ENVASADO|CONSERVACI[ÓO]N|INFORMACI[ÓO]N|NON FOOD|CANTIDAD OBTENIDA)/ui', $trimmed)) {
                    $inElaboration = false;
                    $inNotes = true;
                }
                
                // Familia y Partida (pueden estar en la misma línea)
                // "FAMILIA COCINA                    PARTIDA PRODUCCIONES    CONSERVACIÓN FRESCO"
                if (preg_match('/FAMILIA\s+([A-ZÁÉÍÓÚÑÜ][^\t]+?)(?:\s{3,}|$)/ui', $line, $m)) {
                    $recipe['family'] = trim($m[1]);
                }
                if (preg_match('/PARTIDA\s+([A-ZÁÉÍÓÚÑÜ][^\t]+?)(?:\s{3,}|$)/ui', $line, $m)) {
                    $recipe['partida'] = trim($m[1]);
                }
                if (!empty($recipe['family']) || !empty($recipe['partida'])) continue;
                
                // Cantidad obtenida
                if (preg_match('/CANTIDAD OBTENIDA\s+([\d,\.]+)\s*(KG|LT|G|ML|UD|UDS|L)/ui', $line, $m)) {
                    $recipe['net_quantity'] = (float)str_replace(',','.',$m[1]);
                    $recipe['net_unit'] = strtolower($m[2]);
                    continue;
                }
                if (preg_match('/^CANTIDAD OBTENIDA$/ui', $trimmed)) continue;
                
                // Nombre de receta: primera línea en mayúsculas que no sea cabecera
                // Limpiar "ADMINISTRADOR" del final si aparece
                if (!$nameFound) {
                    $candidate = preg_replace('/\s+ADMINISTRADOR\s*$/ui', '', $trimmed);
                    $candidate = trim($candidate);
                    if (strtoupper($candidate) === $candidate && strlen($candidate) > 5 && strlen($candidate) < 150
                        && !preg_match('/^(FAMILIA|PARTIDA|CONSERVACI[ÓO]N|TIEMPO|INGREDIENTES|ELABORACI[ÓO]N|CANTIDAD|NOTAS|ENVASADO|INFORMACI[ÓO]N|ADMINISTRADOR|TIEMPO DE)/ui', $candidate)) {
                        $recipe['name'] = $candidate;
                        $nameFound = true;
                        continue;
                    }
                }
                
                // Línea de ingredientes en formato 2 columnas:
                // "0,500 KG TOMATES CHERRY                    PASO 1, PREPARACIÓN..."
                if ($inIngredients) {
                    // Separar ingrediente (izquierda) de elaboración (derecha) por 3+ espacios
                    $parts = preg_split('/\s{3,}/', $line, 2);
                    $ingPart = trim($parts[0]);
                    $elabPart = isset($parts[1]) ? trim($parts[1]) : '';
                    
                    // Si la parte izquierda está vacía pero hay texto a la derecha,
                    // es una línea de continuación de elaboración
                    if (empty($ingPart) && !empty($elabPart)) {
                        $elaborationLines[] = $elabPart;
                        continue;
                    }
                    
                    // Parsear ingrediente (solo la parte izquierda, sin la elaboración)
                    $ing = self::isIngredientLine($ingPart);
                    if ($ing) {
                        $recipe['ingredients'][] = $ing;
                    }
                    
                    // Guardar elaboración de la columna derecha
                    if (!empty($elabPart)) {
                        $elaborationLines[] = $elabPart;
                    }
                } elseif ($inElaboration) {
                    $elaborationLines[] = $trimmed;
                } elseif ($inNotes) {
                    $notesLines[] = $trimmed;
                }
            }
            
            $recipe['elaboration'] = implode("\n", array_filter($elaborationLines));
            $recipe['notes'] = implode("\n", array_filter($notesLines));
            
            if (!empty($recipe['name']) && !empty($recipe['ingredients'])) {
                $recipes[] = $recipe;
            }
        }
        
        return $recipes;
    }

    private static function parseWordRecipeBook(string $text): array {
        $recipes = [];
        $lines = array_values(array_filter(array_map('trim', preg_split('/\r?\n/', $text)), fn($l) => $l !== ''));
        
        // Detectar inicios de receta: línea en MAYÚSCULAS larga, no sección ni ingrediente
        $recipeStarts = [];
        foreach ($lines as $i => $line) {
            if (strtoupper($line) === $line &&
                strlen($line) > 15 &&
                !str_starts_with($line, '*') &&
                !str_starts_with($line, '-') &&
                !preg_match('/^(ELABORACION|PREPARACION|PASE|INGREDIENTES|OTROS|PARA LA|PARA EL|NOTA)/ui', $line)) {
                $recipeStarts[] = $i;
            }
        }
        
        if (empty($recipeStarts)) return [];
        
        // Mapa de unidades
        $unitMap = [
            'GR' => 'g', 'GRS' => 'g', 'KG' => 'kg', 'KGS' => 'kg', 'K' => 'kg',
            'L' => 'lt', 'LT' => 'lt', 'ML' => 'ml', 'CL' => 'cl', 'DL' => 'dl',
            'UDS' => 'ud', 'UD' => 'ud',
        ];
        
        foreach ($recipeStarts as $ri => $start) {
            $end = isset($recipeStarts[$ri+1]) ? $recipeStarts[$ri+1] : count($lines);
            $block = array_slice($lines, $start, $end - $start);
            
            $recipeName = $block[0];
            $portions = 10;
            $currentSection = null;
            $mainIngredients = [];
            // Subrecetas: cada ELABORACION DE... genera una receta base independiente
            $subRecipes = []; // ['name' => ..., 'ingredients' => [...]]
            $currentSubIngredients = [];
            
            // Extraer porciones
            foreach (array_slice($block, 0, 5) as $l) {
                if (preg_match('/(\d+)\s+RACIONES/ui', $l, $m)) {
                    $portions = (int)$m[1];
                    break;
                }
            }
            
            $elaborationLines = [];
            $inElaboration = false;
            
            foreach (array_slice($block, 1) as $line) {
                // Detectar inicio de elaboración (PREPARACION, PASE Y EMPLATADO, etc.)
                if (preg_match('/^(PREPARACION|PASE Y EMPLATADO|ELABORACION FINAL|MONTAJE|ACABADO)\b/ui', $line)) {
                    // Guardar subreceta actual si tiene ingredientes
                    if ($currentSection && !empty($currentSubIngredients)) {
                        $subRecipes[] = ['name' => $currentSection, 'ingredients' => $currentSubIngredients];
                        $currentSubIngredients = [];
                        $currentSection = null;
                    }
                    $inElaboration = true;
                    continue;
                }
                
                // Si estamos en elaboración, capturar líneas
                if ($inElaboration) {
                    if (!empty(trim($line))) {
                        $elaborationLines[] = trim($line);
                    }
                    continue;
                }
                
                // Detectar sección de subreceta (ELABORACION DE...)
                if (preg_match('/^ELABORACION\s+DE[L\s]/ui', $line)) {
                    // Guardar subreceta anterior
                    if ($currentSection && !empty($currentSubIngredients)) {
                        $subRecipes[] = ['name' => $currentSection, 'ingredients' => $currentSubIngredients];
                        $currentSubIngredients = [];
                    }
                    // Extraer nombre de la subreceta: "ELABORACION DEL ESCABECHE" -> "ESCABECHE"
                    $subName = preg_replace('/^ELABORACION\s+DE[L\s]+/ui', '', $line);
                    $currentSection = trim($subName);
                    continue;
                }
                
                // Parsear ingrediente
                $ing = null;
                if (preg_match('/^\*\s*(\d+[.,]?\d*)\s*(GR\.|GRS\.|KG\.|KGS\.|L\.|LT\.|ML\.|CL\.|UDS?\.|K\.)\s*(?:DE\s+)?(.+)$/ui', $line, $m)) {
                    $qty = (float)str_replace(',', '.', $m[1]);
                    $unitRaw = strtoupper(rtrim($m[2], '.'));
                    $unit = $unitMap[$unitRaw] ?? strtolower($unitRaw);
                    $name = trim(preg_replace('/\s*\([^)]*\)\s*$/', '', trim($m[3])));
                    if ($qty > 0 && !empty($name)) {
                        $ing = ['name' => $name, 'quantity' => $qty, 'unit' => $unit, 'waste' => 0];
                    }
                } elseif (preg_match('/^\*\s*[A-ZÁÉÍÓÚÜÑ]/u', $line) && !preg_match('/^\*\s*\d/', $line)) {
                    $name = trim(preg_replace('/\s*\([^)]*\)\s*$/', '', preg_replace('/^\*\s*/', '', $line)));
                    if (strlen($name) > 2) {
                        $ing = ['name' => $name, 'quantity' => 0, 'unit' => 'ud', 'waste' => 0];
                    }
                }
                
                if ($ing) {
                    if ($currentSection) {
                        $currentSubIngredients[] = $ing;
                    } else {
                        $mainIngredients[] = $ing;
                    }
                }
            }
            
            // Guardar última subreceta
            if ($currentSection && !empty($currentSubIngredients)) {
                $subRecipes[] = ['name' => $currentSection, 'ingredients' => $currentSubIngredients];
            }
            
            // Receta principal (todos los ingredientes juntos para el escandallo)
            $allIngredients = $mainIngredients;
            foreach ($subRecipes as $sr) {
                foreach ($sr['ingredients'] as $ing) $allIngredients[] = $ing;
            }
            
            // Usar las líneas de elaboración capturadas en el bucle principal
            $elaborationText = implode("\n", array_filter(array_map('trim', $elaborationLines)));
            
            if (!empty($recipeName) && !empty($allIngredients)) {
                $recipes[] = [
                    'name' => $recipeName,
                    'family' => '',
                    'partida' => '',
                    'elaboration' => $elaborationText,
                    'notes' => '',
                    'net_quantity' => 0,
                    'net_unit' => 'ud',
                    'waste_percent' => 0,
                    'portions' => $portions,
                    'ingredients' => $allIngredients,
                    'is_duplicate' => false,
                    'sub_recipes' => $subRecipes, // subrecetas independientes
                ];
            }
            
            // Añadir subrecetas como recetas base independientes
            foreach ($subRecipes as $sr) {
                if (!empty($sr['ingredients'])) {
                    $recipes[] = [
                        'name' => $sr['name'],
                        'family' => '',
                        'partida' => '',
                        'elaboration' => '',
                        'notes' => 'Subreceta de: '.$recipeName,
                        'net_quantity' => 0,
                        'net_unit' => 'ud',
                        'waste_percent' => 0,
                        'portions' => $portions,
                        'ingredients' => $sr['ingredients'],
                        'is_duplicate' => false,
                        'is_sub_recipe' => true,
                    ];
                }
            }
        }
        
        return $recipes;
    }

    // ============================================================
    // PARSER FORMATO 2 COLUMNAS (Carlos Navarro / recetas con SERVINGS)
    // Formato: INGREDIENTES y ELABORACION como cabeceras de columna
    // Los ingredientes y cantidades aparecen intercalados con pasos
    // ============================================================
    private static function parseTwoColumnPDF(string $text): array {
        $lines = preg_split('/\r?\n/', $text);
        $nonEmpty = array_values(array_filter(array_map('trim', $lines), fn($l) => $l !== ''));
        
        // Detectar nombre (primera línea en mayúsculas)
        $name = '';
        foreach ($nonEmpty as $l) {
            if (strtoupper($l) === $l && strlen($l) > 3 && strlen($l) < 100 &&
                !preg_match('/^(INGREDIENTES|ELABORACI|OBSERVACIONES|FECHA|SERVINGS|PRECIO)/ui', $l)) {
                $name = $l;
                break;
            }
        }
        if (empty($name)) return [];
        
        // Extraer cantidad neta (SERVINGS)
        $netQty = 0; $netUnit = 'g';
        if (preg_match('/SERVINGS\s*:\s*(\d+[.,]?\d*)\s*(gr|g|kg|ml|lt|l)?/ui', $text, $sm)) {
            $netQty = (float)str_replace(',', '.', $sm[1]);
            $netUnit = strtolower($sm[2] ?? 'g');
            if ($netUnit === 'gr') $netUnit = 'g';
        }
        
        // Extraer familia (línea con "/" como "Japones/Sushi")
        $family = '';
        foreach ($nonEmpty as $l) {
            if (strpos($l, '/') !== false && strlen($l) < 50 && !preg_match('/^http/i', $l)) {
                $parts = explode('/', $l);
                $family = trim($parts[0]);
                break;
            }
        }
        
        // Encontrar inicio del contenido (después de INGREDIENTES + ELABORACION juntos)
        $contentStart = 0;
        for ($i = 0; $i < count($nonEmpty); $i++) {
            if (preg_match('/^INGREDIENTES\s*$/ui', $nonEmpty[$i])) {
                if (isset($nonEmpty[$i+1]) && preg_match('/^ELABORACI[ÓO]N\s*$/ui', $nonEmpty[$i+1])) {
                    $contentStart = $i + 2;
                    break;
                }
            }
        }
        
        $content = array_slice($nonEmpty, $contentStart);
        
        // Función: detectar si es cantidad
        $isQty = function(string $l): ?array {
            if (preg_match('/^(\d+[.,]?\d*)\s*(gr|g|kg|ml|lt|l|cl)\s*(?:\(\d+\))?\s*$/ui', $l, $m)) {
                $qty = (float)str_replace(',', '.', $m[1]);
                $unit = strtolower($m[2]);
                if ($unit === 'gr') $unit = 'g';
                return ['qty' => $qty, 'unit' => $unit];
            }
            return null;
        };
        
        // Función: detectar si es nombre de ingrediente
        $isIngName = function(string $l): bool {
            if (preg_match('/^\d+\)/', $l)) return false;
            if (preg_match('/^\(\d+\)/', $l)) return false;
            if (preg_match('/^\(\d+\/\d+/', $l)) return false;
            if (preg_match('/^\d+\s+Tazas/ui', $l)) return false;
            if (preg_match('/^\d+ml\s+/ui', $l)) return false;
            if (preg_match('/^©/', $l)) return false;
            if (preg_match('/^http/i', $l)) return false;
            if (preg_match('/^(INGREDIENTES|ELABORACI|OBSERVACIONES|FECHA|SERVINGS|PRECIO)/ui', $l)) return false;
            if (strlen($l) > 60) return false;
            if (strlen($l) < 3) return false;
            if (preg_match('/\d{4}/', $l)) return false;
            if (preg_match('/^\d/', $l)) return false;
            return true;
        };
        
        // Encontrar posiciones de cantidades
        $qtyPositions = [];
        foreach ($content as $i => $l) {
            $q = $isQty($l);
            if ($q !== null) $qtyPositions[] = ['pos' => $i, 'qty' => $q];
        }
        
        // Para cada cantidad, buscar el nombre más cercano antes (ventana de 9 líneas)
        $usedNames = [];
        $ingredients = [];
        foreach ($qtyPositions as $qp) {
            $qi = $qp['pos'];
            $qty = $qp['qty'];
            for ($j = $qi - 1; $j >= max($qi - 9, 0); $j--) {
                $candidate = $content[$j];
                if ($isIngName($candidate) && !in_array($j, $usedNames)) {
                    $ingredients[] = [
                        'name' => $candidate,
                        'quantity' => $qty['qty'],
                        'unit' => $qty['unit'],
                        'waste' => 0,
                    ];
                    $usedNames[] = $j;
                    break;
                }
            }
        }
        
        if (empty($ingredients)) return [];
        
        // Extraer elaboración (pasos numerados)
        $elaLines = [];
        foreach ($content as $l) {
            if (preg_match('/^\d+\)\s+.+/', $l)) $elaLines[] = $l;
        }
        
        return [[
            'name' => $name,
            'family' => $family,
            'partida' => '',
            'elaboration' => implode("\n", $elaLines),
            'notes' => '',
            'net_quantity' => $netQty,
            'net_unit' => $netUnit,
            'waste_percent' => 0,
            'ingredients' => $ingredients,
            'is_duplicate' => false,
        ]];
    }

    // ============================================================
    // PARSER GENÉRICO PARA TEXTO LIBRE (PDF/Word)
    // ============================================================

    /**
     * Parsear formato Gastrokaizen (columnas tabulares en una línea por ingrediente)
     * Formato: NOMBRE_INGREDIENTE   P.Bruto   P.Neto   Formato   Elaboración
     * Ejemplo: "MAYONESA KCN (maho-mix)   --   300   gramos   1.- turbinar..."
     */
    private static function parseGastrokaizen(string $text): array {
        $lines = explode("\n", $text);
        $recipe = [
            'name' => '', 'family' => '', 'yield_quantity' => 0, 'yield_unit' => '',
            'elaboration' => '', 'ingredients' => [], 'allergens' => []
        ];

        // Nombre: primera línea no vacía
        foreach ($lines as $line) {
            $line = trim($line);
            if ($line && !preg_match('/^CATEGORIA/i', $line)) {
                $recipe['name'] = $line;
                break;
            }
        }

        // Categoría
        foreach ($lines as $line) {
            if (preg_match('/CATEGOR[IÍ]A:\s*(.+)/i', $line, $m)) {
                $recipe['family'] = trim($m[1]);
                break;
            }
        }

        // Cantidad resultante
        foreach ($lines as $line) {
            if (preg_match('/Cantidad resultante:\s*([\d.,]+)\s*(\w+)/i', $line, $m)) {
                $recipe['yield_quantity'] = (float) str_replace(',', '.', $m[1]);
                $recipe['yield_unit'] = strtolower($m[2]);
                break;
            }
        }

        // Elaboración: buscar líneas con "N .-" o "N.-" o "N.- texto"
        $elab = [];
        foreach ($lines as $line) {
            // Patrón "1 .- texto" o "1.- texto" o "1 . - texto"
            if (preg_match('/\b(\d+)\s*\.?\s*-\s*(.+)/', $line, $m)) {
                $step = trim($m[2]);
                // Evitar capturar líneas de ingredientes
                if (!preg_match('/^[A-ZÁÉÍÓÚÑÜ]{3,}\s{2,}/', $step)) {
                    $elab[] = $step;
                }
            }
        }
        if ($elab) $recipe['elaboration'] = implode("\n", $elab);

        // Ingredientes: cada línea con nombre en mayúsculas + números + unidad (formato tabular)
        // Patrón: NOMBRE_MAYUSCULAS   [número|--]   número   unidad   [elaboración opcional]
        $units = 'gramos|mililitros|litros|kilos|kg|gr|ml|l|unidades|ud|piezas|piezas';
        $skipPatterns = '/^(Ingredientes|P\.\s*Bruto|P\.\s*Neto|Formato|Elaboraci|ALÉRGENOS|AL.RGENOS|Gluten|Crustáceos|Huevos|Pescado|Cacahuete|Soja|Leche|F\.cascara|Apio|Mostaza|Sésamo|Altramuces|Sulfitos|Moluscos|A\s*=|T\s*=|\*\s*No|Cantidad|CATEGORIA|1\/)/i';

        $elaboracionLines = [];
        foreach ($lines as $line) {
            $line = trim($line);
            if (empty($line)) continue;
            if (preg_match($skipPatterns, $line)) continue;

            // Línea con ingrediente: empieza con mayúsculas y contiene números y unidad
            // Formato: "NOMBRE   [pBruto]   pNeto   unidad   [elaboracion]"
            if (preg_match('/^([A-ZÁÉÍÓÚÑÜ][A-ZÁÉÍÓÚÑÜ\s\(\)\-\/\.]+?)\s{2,}(--|-|[\d.,]+)\s+(--|-|[\d.,]+)\s+(' . $units . ')\b(.*)$/i', $line, $m)) {
                $name = trim($m[1]);
                // $m[2] = P.Bruto (puede ser --)
                // $m[3] = P.Neto
                $pNeto = ($m[3] === '--' || $m[3] === '-') ? null : (float) str_replace(',', '.', $m[3]);
                $unit = strtolower($m[4]);
                $rightCol = trim($m[5] ?? '');

                if ($pNeto !== null && $name) {
                    $recipe['ingredients'][] = [
                        'name' => $name,
                        'quantity' => $pNeto,
                        'unit' => $unit,
                        'waste_percent' => 0,
                    ];
                }
                // Capturar elaboración de la columna derecha
                if (!empty($rightCol)) {
                    $elaboracionLines[] = $rightCol;
                }
            } elseif (!empty($line) && !preg_match('/^[A-ZÁÉÍÓÚÑÜ]{2,}\s{2,}/', $line)) {
                // Línea de elaboración sola (continuación)
                if (!empty($elaboracionLines) || preg_match('/^\d+\s*\.?\s*-/', $line)) {
                    $elaboracionLines[] = $line;
                }
            }
        }
        // Añadir elaboración de columna derecha si no se capturó antes
        if (!empty($elaboracionLines) && empty($recipe['elaboration'])) {
            $recipe['elaboration'] = implode("\n", $elaboracionLines);
        }

        return $recipe;
    }

        public static function parseText(string $text): array {
        // 0. Gastrokaizen PDF (P. Bruto / P. Neto / Cantidad resultante)
        if (preg_match('/P\.\s*Bruto/i', $text) && preg_match('/P\.\s*Neto/i', $text) && preg_match('/Cantidad resultante/i', $text)) {
            $r = self::parseGastrokaizen($text);
            if (!empty($r['name']) && !empty($r['ingredients'])) return $r;
        }

        // Detectar si es formato Symbio Desktop
        if (preg_match('/RECETAS BASE.*REFERENCIA\s+\d+/us', $text) || 
            preg_match('/REFERENCIA\s+\d+.*INGREDIENTES/us', $text)) {
            $result = self::parseSymbioDesktopPDF($text);
            if (!empty($result)) return $result;
        }
        
        // Detectar formato libro de recetas Word (*XXX GR. DE INGREDIENTE)
        if (preg_match('/^\*\s*\d+[.,]?\d*\s*(GR\.|KG\.|L\.|ML\.)/um', $text)) {
            $result = self::parseWordRecipeBook($text);
            if (!empty($result)) return $result;
        }
        
        // Detectar formato 2 columnas (Carlos Navarro / SERVINGS)
        if (preg_match('/SERVINGS\s*:/ui', $text) || 
            preg_match('/^INGREDIENTES\s*$.*^ELABORACI[ÓO]N\s*$/ums', $text)) {
            $result = self::parseTwoColumnPDF($text);
            if (!empty($result)) return $result;
        }
        
        // Parser genérico
        $recipes = [];
        $lines = preg_split('/\r?\n/', $text);
        $current = null;
        $inIngredients = false;
        $inElaboration = false;
        $elaborationLines = [];

        foreach ($lines as $line) {
            $line = trim($line);
            if (empty($line)) continue;

            $isTitle = (strtoupper($line) === $line && strlen($line) > 5 && strlen($line) < 120 && !preg_match('/^\d/', $line));
            $isIngKeyword = preg_match('/^(ingredientes?|composici[oó]n|g[eé]neros?)\s*:?\s*$/iu', $line);
            $isElaKeyword = preg_match('/^(elaboraci[oó]n|preparaci[oó]n|procedimiento|m[eé]todo|pasos?)\s*:?\s*$/iu', $line);

            if ($isIngKeyword) {
                $inIngredients = true;
                $inElaboration = false;
                continue;
            }
            if ($isElaKeyword) {
                $inIngredients = false;
                $inElaboration = true;
                continue;
            }

            if ($isTitle && !$inIngredients && !$inElaboration) {
                if ($current && !empty($current['ingredients'])) {
                    $current['elaboration'] = implode("\n", $elaborationLines);
                    $recipes[] = $current;
                }
                $current = ['name' => $line, 'family' => '', 'partida' => '', 'elaboration' => '', 'notes' => '', 'net_quantity' => 0, 'net_unit' => 'kg', 'waste_percent' => 0, 'ingredients' => [], 'is_duplicate' => false];
                $inIngredients = false;
                $inElaboration = false;
                $elaborationLines = [];
                continue;
            }

            if ($current) {
                if ($inIngredients) {
                    $ing = self::isIngredientLine($line);
                    if ($ing) $current['ingredients'][] = $ing;
                } elseif ($inElaboration) {
                    $elaborationLines[] = $line;
                } else {
                    $ing = self::isIngredientLine($line);
                    if ($ing) {
                        $inIngredients = true;
                        $current['ingredients'][] = $ing;
                    }
                }
            }
        }

        if ($current && !empty($current['ingredients'])) {
            $current['elaboration'] = implode("\n", $elaborationLines);
            $recipes[] = $current;
        }

        return $recipes;
    }

    // ============================================================
    // PARSEAR CSV
    // ============================================================
    public static function parseCSV(string $content): array {
        $recipes = [];
        $lines = preg_split('/\r?\n/', trim($content));
        if (empty($lines)) return [];
        
        // Detectar separador
        $sep = ',';
        if (substr_count($lines[0], ';') > substr_count($lines[0], ',')) $sep = ';';
        
        $headers = str_getcsv(array_shift($lines), $sep);
        $headers = array_map('trim', $headers);
        $headers = array_map('strtolower', $headers);
        
        foreach ($lines as $line) {
            $line = trim($line);
            if (empty($line)) continue;
            $cols = str_getcsv($line, $sep);
            $row = [];
            foreach ($headers as $i => $h) {
                $row[$h] = isset($cols[$i]) ? trim($cols[$i]) : '';
            }
            
            $name = $row['nombre'] ?? $row['name'] ?? $row['receta'] ?? '';
            if (empty($name)) continue;
            
            $recipe = [
                'name' => $name,
                'family' => $row['familia'] ?? $row['family'] ?? '',
                'partida' => $row['partida'] ?? '',
                'elaboration' => $row['elaboracion'] ?? $row['elaboración'] ?? $row['elaboration'] ?? '',
                'notes' => $row['notas'] ?? $row['notes'] ?? '',
                'net_quantity' => (float)str_replace(',', '.', $row['cantidad_neta'] ?? $row['rendimiento'] ?? '0'),
                'net_unit' => $row['unidad'] ?? $row['unit'] ?? 'kg',
                'waste_percent' => (float)str_replace(',', '.', $row['merma_ponderada'] ?? $row['merma'] ?? '0'),
                'ingredients' => [],
                'is_duplicate' => false,
            ];
            
            // Ingredientes en columnas: ingrediente_1, cantidad_1, unidad_1, merma_1...
            for ($i = 1; $i <= 20; $i++) {
                $ingName = $row["ingrediente_$i"] ?? $row["ing_$i"] ?? '';
                if (empty($ingName)) break;
                $recipe['ingredients'][] = [
                    'name' => $ingName,
                    'quantity' => (float)str_replace(',', '.', $row["cantidad_$i"] ?? '0'),
                    'unit' => strtolower($row["unidad_$i"] ?? 'kg'),
                    'waste' => (float)str_replace(',', '.', $row["merma_$i"] ?? '0'),
                ];
            }
            
            $recipes[] = $recipe;
        }
        return $recipes;
    }

    // ============================================================
    // PARSEAR EXCEL (.xlsx)
    // ============================================================
    public static function parseExcel(string $filePath): array {
        if (!class_exists('SimpleXLSX')) return [];
        $xlsx = SimpleXLSX::parse($filePath);
        if (!$xlsx) return [];
        
        $rows = $xlsx->rows();
        if (empty($rows)) return [];
        
        $headers = array_map('strtolower', array_map('trim', $rows[0]));
        $recipes = [];
        
        for ($r = 1; $r < count($rows); $r++) {
            $row = $rows[$r];
            $data = [];
            foreach ($headers as $i => $h) {
                $data[$h] = isset($row[$i]) ? trim((string)$row[$i]) : '';
            }
            
            $name = $data['nombre'] ?? $data['name'] ?? $data['receta'] ?? '';
            if (empty($name)) continue;
            
            $recipe = [
                'name' => $name,
                'family' => $data['familia'] ?? '',
                'partida' => $data['partida'] ?? '',
                'elaboration' => $data['elaboracion'] ?? $data['elaboración'] ?? '',
                'notes' => $data['notas'] ?? '',
                'net_quantity' => (float)str_replace(',', '.', $data['cantidad_neta'] ?? '0'),
                'net_unit' => $data['unidad'] ?? 'kg',
                'waste_percent' => (float)str_replace(',', '.', $data['merma_ponderada'] ?? '0'),
                'ingredients' => [],
                'is_duplicate' => false,
            ];
            
            for ($i = 1; $i <= 20; $i++) {
                $ingName = $data["ingrediente_$i"] ?? '';
                if (empty($ingName)) break;
                $recipe['ingredients'][] = [
                    'name' => $ingName,
                    'quantity' => (float)str_replace(',', '.', $data["cantidad_$i"] ?? '0'),
                    'unit' => strtolower($data["unidad_$i"] ?? 'kg'),
                    'waste' => (float)str_replace(',', '.', $data["merma_$i"] ?? '0'),
                ];
            }
            
            $recipes[] = $recipe;
        }
        return $recipes;
    }

    // ============================================================
    // PARSEAR WORD (.docx) — extrae texto del XML interno
    // ============================================================
    public static function parseWord(string $filePath): array {
        if (!class_exists('ZipArchive')) return [];
        $zip = new ZipArchive();
        if ($zip->open($filePath) !== true) return [];
        $xml = $zip->getFromName('word/document.xml');
        $zip->close();
        if (!$xml) return [];
        // Extraer texto plano del XML
        $text = strip_tags(str_replace(['</w:p>', '</w:tr>'], ["\n", "\n"], $xml));
        $text = html_entity_decode($text, ENT_QUOTES | ENT_XML1, 'UTF-8');
        return self::parseText($text);
    }

    // ============================================================
    // PARSEAR PDF — extrae texto con pdftotext o lee el contenido
    // ============================================================
    public static function parsePDF(string $filePath): array {
        $text = '';
        // Intentar con pdftotext
        $escaped = escapeshellarg($filePath);
        $output = shell_exec("pdftotext -layout $escaped - 2>/dev/null");
        if (!empty($output)) {
            $text = $output;
        } else {
            // Fallback: leer bytes del PDF buscando texto
            $content = file_get_contents($filePath);
            preg_match_all('/\(((?:[^()\\\\]|\\\\.)*)\)/', $content, $matches);
            $text = implode(' ', $matches[1]);
        }
        if (empty(trim($text))) return [];
        return self::parseText($text);
    }

    // ============================================================
    // MÉTODO PRINCIPAL: detecta formato y parsea
    // ============================================================
    public static function parse(string $filePath, string $mimeType = ''): array {
        $ext = strtolower(pathinfo($filePath, PATHINFO_EXTENSION));
        
        if ($ext === 'csv' || $mimeType === 'text/csv') {
            $content = file_get_contents($filePath);
            // Detectar encoding y convertir a UTF-8
            $encoding = mb_detect_encoding($content, ['UTF-8','ISO-8859-1','Windows-1252'], true);
            if ($encoding && $encoding !== 'UTF-8') {
                $content = mb_convert_encoding($content, 'UTF-8', $encoding);
            }
            // Quitar BOM si existe
            $content = ltrim($content, "\xEF\xBB\xBF");
            return self::parseCSV($content);
        }
        
        if (in_array($ext, ['xlsx','xls']) || strpos($mimeType, 'spreadsheet') !== false) {
            return self::parseExcel($filePath);
        }
        
        if ($ext === 'docx' || strpos($mimeType, 'wordprocessingml') !== false) {
            return self::parseWord($filePath);
        }
        
        if ($ext === 'pdf' || $mimeType === 'application/pdf') {
            return self::parsePDF($filePath);
        }
        
        // Intentar como texto plano
        $content = file_get_contents($filePath);
        return self::parseText($content);
    }
}
