# StockScan Hogar v10.0.0 — IndexedDB + GitHub

Esta versión deriva directamente de **StockScan v9** y mantiene su arquitectura original. **No utiliza Supabase, SQL ni un servidor de base de datos.**

## Arquitectura actual

- Aplicación PWA publicada en GitHub Pages.
- Datos operacionales guardados localmente en IndexedDB de cada navegador/dispositivo.
- Categorías, ubicaciones y configuración guardadas localmente.
- Respaldo y sincronización multidispositivo mediante un archivo JSON en un repositorio privado de GitHub.
- Fotografías almacenadas dentro de los datos locales y del respaldo JSON.

## Funciones principales

- Crear, editar y eliminar productos.
- Códigos de barras y QR.
- Comprar/agregar y consumir/descontar stock.
- Lotes, vencimientos, comercio, precio y observaciones.
- Búsqueda por palabras, código, comercio, lote, ubicación y categoría.
- Filtros por precio y rango de vencimiento.
- Scanner móvil con cámara trasera preferente, enfoque continuo cuando el navegador lo permite, vibración, señal visual, bloqueo de duplicados, botón manual, confirmación y selección de cantidad.
- Linterna cuando la cámara/navegador informa compatibilidad.
- Dashboard con valor del inventario, vencidos, vencimientos a 7/15/30 días, productos sin foto o ubicación, compras/consumos del mes y gasto mensual.
- Panel de gastos por 30, 90 o 365 días.
- Lista de compras automática por stock mínimo.
- Exportación/importación JSON y CSV.
- Respaldo, fusión y restauración desde GitHub.
- Funcionamiento PWA y consulta local sin Internet.
- Aviso de nueva versión y versión visible al pie de la aplicación.

## Importante sobre los datos

La base principal sigue estando en cada dispositivo. La sincronización GitHub debe ejecutarse para compartir cambios entre iPhone, Android y PC. Antes de cambiar de dispositivo, conviene usar **Respaldar y sincronizar**; en el otro dispositivo, usar **Sincronizar dispositivos**.

## Publicación en GitHub Pages

1. Descomprime el ZIP.
2. Reemplaza los archivos del repositorio de la aplicación.
3. Realiza Commit y Push a `main`.
4. En GitHub, abre Settings > Pages y publica desde `main` / raíz.
5. En iPhone, abre la URL en Safari y usa Compartir > Agregar a pantalla de inicio.

## Configuración del respaldo GitHub

En Ajustes ingresa usuario, repositorio privado, rama, ruta del JSON y un token fine-grained con permiso **Contents: Read and write** solo para el repositorio de respaldo. El token se guarda localmente en ese navegador; no queda dentro del código publicado.

## Limitaciones

- No existe una BD cloud central; cada navegador tiene su IndexedDB.
- Las fotos en Base64 pueden aumentar el tamaño del JSON.
- Linterna y enfoque dependen de Safari/Chrome y del hardware.
- La escritura offline se guarda localmente, pero requiere sincronización GitHub posterior para compartirla.
