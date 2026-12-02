# Gestão de Segurança

Sistema de gestão operacional para **empresas de segurança privada**: funcionários, postos, escalas, jornadas, férias e documentos (CNV, ASO, reciclagem) em um só lugar, no computador e no celular, **online e offline**.

[![Verificações](https://github.com/RaySousa99/gestao-seguranca/actions/workflows/checks.yml/badge.svg)](https://github.com/RaySousa99/gestao-seguranca/actions/workflows/checks.yml)

![Capa do Gestão de Segurança](docs/img/capa.webp)

**[Ver a demonstração online](https://raysousa99.github.io/gestao-seguranca/)**: abre com a empresa fictícia Vigilância Guardião Ltda.; os dados ficam só no seu navegador.

**Versão 0.7.1** · React + Vite · Supabase (PostgreSQL com Row Level Security) · PWA · instaladores .exe (Windows) e .apk (Android)

## Destaques

- **Offline-first:** cópia local dos dados no aparelho e sincronização automática com o Supabase ao reconectar, inclusive depois de fechar e abrir o app
- **Multiempresa seguro:** dados separados por empresa e permissões por papel garantidas no banco (Row Level Security), não só na tela
- **Escalas** com repetição (12x36, diária, dias úteis) e alerta de conflito
- **Alertas automáticos** de vencimento de CNV, ASO, reciclagem e férias
- **13 relatórios** com exportação para CSV, Excel e PDF
- Instalável como **PWA** e empacotado como **.exe** e **.apk**

![Escalas no computador e no celular](docs/img/escalas.webp)
![Telas do sistema por dentro](docs/img/telas.webp)

## Telas

| | |
|---|---|
| ![Painel principal](docs/img/telas/01-painel-principal.webp) Painel principal | ![Funcionários](docs/img/telas/02-funcionarios.webp) Funcionários |
| ![Ficha do funcionário](docs/img/telas/03-ficha-do-funcionario.webp) Ficha do funcionário | ![Escalas](docs/img/telas/04-escalas-calendario.webp) Escalas |
| ![Posto e uniformes](docs/img/telas/05-posto-e-uniformes.webp) Posto e uniformes | ![Horas trabalhadas](docs/img/telas/06-horas-trabalhadas.webp) Horas trabalhadas |
| ![Férias](docs/img/telas/07-controle-de-ferias.webp) Controle de férias | ![CNV](docs/img/telas/08-controle-de-cnv.webp) Controle de CNV |
| ![Relatórios](docs/img/telas/09-relatorios.webp) Relatórios | ![Tema escuro](docs/img/telas/10-painel-tema-escuro.webp) Tema escuro |
| ![Painel no celular](docs/img/telas/11-celular-painel.webp) Painel no celular | ![Escalas no celular](docs/img/telas/12-celular-escalas.webp) Escalas no celular |

## O que o sistema faz

| Módulo | Principais recursos |
|---|---|
| Painel principal | Indicadores do quadro, alertas (CNV, ASO, reciclagem, férias, pendências), próximas escalas, gráfico de horas, atividades |
| Funcionários | Cadastro completo, ficha individual, ASO e exame de reciclagem, arquivamento, filtros por posto, centro de custo e documentos |
| Postos | Código, centro de custo, endereço, situação, ficha do posto e controle de uniformes (peça, numeração e quantidade) |
| Escalas | Calendário mensal, semana, lista, por funcionário e por posto, com repetição (12x36, diária, dias úteis) e alerta de conflito |
| Horas trabalhadas | Ponto rápido, lançamento manual, intervalos, horas extras pela jornada de referência e totais diário, semanal e mensal |
| Férias | Período aquisitivo, prazo concessivo, programação, histórico e alertas de vencimento |
| CNV | Cadastro, atualização de validade, histórico e alertas configuráveis (ex.: 90/60/30 dias) |
| NFT/NTF | Estrutura configurável (nome, tipos e situações), sem regras inventadas |
| Relatórios | 13 relatórios com exportação para CSV, Excel e PDF |
| Notificações | Central com filtros por tipo e urgência, lidas e não lidas |
| Configurações | Nome do sistema, perfil, tema, alertas, jornadas, NFT/NTF, backup e restauração dos dados de demonstração |

## Modos de uso

| Modo | Quando é usado | Onde ficam os dados |
|---|---|---|
| **Online** (padrão) | Arquivo `gestao-seguranca.html`, `npm run dev` e versão publicada | Banco Supabase, compartilhado entre os usuários da empresa, com login |
| **Demonstração** | Sem arquivo `.env`, `npm run build:demonstracao` ou endereço com `?modo=local` | Somente no navegador, sem login |

O endereço do Supabase e a chave pública ficam no arquivo `.env` (copie de `.env.example`). Ele não vai para o GitHub.

## Usuários e permissões

| Papel | Pode fazer |
|---|---|
| Administrador | Tudo, inclusive convidar usuários, mudar papéis e restaurar/importar dados |
| Supervisor | Cadastros e configurações (alertas, jornadas, NFT/NTF) |
| Operador | Cadastros do dia a dia (funcionários, escalas, ponto, férias, CNV, postos) |
| Consulta | Somente visualização e relatórios |

As permissões são garantidas **no banco de dados** (Row Level Security), não apenas na tela.

## Como rodar no seu computador

1. Instale o **Node.js** (versão 20 ou mais nova): https://nodejs.org — escolha a versão "LTS".
2. Descompacte esta pasta, abra o terminal dentro dela e rode uma única vez:
   ```bash
   npm install
   ```
3. Para usar o sistema em modo de desenvolvimento:
   ```bash
   npm run dev
   ```
   Abra o endereço mostrado no terminal (normalmente http://localhost:5173).

## Outros comandos

| Comando | Para que serve |
|---|---|
| `npm test` | Roda os testes automáticos das regras (horas, extras, conflitos, CNV, ASO, férias, CPF) |
| `npm run test:banco` | Testes de integração com PostgreSQL real (exige `TEST_DATABASE_URL`; usado no desenvolvimento) |
| `npm run build:pages` | Gera a demonstração online em `docs/index.html` (publicada pelo GitHub Pages) |
| `npm run build:demonstracao` | Arquivo único em modo demonstração (sem login, dados no navegador) |
| `npm run build` | Gera a versão de produção na pasta `dist/` (pode ser publicada na internet e instalada no celular como aplicativo) |
| `npm run build:arquivo` | Gera um **único arquivo HTML** em `dist-arquivo/`, que abre com dois cliques |
| `npm run preview` | Abre a versão de produção gerada para conferência |
| `empacotamento/windows/gerar-exe.sh` | Gera o `.exe` e o instalador do Windows (requer Linux com Go, MinGW e NSIS) |
| `empacotamento/android/gerar-apk.sh` | Gera o `.apk` assinado (requer Linux com as ferramentas Android do Ubuntu) |

## Instalar no celular Android

Depois de publicar a pasta `dist/` em um endereço com HTTPS (ex.: Netlify, Vercel ou Cloudflare Pages), abra o endereço no Chrome do celular e toque em **⋮ → Instalar aplicativo**. O sistema ganha ícone próprio e abre em tela cheia.

## Organização das pastas

```
src/
├── main.jsx                 inicialização
├── App.jsx                  navegação, tema, mensagens e confirmações
├── config.js                endereço do Supabase e modo de dados
├── auth/Acesso.jsx          login, criar conta, empresa, convite, dados iniciais
├── services/
│   ├── backend/supabase.js  única ponte com o servidor (mensagens de erro em português)
│   ├── sincronizacao.js     carrega a empresa e envia só o que mudou, com nova tentativa automática
│   ├── mapeamento.js        converte dados da tela ⇄ tabelas do banco
│   └── repositorio.js       armazenamento local (modo demonstração)
├── data/seed.js             dados de demonstração e migração de versões antigas
├── lib/
│   ├── rules.js             regras de negócio (horas, extras, férias, CNV, ASO, alertas)
│   ├── utils.js             datas, máscaras, CPF, CSV
│   ├── icons.jsx            ícones
│   └── rules.test.js        testes automáticos
├── components/ui.jsx        componentes reutilizáveis (janelas, campos, tabelas, paginação)
├── layout/Layout.jsx        menu lateral, cabeçalho e navegação do celular
├── modules/                 uma pasta por módulo (painel, funcionarios, postos, escalas, ...)
└── styles/                  cores, temas claro/escuro e layout responsivo
supabase/schema.sql          tabelas do banco (rodar 1º)
supabase/002_acesso.sql      empresa, convites e permissões (rodar 2º)
tests/                       testes de integração com PostgreSQL
```

## Observações

- A biblioteca de Excel (`xlsx` 0.18.5) tem avisos de segurança conhecidos ao **ler** planilhas de terceiros. O sistema só a usa para **gerar** planilhas, então o risco não se aplica ao uso atual.
- O significado e o procedimento de NFT/NTF ainda precisam ser confirmados.

---

Desenvolvido por [Ray Sousa](https://raysousa99.github.io/portfolio/). Os dados das capturas de tela são fictícios.
