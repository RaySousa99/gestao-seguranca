# Como instalar o Gestão de Segurança (uso pessoal)

Não é preciso publicar nada na internet. Os instaladores já trazem o sistema completo dentro deles.
Funciona **com e sem internet**: sem conexão você usa normalmente; quando a internet volta, as alterações são enviadas sozinhas para o banco online (indicador no topo: **Offline → Salvando… → Sincronizado**).

## Computador (Windows 10/11)

**Opção 1 — Instalador (recomendado):** `GestaoSeguranca-Instalador-v0.7.1.exe`
1. Dê dois cliques no instalador.
2. Se aparecer **"O Windows protegeu o computador"**: clique em **Mais informações → Executar assim mesmo**.
   (Aparece porque o programa é pessoal e não tem certificado pago da Microsoft.)
3. Clique em **Instalar**. Não pede senha de administrador.
4. Pronto: atalho **Gestão de Segurança** na área de trabalho e no Menu Iniciar.

**Opção 2 — Sem instalar:** `GestaoSeguranca.exe` — coloque em uma pasta e abra com dois cliques.

Como funciona: ao abrir o atalho, o programa **liga sozinho** um servidor interno (só dentro do seu computador) e abre o sistema em uma janela própria (usa o Microsoft Edge, que já vem no Windows). Ao **fechar a janela, o servidor desliga sozinho** em poucos segundos. Você não precisa ligar nem desligar nada.
As instruções também ficam no Menu Iniciar → Gestão de Segurança → **Instruções de uso**. Os dados do aparelho ficam em `%LOCALAPPDATA%\GestaoSeguranca`.
Para desinstalar: Configurações do Windows → Aplicativos → Gestão de Segurança → Desinstalar.

## Celular Android

Arquivo: `GestaoSeguranca-v0.7.1.apk`
1. Envie o arquivo para o celular (WhatsApp para você mesmo, Google Drive, cabo USB…).
2. Toque no arquivo. O Android vai pedir para **permitir instalar apps desta fonte** (Drive, WhatsApp ou Arquivos) → permita → volte e toque em **Instalar**.
3. Se o **Play Protect** avisar "app não verificado": toque em **Mais detalhes → Instalar assim mesmo**.
4. O ícone **Gestão Segurança** aparece junto com os outros aplicativos.

Relatórios exportados (PDF, Excel, CSV) ficam em **Downloads/GestaoSeguranca**.
No celular não existe servidor: o aplicativo abre o sistema direto.

## Primeiro uso em cada aparelho

1. Abra com **internet** e entre com seu e-mail e senha (a mesma conta em todos os aparelhos).
2. A partir daí o aparelho guarda uma cópia dos dados e funciona **sem internet**.
3. Tudo o que você fizer em um aparelho aparece nos outros depois que ele sincronizar.

## Atualizações

Quando eu mandar uma versão nova:
- **PC:** rode o novo instalador por cima (os dados são mantidos).
- **Celular:** instale o novo APK por cima (os dados são mantidos — os APKs são assinados sempre com a mesma chave).

## Cuidados

- Se você alterar **o mesmo registro** em dois aparelhos enquanto um deles está sem internet, vale a última alteração que chegar ao banco.
- Antes de desinstalar, abra o sistema com internet e confira se o indicador está **Sincronizado**, para não perder alterações feitas offline.
- Guarde o arquivo `empacotamento/android/chave-gestao.jks` no seu computador e faça cópia de segurança: ele é a "assinatura" do APK e, por segurança, **não vai para o GitHub**. Sem ele, versões futuras não instalam por cima. Para gerar o APK, informe a senha da chave na variável `GS_KEYSTORE_PASS` (ex.: `GS_KEYSTORE_PASS=sua-senha bash gerar-apk.sh`).
