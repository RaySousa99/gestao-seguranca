# Próximos passos

## Etapa concluída — 0.7.0 (instaladores .exe e .apk)

- `GestaoSeguranca-Instalador-v0.7.0.exe` e `GestaoSeguranca.exe` (Windows) e `GestaoSeguranca-v0.7.0.apk` (Android).
- O sistema vai dentro do instalador: abre sem internet e sincroniza sozinho quando a conexão volta.
- Sem necessidade de publicar o site (a opção de publicar continua disponível, se um dia quiser).

**Sua parte:** instalar no PC e no celular (veja `INSTALAR.md`) e usar no dia a dia.

## Próxima etapa — 0.8.0: ajustes com o uso real
- O que você observar usando: regras de NFT/NTF, férias fracionadas, jornadas especiais, permissões.
- Projeto Supabase definitivo na região São Paulo, se for usar com a empresa.

## Etapa concluída — 0.6.0 (offline + aplicativo)

- Funciona sem internet: abre com a cópia salva no aparelho, guarda as alterações e envia ao reconectar.
- Pronto para instalar como aplicativo no PC (Chrome/Edge) e no celular Android — veja `INSTALAR.md`.
- Pasta do site pronta para publicar (Netlify Drop, sem programação).

**Sua parte:** seguir os passos 1 a 4 do `INSTALAR.md` e me mandar o endereço que o Netlify gerar.

## Próxima etapa — 0.7.0: ajustes com o uso real
- Regras de NFT/NTF, fracionamento de férias, jornadas especiais, permissões por papel (o que você observar usando).
- Projeto Supabase definitivo na região São Paulo (quando for para uso da empresa).

## Etapa concluída — 0.5.0 (banco online e login)

- Login com e-mail e senha, criação de conta e recuperação de senha.
- Cadastro da empresa no primeiro acesso, ou entrada com **código de convite**.
- Escolha dos dados iniciais: importar o que já foi cadastrado no navegador, dados de demonstração ou começar vazio.
- Todos os módulos gravam no Supabase: só o que mudou é enviado, em segundo plano.
- Indicador no topo: **Sincronizado / Salvando… / Offline / Erro ao salvar**. Sem internet, as alterações ficam guardadas e são enviadas quando a conexão volta.
- Papéis de acesso (administrador, supervisor, operador, consulta), garantidos pelo banco.
- Tela **Configurações → Usuários e acesso**: convidar, mudar papel e remover usuários.
- Atividades recentes mostram quem fez cada alteração.
- Ao voltar para a janela, o sistema busca as alterações feitas por outros usuários.

## O que você precisa fazer agora (cerca de 5 minutos)

1. **Rodar o segundo script do banco**
   Supabase → **SQL Editor** → **New query** → colar todo o conteúdo de `supabase/002_acesso.sql` → **Run**.
   Deve aparecer "Success. No rows returned".

2. **Desligar a confirmação de e-mail (recomendado durante os testes)**
   Supabase → **Authentication** → **Sign In / Providers** → **Email** → desligue **Confirm email** → **Save**.
   Sem isso, cada conta nova precisa clicar no link enviado por e-mail, e o plano gratuito envia poucos e-mails por hora.

3. **Testar**
   Abra o arquivo `gestao-seguranca-v0.5.html` no navegador (Chrome ou Edge) → **Criar conta** → cadastre a empresa → escolha os dados iniciais.
   Para testar outro usuário: Configurações → Usuários e acesso → gerar convite → saia → crie outra conta (outro e-mail) → "Tenho um convite".

Me conte o que aconteceu (ou mande um print de qualquer mensagem de erro).

**Limitação conhecida:** "Esqueci minha senha" e o link de confirmação de e-mail precisam que o sistema esteja publicado em um endereço da internet (etapa 0.6). Abrindo pelo arquivo, use a opção de desligar a confirmação de e-mail (passo 2).

## (Concluída na 0.6) Publicação na internet

- Publicar em um endereço com HTTPS (Netlify, Vercel ou Cloudflare Pages — todos têm plano gratuito).
- Configurar no Supabase o endereço do site (Authentication → URL Configuration) para os links de e-mail funcionarem.
- Instalar no celular como aplicativo (Chrome → ⋮ → Instalar aplicativo).
- Para isso vou precisar que você crie uma conta em um desses serviços (vou te orientar passo a passo).

## Etapas seguintes sugeridas

| Versão | Conteúdo |
|---|---|
| 0.7.0 | Ajustes das regras com o uso real: NFT/NTF, fracionamento de férias, jornadas especiais |
| 0.8.0 | Anexos (foto da CNV, ASO em PDF), assinatura de recebimento de uniforme |
| 1.0.0 | Versão de produção: projeto Supabase na região São Paulo, backup automático, auditoria, revisão de segurança |

## Decisões pendentes com você

- Significado e procedimento de **NFT/NTF**.
- Se as permissões de cada papel estão adequadas (ex.: operador pode excluir funcionário?).
- Se a reciclagem deve ser exigida de outros cargos além de vigilante.
- Se as férias serão fracionadas (até 3 períodos) e se haverá abono pecuniário.
