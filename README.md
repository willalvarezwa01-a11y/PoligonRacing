# Poligon Racing

Juego de carreras 3D sin conexión (PWA y **APK de Android**) con compilación automática en GitHub Actions y **actualizaciones dentro de la misma app** desde GitHub Releases.

## Cómo generar e instalar tu APK desde GitHub

1. Sube este proyecto a un repositorio **público** en **GitHub** (para que la app pueda consultar los releases sin tokens ni claves).
2. Entra a la pestaña **Actions** de tu repositorio.
3. Selecciona **Build Android APK** y espera a que termine (~2–4 min) o pulsa **Run workflow**.
   - Si indicas una etiqueta (por ejemplo `v1.0.0`) o marcas **Publicar como GitHub Release**, el flujo publicará automáticamente **`Poligon-Racing.apk`** en **Releases**.
4. También puedes crear una etiqueta desde Git para publicar una nueva versión:
   ```bash
   git tag v1.0.1
   git push origin v1.0.1
   ```
5. Al compilarse en GitHub Actions, la app guarda automáticamente el repositorio (`usuario/repositorio`) y la versión actual.

## Cómo actualizar desde la misma app

1. Sube una nueva versión con un tag mayor (por ejemplo `v1.0.1`, `v1.0.2`, etc.).
2. GitHub Actions compila **`Poligon-Racing.apk`** con la misma firma (gracias al caché del keystore) y lo publica en **Releases**.
3. Al abrir **Poligon Racing** en tu teléfono con internet (o al tocar **Actualizar** en el menú principal / pausa), la app detecta la nueva versión, descarga el APK dentro de la app con barra de progreso y abre el instalador de Android automáticamente.

### Firma opcional de Release (producción)

Por defecto se reutiliza un keystore cacheado para que todas las actualizaciones se instalen encima sin errores de firma. Si quieres usar tu propio keystore de producción, agrega estos secretos en **Settings → Secrets and variables → Actions**:

- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

## Scripts útiles

- `npm run dev` — Servidor local de desarrollo.
- `npm run build` — Compila la versión web/PWA en `dist/`.
- `npm run cap:sync` — Compila `dist/` y sincroniza el proyecto nativo `android/`.
