# Vittra Estética: site + banco de dados + painel

Node.js + Express + SQLite (um único arquivo de banco, sem servidor de banco para manter).

## O que tem
- **Site** em `/` (tratamentos, depoimentos, horários e nota vêm do banco)
- **Formulário de contato** que grava os pedidos no banco
- **Painel** em `/admin` (login e senha): ver contatos, editar tratamentos, depoimentos, horários, Instagram e nota do Google

## Rodar no seu computador
```bash
npm install
ADMIN_PASSWORD='sua-senha-forte' npm start
# site: http://localhost:3000   painel: http://localhost:3000/admin
```

## Hospedar (independente)
### Opção A: VPS com Docker (recomendado)
Qualquer VPS com Linux (Hostinger, Locaweb, Contabo, DigitalOcean etc.), a partir de ~R$ 25/mês.
```bash
# no servidor, com Docker instalado
git clone <seu-repositorio> vittra && cd vittra     # ou envie a pasta por scp
cp .env.example .env && nano .env                    # defina a senha do painel
docker compose up -d --build
```
Depois aponte seu domínio (registro **A**) para o IP do servidor e coloque HTTPS na frente.
O jeito mais simples é o Caddy:
```
# /etc/caddy/Caddyfile
vittraestetica.com.br {
    reverse_proxy localhost:3000
}
```
O Caddy emite e renova o certificado SSL sozinho.

### Opção B: plataformas gerenciadas (Railway, Render, Fly.io)
Suba a pasta num repositório, crie um serviço a partir do `Dockerfile`, defina `ADMIN_PASSWORD`
e **anexe um volume persistente montado em `/data`**. Sem volume, o banco é apagado a cada deploy.

## Backup
O banco inteiro é o arquivo `/data/vittra.db`:
```bash
docker compose cp vittra:/data/vittra.db ./backup-$(date +%F).db
```

## Segurança
- Use senha forte em `ADMIN_PASSWORD` e sempre HTTPS (o login do painel trafega em Basic Auth).
- Os contatos têm nome e telefone de clientes: são dados pessoais (LGPD). Considere incluir uma política de privacidade no site.
