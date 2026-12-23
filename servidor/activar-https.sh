(
F=/etc/caddy/Caddyfile; D=respaldos.mipixlab.tech
[ -f $F ] || { echo "AVISO: no encontre Caddy. Mandale esto a Claude:"; ss -ltnp | grep -E ':(80|443) '; exit 1; }
cp -p $F $F.antes-respaldos
grep -q "$D" $F || cat >> $F <<'C'

respaldos.mipixlab.tech {
	request_body {
		max_size 6MB
	}
	reverse_proxy 127.0.0.1:3020 {
		header_up X-Real-IP {remote_host}
	}
}
C
if caddy validate --config $F --adapter caddyfile && systemctl reload caddy; then
  for i in 1 2 3 4 5 6 7 8 9 10 11 12; do curl -fsS https://$D/salud 2>/dev/null && { echo " LISTO"; exit 0; }; sleep 5; done
  echo "AVISO: aun no responde. Mandale esta pantalla a Claude."
else
  cp -p $F.antes-respaldos $F; echo "AVISO: no se cambio nada. Mandale esta pantalla a Claude."
fi
)
