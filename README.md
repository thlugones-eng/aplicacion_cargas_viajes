# RutaControl — Gestión de Cargas Generales y Flota

Aplicación web autocontenida en un único archivo [`index.html`](./index.html) diseñada para administradores de empresas de transporte de cargas generales en camión, con sincronización opcional a **Google Sheets + Google Drive** mediante [`Code.gs`](./Code.gs) y **vista móvil simplificada para choferes**.

## Funcionalidades principales

- **Dashboard de rentabilidad y caja**: fletes facturados (ARS con/sin IVA 21%), egresos totales, ganancia neta, saldo pendiente de cobro, gráfico comparativo de últimos 6 meses, rentabilidad por camión y cliente, y panel de alertas prioritarias.
- **Viajes y cargas**: modelo ágil (`1 cliente, 1 origen, 1 destino, 1 remito`), estados `Pendiente → En viaje → Entregado → Cobrado` (y `Cancelado`), operación mixta (**flota propia** y **tercerizados con fleteros**).
- **Flota, mantenimiento y visualizador 3D de desgaste**:
  - Control de camiones y semirremolques/acoplados, odómetro, historial de mantenimientos y alertas de vencimientos (**RTO/VTV, Seguro, R.U.T.A., SENASA**).
  - **Modelos 3D interactivos** (Three.js con respaldo automático Canvas 2.5D sin internet): **Goma/Neumático 3D** (desgaste físico del dibujo según km y carga en toneladas), **Aceite de motor 3D** (nivel y degradación de color desde el último service) y **Camión/Semi 3D** con indicadores de estado.
- **Choferes y fleteros (liquidación mensual)**: tarifa fija por viaje (sin importar km/distancia), liquidación mensual automática por cantidad de viajes realizados, adelantos/viáticos y vencimientos de choferes (**Licencia, LiNTI, Psicofísico**).
- **Clientes y cobranzas**: cierre mensual consolidado acumulando los fletes de cada viaje del mes y registro de cobranzas.
- **Gastos de viaje**: combustible, peajes, viáticos, reparaciones y tickets subidos por choferes con acceso a la foto del comprobante.
- **Vista Chofer (celular)**: ingreso con nombre + PIN, **sin montos de ningún tipo**; permite iniciar viajes, marcar entregas con foto de remito firmado y subir fotos de tickets de gastos (comprimidas automáticamente para 4G y con **cola offline** cuando no hay señal en ruta).

## Probar al instante (Modo Demo)

Abrí [`index.html`](./index.html) directamente en el navegador:
- **Administrador**: PIN `1234` (o botón *Entrar como Admin*).
- **Choferes demo**:
  - Carlos Mendoza: PIN `1111`
  - Martín Quiroga: PIN `2222`
  - Diego Álvarez: PIN `3333`

Desde **Google Sheets y Ajustes** podés borrar los datos demo en 1 clic para empezar en cero.

## Conectar con Google Sheets y Google Drive (gratis)

1. Creá una planilla nueva en [Google Sheets](https://sheets.new).
2. En el menú superior abrí **Extensiones → Apps Script**.
3. Borrá el contenido inicial, pegá todo el código de [`Code.gs`](./Code.gs) y guardá (`Ctrl+S`).
   - *(Opcional)* Definí una clave propia en `var API_KEY = 'tu-clave';` en la parte superior de `Code.gs`.
4. Tocá **Implementar → Nueva implementación → Aplicación web**:
   - **Ejecutar como**: `Yo`
   - **Quién tiene acceso**: `Cualquier persona`
5. Autorizá los permisos solicitados (Google Sheets y Drive de tu propia cuenta) y copiá la **URL de la aplicación web** (`https://script.google.com/macros/s/.../exec`).
6. En `index.html`, entrá como Administrador → **Google Sheets y Ajustes**, pegá la URL (y la clave si la definiste) y presioná **Probar e inicializar hojas**.
   - Se crearán automáticamente las 11 pestañas en tu planilla y la carpeta `RutaControl_Comprobantes` en Google Drive (organizada por mes `YYYY-MM`).

## Publicar gratis en GitHub Pages (acceso para choferes desde el celular)

1. Subí los cambios a tu repositorio en GitHub.
2. En GitHub abrí **Settings → Pages → Build and deployment**:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main` / `/ (root)` → **Save**.
3. Compartí la URL pública (`https://<tu-usuario>.github.io/aplicacion_cargas_viajes/`) con tus choferes. En el celular pueden tocar **Agregar a pantalla principal** para usarla como app.
