; Instalador do Gestão de Segurança (não exige administrador)
Unicode true
!include "MUI2.nsh"
!define NOME "Gestão de Segurança"
!define VERSAO "0.7.1"
Name "${NOME}"
Caption "${NOME} ${VERSAO} — instalação"
OutFile "build\GestaoSeguranca-Instalador-v${VERSAO}.exe"
InstallDir "$LOCALAPPDATA\Programs\GestaoSeguranca"
RequestExecutionLevel user
SetCompressor /SOLID lzma
BrandingText "${NOME} ${VERSAO}"

!define MUI_ICON "icone.ico"
!define MUI_UNICON "icone.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Instalação do ${NOME}"
!define MUI_WELCOMEPAGE_TEXT "Este assistente vai instalar o ${NOME} ${VERSAO} neste computador.$\r$\n$\r$\nNão é preciso configurar nada: o programa liga e desliga o servidor interno sozinho.$\r$\n$\r$\nNa primeira vez, abra com internet e entre com seu e-mail e senha. Depois ele funciona também sem internet.$\r$\n$\r$\nClique em Avançar para continuar."
!define MUI_FINISHPAGE_TITLE "Instalação concluída"
!define MUI_FINISHPAGE_TEXT "O ${NOME} foi instalado.$\r$\n$\r$\nO atalho está na área de trabalho e no Menu Iniciar."
!define MUI_FINISHPAGE_RUN "$INSTDIR\GestaoSeguranca.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir o ${NOME} agora"
!define MUI_FINISHPAGE_SHOWREADME "$INSTDIR\LEIA-ME.txt"
!define MUI_FINISHPAGE_SHOWREADME_TEXT "Ver as instruções de uso"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "PortugueseBR"

Section "Instalar"
  ; fecha o programa se estiver aberto (atualização por cima)
  nsExec::Exec 'taskkill /F /IM GestaoSeguranca.exe'
  Sleep 800
  SetOutPath "$INSTDIR"
  File "build\GestaoSeguranca.exe"
  File "icone.ico"
  File "LEIA-ME.txt"
  CreateDirectory "$SMPROGRAMS\${NOME}"
  CreateShortcut "$SMPROGRAMS\${NOME}\${NOME}.lnk" "$INSTDIR\GestaoSeguranca.exe" "" "$INSTDIR\icone.ico"
  CreateShortcut "$SMPROGRAMS\${NOME}\Instruções de uso.lnk" "$INSTDIR\LEIA-ME.txt"
  CreateShortcut "$SMPROGRAMS\${NOME}\Desinstalar.lnk" "$INSTDIR\Desinstalar.exe"
  CreateShortcut "$DESKTOP\${NOME}.lnk" "$INSTDIR\GestaoSeguranca.exe" "" "$INSTDIR\icone.ico"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GestaoSeguranca" "DisplayName" "${NOME}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GestaoSeguranca" "DisplayVersion" "${VERSAO}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GestaoSeguranca" "Publisher" "Uso pessoal"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GestaoSeguranca" "DisplayIcon" "$INSTDIR\icone.ico"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GestaoSeguranca" "UninstallString" "$INSTDIR\Desinstalar.exe"
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GestaoSeguranca" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GestaoSeguranca" "NoRepair" 1
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM GestaoSeguranca.exe'
  Sleep 800
  Delete "$INSTDIR\GestaoSeguranca.exe"
  Delete "$INSTDIR\icone.ico"
  Delete "$INSTDIR\LEIA-ME.txt"
  Delete "$INSTDIR\Desinstalar.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\${NOME}\*.lnk"
  RMDir "$SMPROGRAMS\${NOME}"
  Delete "$DESKTOP\${NOME}.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GestaoSeguranca"
  ; os dados (pasta %LOCALAPPDATA%\GestaoSeguranca) são mantidos de propósito
SectionEnd
