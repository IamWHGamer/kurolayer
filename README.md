# KuroLayer

App de gestão para empresa de impressão 3D: o PC guarda os dados e o iPhone se conecta a ele.

## Features
- Pedidos, tickets, clientes, loja e site próprio; Pix e cartão (Mercado Pago).
- Caixa com operadores por PIN, lucro, estoque de filamento.
- Calculadora integrada ao Bambu Studio e acompanhamento da impressora Bambu Lab.
- Login com código no iPhone; acesso fora de casa pelo Tailscale.
- Criador de Conteúdo: perfis, ideias, cronograma, teleprompter.
- Perfis de dono, equipe e cliente.

## Desenvolver
Electron + React (Vite) + Capacitor (iOS).
```
npm install
npm run teste      # testes
npm run iniciar    # abre o app
npm run exe        # gera o instalador
```
O app do iPhone é montado pelo GitHub Actions (`.github/workflows`).

Uso completo: `GUIA.md`. Visual: `DESIGN.md`. Dados (`*.db`) e a pasta `voz/` ficam fora do git.
