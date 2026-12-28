<p align="center"><img src="recursos/icone-ios.png" width="128" alt="KuroLayer"></p>

<div align="center">

# KuroLayer

**A gestão da sua impressão 3D, no PC e no iPhone.**<br>
Pedidos, caixa, estoque, impressora e loja em um app só.

![plataforma](https://img.shields.io/badge/plataforma-Windows%20%7C%20iOS-2b7de9)
![Electron](https://img.shields.io/badge/Electron-React-61dafb)
![iOS](https://img.shields.io/badge/iOS-Capacitor-8b6cff)

[Recursos](#-features) · [Desenvolver](#-desenvolver)

</div>

## ✨ Features
- Pedidos, tickets, clientes, loja e site próprio; Pix e cartão (Mercado Pago).
- Caixa com operadores por PIN, lucro, estoque de filamento.
- Calculadora integrada ao Bambu Studio e acompanhamento da impressora Bambu Lab.
- Login com código no iPhone; acesso fora de casa pelo Tailscale.
- Criador de Conteúdo: perfis, ideias, cronograma, teleprompter.
- Perfis de dono, equipe e cliente.

## 🛠 Desenvolver
Electron + React (Vite) + Capacitor (iOS).
```
npm install
npm run teste      # testes
npm run iniciar    # abre o app
npm run exe        # gera o instalador
```
O app do iPhone é montado pelo GitHub Actions (`.github/workflows`).

Uso completo: `GUIA.md`. Visual: `DESIGN.md`. Dados (`*.db`) e a pasta `voz/` ficam fora do git.

<div align="center"><sub>Feito por <a href="https://www.twitch.tv/its_ashiko">ItsAshiko</a></sub></div>
