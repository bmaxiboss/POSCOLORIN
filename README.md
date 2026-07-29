# La Esquina — App de Abarrotes

App de punto de venta e inventario para una tienda de abarrotes, con datos guardados
en la nube (Firebase Firestore) y sincronización en tiempo real entre dispositivos.

## 1. Crear tu proyecto de Firebase (gratis)

1. Ve a https://console.firebase.google.com y da clic en **"Agregar proyecto"**.
2. Ponle un nombre (ej. `la-esquina-abarrotes`) y crea el proyecto. No necesitas
   activar Google Analytics.
3. En el menú lateral, entra a **Compilación → Firestore Database** y da clic en
   **"Crear base de datos"**.
   - Elige la región más cercana a ti.
   - Modo de inicio: puedes elegir **"modo de prueba"** para probar rápido (expira
     en 30 días) — más abajo te dejo las reglas definitivas para copiar y pegar.
4. En el menú lateral, entra a **Configuración del proyecto** (ícono de engrane) →
   baja hasta **"Tus apps"** → clic en el ícono `</>` (Web) → ponle un apodo y
   registra la app.
5. Firebase te va a mostrar un bloque `firebaseConfig` con varias claves
   (`apiKey`, `authDomain`, etc). Los vas a necesitar en el paso 3.

Este proyecto entra perfectamente en el **plan gratuito Spark** de Firebase para
una tienda pequeña (Firestore da 50,000 lecturas y 20,000 escrituras gratis al día).

## 2. Reglas de seguridad de Firestore

Por defecto dejé las reglas en `firestore.rules` abiertas (cualquiera con el enlace
puede leer/escribir), para que puedas empezar sin configurar autenticación. Para
aplicarlas:

1. En Firebase Console → Firestore Database → pestaña **"Reglas"**.
2. Copia y pega el contenido de `firestore.rules` de este proyecto.
3. Publica.

**Importante:** estas reglas son abiertas a propósito para simplificar el arranque.
Si vas a compartir la app públicamente (no solo en tu celular/computadora), considera
agregar Firebase Authentication (correo/contraseña) y restringir `allow read, write`
a usuarios autenticados — puedo ayudarte a agregar eso cuando quieras.

## 3. Configurar las variables de entorno

1. Copia `.env.example` a un archivo nuevo llamado `.env`:
   ```
   cp .env.example .env
   ```
2. Abre `.env` y pega los valores que Firebase te dio en el paso 1.5, por ejemplo:
   ```
   VITE_FIREBASE_API_KEY=AIzaSy...
   VITE_FIREBASE_AUTH_DOMAIN=la-esquina-abarrotes.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=la-esquina-abarrotes
   VITE_FIREBASE_STORAGE_BUCKET=la-esquina-abarrotes.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
   VITE_FIREBASE_APP_ID=1:123456789:web:abcdef
   ```
3. El archivo `.env` **no se sube a GitHub** (ya está en `.gitignore`) — tus claves
   quedan solo en tu computadora y en donde despliegues la app.

## 4. Correrla en tu computadora

```bash
npm install
npm run dev
```

Abre la URL que te muestre la terminal (normalmente `http://localhost:5173`).

## 5. Subirla a GitHub

Ya dejé el repositorio inicializado localmente con un primer commit. Para subirlo:

1. Crea un repositorio vacío en https://github.com/new (no marques "Add a README",
   ya tenemos uno).
2. En tu terminal, dentro de esta carpeta:
   ```bash
   git remote add origin https://github.com/TU-USUARIO/TU-REPO.git
   git branch -M main
   git push -u origin main
   ```
   (Reemplaza `TU-USUARIO/TU-REPO` con los tuyos.)

## 6. Publicarla en internet (opcional, también gratis)

La forma más directa ya que usas Firebase es **Firebase Hosting**:

```bash
npm install -g firebase-tools
firebase login
firebase init hosting   # elige el proyecto que ya creaste, carpeta "dist", SPA: sí
npm run build
firebase deploy
```

Te dará una URL tipo `https://la-esquina-abarrotes.web.app` accesible desde
cualquier celular o computadora, con los mismos datos sincronizados.

Alternativas igual de gratuitas: **Vercel** o **Netlify** (conectas el repo de
GitHub y detectan Vite automáticamente) — útil si prefieres no usar Firebase Hosting.

## Estructura del proyecto

```
src/
  App.jsx        → toda la lógica y las vistas (Vender, Inventario, Historial, Reportes)
  firebase.js     → conexión a Firestore
  main.jsx        → punto de entrada de React
  index.css       → Tailwind + fuentes
firestore.rules    → reglas de seguridad de la base de datos
firebase.json       → configuración para Firebase Hosting
```

## Funciones incluidas

- **Vender**: modo Escáner (compatible con lectores de código de barras USB/Bluetooth,
  que funcionan como teclado) y modo Catálogo con búsqueda.
- **Cobro** con Efectivo, Tarjeta o Mixto, con cálculo de cambio.
- **Inventario** con alertas de bajo stock y códigos de barra por producto.
- **Historial** de ventas con método de pago.
- **Reportes** por semana o mes: ingresos, ticket promedio, gráfica por día,
  productos más vendidos y desglose por método de pago.
- **Corte de caja** del día (efectivo esperado vs. tarjeta).
