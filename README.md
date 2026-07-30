# Botillería El Colorín — POS + Inventario

App de punto de venta e inventario a medida para una botillería de barrio.
Construida como PWA (React + Vite) con Firebase Firestore como base de datos,
con **persistencia offline real**: si se cae internet un viernes en la noche,
la app sigue vendiendo localmente y sincroniza sola al volver la señal.

## Usuarios de prueba (PIN de 4 dígitos)

| Rol | PIN | Puede |
|---|---|---|
| Admin (dueño) | `1234` | Todo: inventario, precios, reportes, ganancias, historial |
| Cajero | `0000` | Vender y usar la caja (no ve ganancias ni reportes) |

Cámbialos apenas la tengas corriendo (colección `users` en Firestore).

⚠️ **Nota de seguridad honesta:** por ahora el control de roles es del lado del
cliente (la app oculta lo que un cajero no debería ver/tocar), no está reforzado
en el servidor. Para una botillería con acceso físico controlado a la caja
registradora esto es razonable como punto de partida. Si más adelante quieres
que sea imposible de saltarse incluso manipulando la app, se agrega Firebase
Authentication con roles (`custom claims`) — puedo ayudarte a montarlo después.

## 1. Crear tu proyecto de Firebase (gratis)

1. https://console.firebase.google.com → "Agregar proyecto" (sin Analytics).
2. **Compilación → Firestore Database → Crear base de datos** (elige tu región,
   modo de prueba está bien para empezar).
3. **Configuración del proyecto → Tus apps → `</>` (Web)** → registra la app y
   copia el bloque `firebaseConfig`.

## 2. Reglas de seguridad

Copia el contenido de `firestore.rules` en Firebase Console → Firestore →
pestaña Reglas → Publicar. (Son reglas abiertas a propósito — ver nota arriba.)

## 3. Variables de entorno

```bash
cp .env.example .env
```
Pega ahí las claves del paso 1.3.

## 4. Correr localmente

```bash
npm install
npm run dev
```

## 5. Subir a GitHub

Ya está inicializado con `git init` y un primer commit.

```bash
git remote add origin https://github.com/TU-USUARIO/TU-REPO.git
git branch -M main
git push -u origin main
```

## 6. Publicarla (opcional)

```bash
npm install -g firebase-tools
firebase login
firebase init hosting   # elige tu proyecto, carpeta "dist", SPA: sí
npm run build
firebase deploy
```

## Qué incluye

**Vender**
- Modo Escáner (compatible con lector de código de barras USB/Bluetooth) y modo
  Catálogo con búsqueda por categoría.
- Botones grandes de acceso rápido para productos sin código (hielo, bolsas,
  cigarro suelto).
- Combos configurables, vendidos como una sola línea al precio cerrado.
- Control de envases retornables por línea del carrito (con envase / sin envase,
  con cobro adicional automático).
- Descuento manual (% o monto).
- Multi-pago: efectivo (con cambio), tarjeta, transferencia, o dividido entre los tres.
- Venta en espera: deja un ticket "pausado" y atiende al siguiente cliente.
- Impresión de ticket 80mm (o 58mm) vía diálogo de impresión del navegador,
  con opción de no imprimir.

**Inventario** (solo Admin)
- Catálogo con stock separado bodega/vitrina y alerta de stock mínimo.
- Gestión de combos.
- Registro rápido de mermas por rotura/daño (descuenta stock al instante).
- Libro de envases: cargos automáticos por venta sin envase + registro manual
  de devoluciones (acredita y regresa el envase a bodega).

**Caja**
- Apertura de turno (tarde/noche) con fondo inicial.
- Registro rápido de entradas/salidas de efectivo (ej. pagarle al proveedor de
  hielo) durante el turno.
- Cierre con **arqueo ciego**: cuentas el efectivo físico antes de que el sistema
  te muestre lo que esperaba, para no sesgar el conteo.

**Historial y Reportes** (solo Admin)
- Ventas recientes con método de pago.
- Reportes por semana/mes: ingresos, **ganancia neta** (usando el costo de cada
  producto), ticket promedio, gráfica por día, productos más vendidos, desglose
  por método de pago, e historial de cierres de turno con sus diferencias.

## Impresión térmica (siguiente paso)

La Fase 1 usa el diálogo de impresión del navegador con una hoja de estilo a
80mm — funciona con cualquier impresora térmica configurada como impresora del
sistema (USB), sin SDKs adicionales. Si más adelante quieres imprimir sin que
aparezca el diálogo (integración directa ESC/POS por Bluetooth/USB), es la
siguiente mejora natural y la puedo agregar cuando quieras.
