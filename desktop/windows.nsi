Unicode true
!include "LogicLib.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
Name "Beam Remote 1.7"
OutFile "${OUTPUT}"
InstallDir "$LOCALAPPDATA\Programs\BeamRemote"
RequestExecutionLevel user
ManifestSupportedOS all
SetCompressor /SOLID lzma
SetCompressorDictSize 16
Icon "Beam.ico"
UninstallIcon "Beam.ico"
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\BeamRemote"
Function .onInit
  ${IfNot} ${AtLeastWin10}
    MessageBox MB_OK|MB_ICONSTOP "Beam Remote requires Windows 10 or newer."
    Abort
  ${EndIf}
!ifdef ARM64
  ${IfNot} ${IsNativeARM64}
    MessageBox MB_OK|MB_ICONSTOP "Use the x64 installer for Intel or AMD computers."
    Abort
  ${EndIf}
!else
  ${IfNot} ${IsNativeAMD64}
    MessageBox MB_OK|MB_ICONSTOP "This package requires x64 Windows. For ARM PCs, download the ARM64 installer."
    Abort
  ${EndIf}
!endif
FunctionEnd

Section "Install"
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  IfFileExists "$INSTDIR\service.cjs" 0 +2
    ExecWait '"$INSTDIR\node.exe" "$INSTDIR\service.cjs" stop'
  File "node.exe"
  File "service.cjs"
  File "beam.cjs"
  File "Beam.ico"
  File "NODE-LICENSE"
  File "THIRD-PARTY.txt"
  File "INSTALL.md"
  SetOutPath "$INSTDIR\public"
  File "public\*"
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateDirectory "$SMPROGRAMS\Beam Remote"
  CreateShortcut "$SMPROGRAMS\Beam Remote\Beam Remote.lnk" "$INSTDIR\node.exe" '"$INSTDIR\service.cjs" start' "$INSTDIR\Beam.ico" 0 SW_SHOWMINIMIZED
  CreateShortcut "$SMPROGRAMS\Beam Remote\Stop Beam.lnk" "$INSTDIR\node.exe" '"$INSTDIR\service.cjs" stop' "$INSTDIR\Beam.ico" 0 SW_SHOWMINIMIZED
  CreateShortcut "$DESKTOP\Beam Remote.lnk" "$INSTDIR\node.exe" '"$INSTDIR\service.cjs" start' "$INSTDIR\Beam.ico" 0 SW_SHOWMINIMIZED
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "Beam Remote"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "1.7.0"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\Beam.ico"
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  ExecWait '"$INSTDIR\node.exe" "$INSTDIR\service.cjs" stop'
  Delete "$DESKTOP\Beam Remote.lnk"
  Delete "$SMPROGRAMS\Beam Remote\Beam Remote.lnk"
  Delete "$SMPROGRAMS\Beam Remote\Stop Beam.lnk"
  RMDir "$SMPROGRAMS\Beam Remote"
  DeleteRegKey HKCU "${UNKEY}"
  Delete "$INSTDIR\public\app.js"
  Delete "$INSTDIR\public\index.html"
  Delete "$INSTDIR\public\style.css"
  Delete "$INSTDIR\public\beam.png"
  Delete "$INSTDIR\public\icon.svg"
  Delete "$INSTDIR\public\sky.svg"
  Delete "$INSTDIR\public\manifest.webmanifest"
  RMDir "$INSTDIR\public"
  Delete "$INSTDIR\Beam.ico"
  Delete "$INSTDIR\node.exe"
  Delete "$INSTDIR\service.cjs"
  Delete "$INSTDIR\beam.cjs"
  Delete "$INSTDIR\NODE-LICENSE"
  Delete "$INSTDIR\THIRD-PARTY.txt"
  Delete "$INSTDIR\INSTALL.md"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
