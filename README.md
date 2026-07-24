# StockScan Hogar v9

Versión corregida para edición y operaciones de inventario en iPhone, Android y PC.

## Cambios v9

- Corrección del guardado al editar productos.
- Actualización de precio, nombre, categoría, ubicación, vencimiento, lote, stock mínimo y observaciones.
- Casilla **Producto sin vencimiento**.
- Parámetros editables para categorías y ubicaciones en Ajustes.
- Comprar, consumir y eliminar con manejo de errores y confirmación.
- Eliminación del historial local asociado al eliminar un producto.
- Catálogos incluidos en el respaldo de GitHub.
- Caché PWA actualizada a stockscan-v9.

# StockScan Hogar v5

PWA doméstica para controlar productos, stock, vencimientos, compras y consumos desde iPhone, iPad, Android o computador. La base principal se guarda localmente en IndexedDB y puede sincronizarse entre dispositivos mediante un archivo JSON alojado en un repositorio privado de GitHub.

## Funciones implementadas

- Lectura de códigos de barras EAN, UPC, Code 128, Code 39, ITF y códigos QR mediante cámara.
- Lectura desde una fotografía guardada.
- Registro manual del código cuando la cámara no puede leerlo.
- Modo comprar/agregar y modo consumir/descontar.
- Consumo mediante cámara o botón `− Consumir` en cada producto.
- Compra mediante cámara o botón `+ Comprar`.
- Control de productos duplicados por código.
- Stock mínimo y lista de compras automática.
- Productos sin stock, con stock bajo, vencidos y próximos a vencer.
- Lotes con cantidad, precio, comercio y vencimiento.
- Descuento PEPS: primero vence, primero sale.
- KPI de productos, unidades, valor de inventario, stock bajo, sin stock y vencimientos.
- Historial de entradas, consumos y ajustes.
- Fotografías, categorías y ubicaciones domésticas.
- Importación y exportación JSON/CSV.
- Consulta opcional de productos en Open Food Facts.
- Respaldo y sincronización diaria con GitHub.
- Fusión de productos y movimientos entre Android, iPhone y otros dispositivos.
- Funcionamiento offline después de la primera carga.

## Cómo funciona la sincronización

Cada dispositivo conserva su propia IndexedDB. Al sincronizar, StockScan realiza esta secuencia:

1. Descarga el archivo remoto de GitHub.
2. Identifica productos y movimientos mediante UUID.
3. Incorpora movimientos que no existen en el dispositivo actual.
4. Fusiona productos por UUID o código de barras.
5. Recalcula el stock usando entradas y consumos consolidados.
6. Actualiza los lotes cuando existe una diferencia de stock.
7. Publica nuevamente el inventario consolidado en GitHub.

Esto es más seguro que reemplazar directamente una base completa. Por ejemplo, si Android registra `+2` unidades e iPhone registra `−1`, ambos movimientos se conservan y el stock se calcula con los dos cambios.

La sincronización no es instantánea mientras la aplicación está cerrada. Se ejecuta:

- en la primera apertura después de 24 horas;
- al recuperar Internet si hay cambios pendientes;
- al volver a primer plano cuando corresponde;
- al pulsar **⇄ Sincronizar dispositivos**;
- al pulsar **☁ Respaldar y sincronizar**.

## 1. Crear el repositorio público de la aplicación

1. Inicia sesión en GitHub.
2. Crea un repositorio público, por ejemplo `stockscan-hogar`.
3. Descomprime el ZIP de StockScan.
4. Sube todos los archivos y carpetas a la raíz del repositorio:
   - `index.html`
   - `app.js`
   - `styles.css`
   - `manifest.json`
   - `service-worker.js`
   - `.nojekyll`
   - `icons/`
5. Confirma los cambios con **Commit changes**.
6. Abre `Settings` → `Pages`.
7. En **Build and deployment**, selecciona:
   - Source: `Deploy from a branch`
   - Branch: `main`
   - Folder: `/root`
8. Guarda la configuración.
9. GitHub mostrará una dirección similar a:

```text
https://TU_USUARIO.github.io/stockscan-hogar/
```

La cámara necesita HTTPS. GitHub Pages ya proporciona HTTPS.

## 2. Crear el repositorio privado de sincronización

1. Crea otro repositorio llamado `stockscan-backup`.
2. Selecciona **Private**.
3. No publiques el token ni el archivo de configuración en el repositorio público de la aplicación.
4. No es necesario crear manualmente `data/inventario-backup.json`; StockScan lo generará durante la primera sincronización.

## 3. Crear un token Fine-grained

En GitHub:

1. Abre la fotografía de perfil.
2. Selecciona `Settings`.
3. Abre `Developer settings`.
4. Selecciona `Personal access tokens` → `Fine-grained tokens`.
5. Crea un token nuevo.
6. En acceso a repositorios, selecciona solamente `stockscan-backup`.
7. En permisos del repositorio, configura:

```text
Contents: Read and write
```

8. Define una fecha de expiración razonable.
9. Copia el token y guárdalo de forma segura.

El token debe tratarse como una contraseña. Si se pierde un teléfono o se expone el archivo de configuración, revoca el token y crea otro.

## 4. Configuración inicial de StockScan

Al abrir la aplicación aparecerá el asistente:

```text
Bienvenido

¿Cómo desea configurar GitHub?

- Importar archivo
- Escanear QR
- Configuración manual
```

### Configuración manual

Ingresa:

```text
Usuario: tu usuario de GitHub
Repositorio: stockscan-backup
Rama: main
Archivo: data/inventario-backup.json
Token: github_pat_...
```

Activa la sincronización diaria y pulsa **Guardar configuración**.

### Importar archivo

El archivo JSON puede tener esta estructura:

```json
{
  "app": "StockScan",
  "type": "github-backup-config",
  "version": 1,
  "github": {
    "owner": "TU_USUARIO",
    "repo": "stockscan-backup",
    "branch": "main",
    "path": "data/inventario-backup.json",
    "token": "github_pat_REEMPLAZAR",
    "autoBackup": true
  }
}
```

Guárdalo en Archivos, iCloud Drive, Google Drive o OneDrive y selecciónalo desde el asistente.

### Configuración por QR

El QR puede contener el JSON anterior o una dirección como:

```text
stockscan://github?owner=TU_USUARIO&repo=stockscan-backup&branch=main&path=data%2Finventario-backup.json&token=github_pat_REEMPLAZAR
```

No publiques ese QR: contiene el token.

## 5. Instalar en iPhone o iPad

1. Abre la URL de GitHub Pages en **Safari**.
2. Espera a que termine la primera carga.
3. Pulsa el botón **Compartir**.
4. Selecciona **Agregar a pantalla de inicio**.
5. Confirma el nombre `StockScan Hogar`.
6. Abre la aplicación desde el icono creado.
7. Autoriza la cámara cuando Safari lo solicite.
8. Configura GitHub mediante archivo, QR o formulario manual.
9. Pulsa **⇄ Sincronizar dispositivos** para crear o recuperar el inventario remoto.

### Permiso de cámara en iPhone

Si la cámara fue bloqueada:

1. Abre `Ajustes` de iOS.
2. Busca `Safari`.
3. Revisa los permisos de cámara, o abre la URL en Safari y utiliza la configuración del sitio.
4. Selecciona `Permitir`.

Para leer códigos, utiliza buena iluminación y mantén el código dentro del cuadro sin acercar demasiado la cámara.

## 6. Instalar en Android

1. Abre la URL de GitHub Pages en **Google Chrome**.
2. Pulsa el menú de tres puntos.
3. Selecciona **Instalar aplicación** o **Agregar a pantalla principal**.
4. Confirma la instalación.
5. Abre StockScan desde el icono instalado.
6. Autoriza la cámara.
7. Configura el mismo repositorio privado y token utilizados en iPhone.
8. Pulsa **⇄ Sincronizar dispositivos**.

En algunos dispositivos Chrome muestra automáticamente un aviso de instalación en la parte inferior.

### Permiso de cámara en Android

1. Mantén presionado el icono de StockScan.
2. Abre `Información de la aplicación`.
3. En `Permisos`, habilita `Cámara`.
4. También puedes revisar el permiso del sitio desde Chrome.

## 7. Usar la misma información en Android e iPhone

En el primer dispositivo:

1. Registra productos o importa un respaldo.
2. Abre `Ajustes`.
3. Pulsa **⇄ Sincronizar dispositivos**.
4. Verifica que el estado indique `Sincronizado`.

En el segundo dispositivo:

1. Instala la misma PWA.
2. Configura el mismo repositorio privado.
3. Pulsa **⇄ Sincronizar dispositivos**.
4. La aplicación descargará y fusionará la información.

Antes de realizar cambios importantes desde otro equipo, sincroniza primero. Al terminar, vuelve a sincronizar para publicar los cambios.

## 8. Registrar una compra

Método con cámara:

1. Abre `Escanear`.
2. Selecciona `Comprar/agregar`.
3. Pulsa `Abrir cámara`.
4. Escanea el código de barras o QR.
5. Si el producto existe, agrega una o varias unidades.
6. Si es nuevo, completa nombre, precio, stock mínimo, categoría, ubicación y vencimiento.

Método manual:

1. Abre `Inventario`.
2. Busca el producto.
3. Pulsa `+ Comprar`.
4. Indica la cantidad.

## 9. Consumir o descontar un producto

Método con cámara:

1. Abre `Escanear`.
2. Selecciona `Consumir/descontar`.
3. Escanea el producto.
4. StockScan descuenta una unidad y registra el movimiento.

Método manual:

1. Abre `Inventario`.
2. Busca el producto.
3. Pulsa el icono o botón `− Consumir`.
4. La aplicación descuenta primero el lote con vencimiento más cercano.

## 10. Lista de compras

Los productos cuyo stock sea menor o igual al mínimo se agregan automáticamente. También pueden añadirse productos manualmente.

La lista permite:

- marcar productos comprados;
- eliminar elementos manuales;
- compartir la lista mediante WhatsApp, correo o mensajería;
- ver la cantidad sugerida.

## 11. Importar, exportar y restaurar

### Exportar JSON

Genera un respaldo completo con productos, lotes, movimientos y lista de compras.

### Exportar CSV

Genera una tabla para Excel u otra aplicación compatible.

### Importar JSON o CSV

Utiliza `Importar datos` y revisa los resultados antes de sincronizar.

### Fusionar desde GitHub

Descarga el respaldo y lo combina con la base local. No elimina automáticamente la información local.

### Validar respaldo remoto

Comprueba que GitHub contiene un JSON válido y muestra la cantidad de productos.

## 12. Actualizar la aplicación

1. Reemplaza los archivos del repositorio público por la versión nueva.
2. Confirma los cambios.
3. Espera a que GitHub Pages termine de publicar.
4. Abre StockScan con Internet.
5. Si continúa mostrando una versión anterior, cierra completamente la PWA y vuelve a abrirla.
6. En casos persistentes, elimina la aplicación de la pantalla de inicio y vuelve a instalarla.

Los datos de IndexedDB normalmente permanecen asociados al sitio, pero siempre sincroniza o exporta un JSON antes de actualizar.

## 13. Errores frecuentes

### Error 401

Token inválido, expirado o revocado. Genera uno nuevo y actualiza la configuración.

### Error 403

El token no tiene permiso `Contents: Read and write` o no tiene acceso al repositorio privado seleccionado.

### Error 404

Revisa usuario, repositorio, rama y ruta. También puede aparecer si el token no tiene acceso al repositorio privado.

### La cámara no abre

Comprueba:

- que la aplicación se abra mediante HTTPS;
- que la cámara tenga permiso;
- que otra aplicación no esté usando la cámara;
- que Safari o Chrome estén actualizados.

### Los dispositivos muestran cantidades diferentes

1. Sincroniza el primer dispositivo.
2. Sincroniza el segundo.
3. Vuelve a sincronizar el primero.
4. Revisa el historial de movimientos.

Esto puede ocurrir si ambos equipos estuvieron offline. El modelo de movimientos conserva las entradas y consumos, pero el proceso requiere que cada equipo se conecte al menos una vez.

## 14. Seguridad

- Utiliza un repositorio privado exclusivo para StockScan.
- Limita el token a ese repositorio.
- No guardes el token en el código fuente.
- No subas el JSON de configuración al repositorio público.
- Revoca el token si pierdes el dispositivo.
- Exporta periódicamente una copia JSON adicional.
- No utilices esta solución para información médica, financiera o altamente sensible.

## 15. Alcance técnico

StockScan es una PWA. IndexedDB sigue siendo local para cada navegador y dispositivo. GitHub se utiliza como mecanismo de respaldo y sincronización, no como base de datos transaccional en tiempo real. La sincronización simultánea al segundo no está garantizada, pero el modelo de movimientos reduce los conflictos para un entorno doméstico.

---

# Versión 6 — lector mejorado de códigos de barras y QR

Esta versión incorpora mejoras específicas para capturar productos con mayor estabilidad desde iPhone, Android y PC.

## Mejoras implementadas en el escáner

- Recuadro de apuntado visible con esquinas destacadas y línea móvil de lectura.
- Mensaje permanente para centrar completamente el código dentro del área de lectura.
- Confirmación visual verde cuando se detecta un código.
- Visualización del valor detectado antes de procesarlo.
- Vibración de confirmación en dispositivos compatibles.
- Cámara trasera solicitada con resolución ideal Full HD, 30 FPS y enfoque continuo cuando el dispositivo lo permite.
- Protección contra lecturas repetidas del mismo código en pocos segundos.
- Lectura desde cámara, fotografía tomada en el momento o imagen seleccionada desde el dispositivo.
- Mensajes de ayuda cuando la imagen está borrosa, inclinada, incompleta o con reflejos.

## Registro seguro de un producto nuevo

Cuando el código no existe en el inventario:

1. La aplicación acepta una sola lectura.
2. Detiene inmediatamente la cámara, incluso si estaba activado el escaneo continuo.
3. Abre la ficha de inventario con el código ya completado.
4. Intenta buscar el nombre y fotografía del producto en la base externa, cuando existe Internet.
5. Mantiene la ficha abierta sin límite de tiempo hasta presionar **Guardar producto** o **Limpiar**.
6. Guarda automáticamente un borrador local mientras se completan los campos.
7. Si la aplicación se cierra accidentalmente, el borrador se recupera al volver a abrirla.

La ficha permite completar con calma:

- Nombre.
- Categoría.
- Ubicación.
- Precio.
- Comercio.
- Cantidad inicial.
- Stock mínimo.
- Vencimiento.
- Número de lote.
- Fotografía.
- Observaciones.

El borrador se elimina únicamente al guardar el producto o al presionar **Limpiar**.

## Consejos para una lectura correcta

- Mantén el código completo dentro del recuadro.
- Evita reflejos directos sobre envases brillantes.
- Separa el teléfono aproximadamente 15 a 30 cm del producto.
- Mantén el código lo más recto posible.
- Limpia la lente de la cámara.
- En códigos pequeños, acerca lentamente el teléfono hasta que enfoque.
- Cuando la cámara no logre leerlo, toma una fotografía nítida y usa **Leer código desde imagen**.

## Actualizar una instalación existente

1. Reemplaza en el repositorio de GitHub Pages todos los archivos por los de esta versión.
2. Realiza el commit y push a la rama publicada.
3. Espera uno o dos minutos.
4. Abre StockScan con conexión a Internet.
5. Cierra y vuelve a abrir la aplicación instalada.

El Service Worker utiliza la caché `stockscan-v8`, por lo que eliminará la caché anterior y descargará los archivos nuevos. Los productos, movimientos, configuración GitHub y token guardados en IndexedDB/localStorage se mantienen.


## Correcciones de la versión 7

- Al detectar un código no registrado, la cámara se detiene inmediatamente.
- La aplicación abre automáticamente la pestaña **Inventario** y muestra la ficha de producto.
- El código detectado queda cargado en la ficha.
- La ficha permanece disponible sin límite de tiempo hasta presionar **Guardar producto** o **Limpiar**.
- El borrador se conserva localmente si se cierra accidentalmente la aplicación.
- La consulta opcional de datos externos se ejecuta en segundo plano y ya no bloquea la apertura de la ficha.
- Se eliminó la opción **Leer código desde imagen** del lector.
- La lectura queda disponible mediante cámara o ingreso manual del código.


## Corrección v8 para iPhone / Chrome iOS

- La pestaña Inventario se activa antes de cerrar la cámara.
- El cierre de ZXing y de las pistas de video está protegido contra excepciones.
- La ficha de producto nuevo queda abierta sin temporizador y mantiene un borrador local.
- Se añadió una recuperación defensiva: si ocurre un error posterior a la lectura, el código igualmente se carga en la ficha.
