# Servidor de respaldos y avisos

Guarda las copias cifradas que sube la app (`nube.js`) y manda los avisos de pago con la app cerrada (`avisos.js`). El texto de cada aviso llega ya cifrado desde el teléfono; el servidor solo conoce la hora de envío. La llave con la que firma los envíos se crea sola en `/datos/vapid.json`: si se pierde, cada teléfono se vuelve a registrar al abrir la app. Corre en el VPS como proyecto Docker `pixelcartera-respaldos`, en `127.0.0.1:3020`, publicado por Caddy (`/etc/caddy/Caddyfile`) en https://respaldos.mipixlab.tech. Los datos viven en el volumen `pixelcartera-respaldos_datos`.

- Cambiar el servidor: edita `server.js`, corre `python3 servidor/generar-compose.py` y vuelve a desplegar `docker-compose.yml` con el mismo nombre de proyecto. **No borres el proyecto desde el panel: eso borra también las copias.**
- `docker-compose.yml` lleva `server.js` comprimido (gzip + base64) porque el panel acepta máximo 8 KB.
- HTTPS (una sola vez): pega `activar-https.sh` en la terminal del VPS como root.
- Si la app cambia de dirección, agrégala a `ORIGENES` en `generar-compose.py`, separada por comas.
- Reglas: 30 días de copias por dispositivo, 5 dispositivos y 60 MB por cuenta, 5 cuentas por código de activación.
