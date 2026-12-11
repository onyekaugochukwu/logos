; Logos Windows installer (per-user, no admin rights needed).
; Built with: makensis -DVERSION=x.y.z -DSRC=dist/win-unpacked -DOUT=dist/Logos-Setup-x.y.z.exe build/installer.nsi
Unicode true
SetCompressor /SOLID lzma
!include "MUI2.nsh"

!ifndef VERSION
  !define VERSION "0.0.0"
!endif
!define APPNAME "Logos"
!define PUBLISHER "Logos contributors"
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Logos"

Name "${APPNAME} ${VERSION}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Logos"
InstallDirRegKey HKCU "Software\Logos" "InstallDir"
RequestExecutionLevel user
BrandingText "Logos ${VERSION}"

VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APPNAME}"
VIAddVersionKey "FileDescription" "Logos worship presentation installer"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "CompanyName" "${PUBLISHER}"
VIAddVersionKey "LegalCopyright" "Copyright (c) 2026 ${PUBLISHER}"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\Logos.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Start Logos now"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

!macro CloseLogos
  check:
    FindWindow $0 "Chrome_WidgetWin_1" "Logos"
    StrCmp $0 0 done
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Logos is running. Please close it, then press Retry." IDRETRY check
    Abort
  done:
!macroend

Section "Logos" SecMain
  !insertmacro CloseLogos
  SetOutPath "$INSTDIR"
  RMDir /r "$INSTDIR\resources"
  File /r "${SRC}\*.*"
  WriteUninstaller "$INSTDIR\Uninstall Logos.exe"
  CreateShortCut "$SMPROGRAMS\Logos.lnk" "$INSTDIR\Logos.exe"
  CreateShortCut "$DESKTOP\Logos.lnk" "$INSTDIR\Logos.exe"
  WriteRegStr HKCU "Software\Logos" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayName" "${APPNAME}"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTKEY}" "Publisher" "${PUBLISHER}"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\Logos.exe"
  WriteRegStr HKCU "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Uninstall Logos.exe"'
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  !insertmacro CloseLogos
  Delete "$SMPROGRAMS\Logos.lnk"
  Delete "$DESKTOP\Logos.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNINSTKEY}"
  DeleteRegKey HKCU "Software\Logos"
  ; Songs, plans and settings in %APPDATA%\Logos are kept on purpose.
SectionEnd
