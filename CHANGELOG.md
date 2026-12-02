# Histórico de versões

## 0.7.1 — correção do .exe
- Corrigido: o servidor interno desligava antes de a janela abrir ("127.0.0.1 se recusou a se conectar").
- O servidor agora liga sozinho ao abrir e desliga sozinho ao fechar a janela (aviso periódico da janela + aviso de fechamento).
- Instalador com assistente em português, instruções de uso (LEIA-ME) no Menu Iniciar, opção "Abrir agora" e fechamento automático do programa ao atualizar/desinstalar.

## 0.7.0 — instaladores para uso pessoal
- APK Android (WebView com o sistema embutido, salva relatórios em Downloads, abre offline).
- EXE Windows (instalador sem administrador + versão portátil; janela própria via Edge, servidor local, funciona offline).
- Scripts de geração em `empacotamento/`.

## 0.6.0 — uso offline e aplicativo instalável
- Cópia local dos dados da empresa: abre e funciona sem internet; alterações feitas offline ficam na fila e são enviadas ao reconectar (inclusive após fechar e abrir de novo).
- Aplicativo instalável (PWA) para PC e celular com cache completo, inclusive fontes; pasta pronta para publicar (Netlify/Cloudflare).

## 0.5.0 — banco online e login
- Supabase: login, empresa, convites, papéis com RLS, sincronização incremental com nova tentativa, importação dos dados locais, modo demonstração preservado; testes de integração com PostgreSQL.

## 0.4.0 — projeto organizado
- Conversão do protótipo para Vite + React em módulos; PWA instalável; Excel/PDF via npm; testes automáticos; esquema Supabase.

## 0.3.0 — postos, uniformes, ASO e reciclagem
- Módulo Postos (código, centro de custo, situação, uniformes); ASO e exame de reciclagem com alertas e relatórios.

## 0.2.0 — protótipo completo
- Todos os módulos funcionando com dados locais: funcionários, escalas, horas, férias, CNV, NFT/NTF, relatórios, notificações e configurações.

## 0.1.0 — painel principal
- Primeiro protótipo do painel.
