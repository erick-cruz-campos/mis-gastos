"""Genera docker-compose.yml con server.js incluido (el panel de Hostinger no permite 'build')."""
import pathlib, re
d = pathlib.Path(__file__).parent
js = (d / 'server.js').read_text()
pub = re.search(r"ACT_PUB = '([^']+)'", (d.parent / 'app.js').read_text()).group(1)
code = ''.join('      ' + l if l.strip() else l for l in js.replace('$', '$$').splitlines(True))
out = f"""# Generado por generar-compose.py; no editar a mano.
services:
  api:
    image: node:22-alpine
    command: node /app/server.js
    restart: unless-stopped
    init: true
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    mem_limit: 192m
    pids_limit: 64
    environment:
      ORIGENES: https://erick-cruz-campos.github.io
      LLAVE_PUBLICA: {pub}
    ports: ["127.0.0.1:3020:3000"]
    configs: [{{source: srv, target: /app/server.js}}]
    volumes: ["datos:/datos"]
    logging: {{options: {{max-size: 5m, max-file: "2"}}}}
configs:
  srv:
    content: |
{code}volumes:
  datos:
"""
assert len(out.encode()) <= 8192, len(out.encode())
(d / 'docker-compose.yml').write_text(out)
print(len(out.encode()), 'bytes')
