<?php
require_once __DIR__.'/../config/bootstrap.php';Auth::authenticate();
header('Content-Type: text/csv; charset=UTF-8');header('Content-Disposition: attachment; filename="plantilla_productos.csv"');
echo "\xEF\xBB\xBF";echo "Nombre;Familia;Proveedor;Unidad;Formato Cantidad;Formato Unidad;Conservación;Coste Compra;Merma %;Coste Unitario;Peso Neto;Coste Real;IVA %;Vegano;Notas\n";
echo "Aceite de Oliva Virgen Extra;ACEITES Y GRASAS;Mi Proveedor S.L.;l;5;l;FRIO_POSITIVO;8.50;0;1.70;;1.70;10;No;Aceite premium\n";
echo "Harina de Trigo T55;HARINAS;Harinas García;kg;25;kg;TEMPERATURA_AMBIENTE;0.85;2;0.034;;0.035;10;No;\n";
echo ";; CONSERVACIONES VÁLIDAS:;TEMPERATURA_AMBIENTE;FRIO_POSITIVO;FRIO_NEGATIVO;CONGELADO;ULTRACONGELADO;NESP\n";
