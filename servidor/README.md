# Servidor de respaldos

Guarda las copias cifradas que sube la app (`nube.js`). Corre en el VPS como proyecto Docker `pixelcartera-respaldos`, en `127.0.0.1:3020`, publicado por Caddy (`/etc/caddy/Caddyfile`) en https://respaldos.mipixlab.tech. Los datos viven en el volumen `pixelcartera-respaldos_datos`.

- Cambiar el servidor: edita `server.js`, corre `python3 servidor/generar-compose.py` y vuelve a desplegar `docker-compose.yml` con el mismo nombre de proyecto. **No borres el proyecto desde el panel: eso borra también las copias.**
- HTTPS (una sola vez): pega `activar-https.sh` en la terminal del VPS como root.
- Si la app cambia de dirección, agrégala a `ORIGENES` en `generar-compose.py`, separada por comas.
- Reglas: 30 días de copias por dispositivo, 5 dispositivos y 60 MB por cuenta, 5 cuentas por código de activación.
